import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Theme feedback anchor mismatch: '+a.slice(0,120));return s.replace(a,()=>b)};
export const themeKeys=['classic','abyss','stars','parchment','sakura','holy','forest','ocean','flame','frost','clockwork','dream','aurora'];
const oldHelp="shop:['商品の閲覧と試着ができます。購入の可否はショップの表示をご確認ください。','今の衣装に合わせて試着しても、実際の装備は変わりません。','足元は下衣と靴のセットです。耳飾りは眼鏡や首飾りと一緒につけられます。']";
const newHelp="shop:['自分のキャラクターに着せる装備や装飾、拠点のデザインテーマ、月額パスの内容確認と購入ができます。','課金内容は本編の強さとは何も関係がありません。あくまで、見た目が変わるだけなので、キャラクターに愛着が出てきたら検討をお願いします。']";
export function patchHelp(s){return s.includes(newHelp)?s:once(s,oldHelp,newHelp)}
export function patchSettings(s){
 const start=s.indexOf('<span class="hideout-theme-pair" aria-hidden="true">');
 const end=s.indexOf("'+esc(n)+'<small>",start);
 if(start<0||end<0)throw Error('Missing theme setting tile');
 const old=s.slice(start,end)+"'+esc(n)";
 s=once(s,old,"'+storeThemePreview(v,true)+esc(n)");
 s=once(s,'拠点テーマはホームと仲間画面の背景を変更します。','拠点テーマはホーム・仲間の部屋・防衛陣地の背景を変更します。');
 return s;
}
export function patchWake(s){
 if(s.includes("discovery.append(name+'に目覚めた');"))s=once(s,"discovery.append(name+'に目覚めた');","discovery.append(name+'属性に目覚めた');");
 if(s.includes('魔法を確かめる'))s=s.replaceAll('魔法を確かめる','新習得した魔法を確認する');
 if(!s.includes("discovery.append(name+'属性に目覚めた');")||!s.includes('新習得した魔法を確認する'))throw Error('Awakening baseline mismatch');
 return s;
}
export function patchStore(s,assets){
 const start=s.indexOf('function storeThemePreview(key,compact=false){'),end=s.indexOf('function storeThemeCompare(x){',start);
 if(start<0||end<0)throw Error('Missing theme preview');
 const block=s.slice(start,end);
 const fresh=readFileSync(new URL('./preview.js',import.meta.url),'utf8').replace('/* FORT_ASSETS */{}',JSON.stringify(assets));
 s=once(s,block,fresh+'\n');
 // Preserve every checkout / entitlement callback, and clarify previews are read-only.
 s=once(s,'ホームと仲間画面の背景イラストの見本です。文字色・ボタンなどの配色は共通です。購入前に設定や装備が変わることはありません。','ホーム・仲間の部屋・防衛陣地の背景です。背景をタップすると実際の表示に近い大きさで確認できます。購入前に設定や装備が変わることはありません。');
 new Function(s);return s;
}
export function applyThemeFeedback(out,{native=false,fortAssets=null,requireForts=true}={}){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 let html=read('index.html');
 const active=re=>{const list=[...html.matchAll(re)];if(list.length!==1)throw Error('Expected one active asset: '+re);return list[0][1]};
 const game=active(/<script id="giftale-game-script" src="([^"?]+)\?v=[^"]+"/g);
 const store=active(/src="(core\/store-shop-google-link-v1\.js)\?v=[^"]+"/g);
 const awake=active(/src="(ui\/awake-journey-viewport-20261227-v1\.js)\?v=[^"]+"/g);
 const assets=fortAssets??Object.fromEntries(themeKeys.map(k=>[k,'media/territory/forts/'+k+'.webp']));
 if(fortAssets===null){
  for(const key of themeKeys)for(const suffix of ['','-thumb']){
   const file=key+suffix+'.webp',target=join(out,'media/territory/forts',file);
   const bytes=readFileSync(new URL('./assets/forts/'+file,import.meta.url));
   if(bytes.subarray(8,12).toString()!=='WEBP')throw Error('Invalid fort image '+file);
   if(existsSync(target)&&!readFileSync(target).equals(bytes))throw Error('Existing defense artwork differs: '+file);
   mkdirSync(dirname(target),{recursive:true});writeFileSync(target,bytes);
  }
 }
 for(const [key,path] of Object.entries(assets))if(!themeKeys.includes(key)||!/^media\/[a-z0-9/_-]+\.webp$/.test(path)||!existsSync(join(out,path)))throw Error('Invalid fort asset: '+key);
 if(requireForts&&themeKeys.some(k=>!assets[k]))throw Error('Defense theme images incomplete; do not publish a three-background bundle');
 const css='ui/theme-background-preview.css';put(css,readFileSync(new URL('./preview.css',import.meta.url),'utf8'));
 for(const [file,fn] of [[game,s=>patchSettings(patchHelp(s))],[store,s=>patchStore(s,assets)],[awake,patchWake]]){
  const before=read(file),after=fn(before);new Function(after);
  put(file,after);
  const re=new RegExp('src="'+file.replaceAll('.','\\.')+'\\?v=[^"]+"','g');
  const refs=html.match(re);if(refs?.length!==1)throw Error('Active asset reference mismatch: '+file);
  html=once(html,refs[0],'src="'+file+'?v='+hash(after).slice(0,12)+'"');
 }
 html=once(html,'</head>','<link rel="stylesheet" href="'+css+'?v='+hash(read(css)).slice(0,12)+'"></head>');
 if(!native){
  const note='data/release-notes.js',before=read(note);
  const entry={id:'theme-background-preview-20261231',publishedAt:'2026-12-31',title:'テーマの背景プレビューを改善',sections:[{heading:'ショップ・テーマ設定',items:['ホーム、仲間の部屋、防衛陣地の3つの背景を1セットとして確認できます。','ショップのテーマ詳細から背景を大きく表示できます。','ショップの説明と魔法の覚醒時の文言を改善しました。']}]};
  if(before.includes(entry.id))throw Error('Duplicate theme release notes');
  const after=before+'\ngiftaleReleaseNotes.unshift('+JSON.stringify(entry)+');\n';new Function(after);put(note,after);
  const refs=html.match(/src="data\/release-notes\.js\?v=[^"]+"/g);if(refs?.length!==1)throw Error('Release note reference mismatch');
  html=once(html,refs[0],'src="'+note+'?v='+hash(after).slice(0,12)+'"');
  const version=hash(html).slice(0,16);
  html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
  put('release-version.json',JSON.stringify({version})+'\n');
  put('notice-check-20261225-v3.html',html);
 }
 put('index.html',html);return {forts:Object.keys(assets).length};
}
