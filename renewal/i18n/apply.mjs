import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
export function applyI18n(out){
 const read=f=>readFileSync(join(out,f),'utf8'), put=(f,v)=>writeFileSync(join(out,f),v);
 const dictionary={};
 for(const line of readFileSync(join(here,'en.tsv'),'utf8').split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue;
  const tab=line.indexOf('\t');if(tab<1)throw Error('Missing tab in dictionary: '+line);
  dictionary[line.slice(0,tab)]=line.slice(tab+1);
 }
 // Transliterate curated fantasy names for display only. Never migrate existing saved names.
 const kanaGroups=['ア イ ウ エ オ','カ キ ク ケ コ','サ シ ス セ ソ','タ チ ツ テ ト','ナ ニ ヌ ネ ノ','ハ ヒ フ ヘ ホ','マ ミ ム メ モ','ヤ ユ ヨ','ラ リ ル レ ロ','ワ ヲ ン','ガ ギ グ ゲ ゴ','ザ ジ ズ ゼ ゾ','ダ ヂ ヅ デ ド','バ ビ ブ ベ ボ','パ ピ プ ペ ポ','ァ ィ ゥ ェ ォ','ャ ュ ョ'];
 const romajiGroups=['a i u e o','ka ki ku ke ko','sa shi su se so','ta chi tsu te to','na ni nu ne no','ha hi fu he ho','ma mi mu me mo','ya yu yo','ra ri ru re ro','wa o n','ga gi gu ge go','za ji zu ze zo','da ji zu de do','ba bi bu be bo','pa pi pu pe po','a i u e o','ya yu yo'];
 const kana=Object.fromEntries(kanaGroups.flatMap((g,i)=>g.split(' ').map((c,j)=>[c,romajiGroups[i].split(' ')[j]])));
 const pairs={ヴァ:'va',ヴィ:'vi',ヴェ:'ve',ヴォ:'vo',ヴ:'v',ティ:'ti',ディ:'di',ファ:'fa',フィ:'fi',フェ:'fe',フォ:'fo',ウィ:'wi',ウェ:'we',ウォ:'wo',シェ:'she',ジェ:'je',チェ:'che',トゥ:'tu',ドゥ:'du'};
 for(const [c,r] of Object.entries(kana))if(r.endsWith('i'))for(const [y,v] of [['ャ','a'],['ュ','u'],['ョ','o']])pairs[c+y]=(r==='shi'?'sh':r==='chi'?'ch':r==='ji'?'j':r.slice(0,-1)+'y')+v;
 function romanize(s){let v='',double=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='ッ'){double=true;continue}if(c==='ー'){continue}const two=pairs[s.slice(i,i+2)];let a=two||pairs[c]||kana[c];if(!a)return null;if(two)i++;if(double){v+=a[0];double=false}v+=a}return v.charAt(0).toUpperCase()+v.slice(1)}
 const names=read('data/companion-names.js').matchAll(/Object\.freeze\((\[[^\n]+\])\)/g);
 let nameCount=0; for(const match of names){for(const name of JSON.parse(match[1])){const en=romanize(name);if(en&&!Object.hasOwn(dictionary,name)){dictionary[name]=en;nameCount++}}}
 // Common curated names read naturally in English.
 for(const [ja,en] of Object.entries({'レオン':'Leon','ノア':'Noah','カイル':'Kyle','ルーク':'Luke','フィン':'Finn','リオ':'Leo','アレン':'Allen','ロイド':'Lloyd','アーサー':'Arthur','エミリア':'Emilia','ルナ':'Luna','ノエル':'Noel','アイラ':'Aira'}))dictionary[ja]=en;
 mkdirSync(join(out,'i18n'),{recursive:true});
 put('i18n/en.js','window.GiftaleEnglishDictionary='+JSON.stringify(dictionary)+';\n');
 for(const f of ['runtime.js','locale.css'])copyFileSync(join(here,f),join(out,'i18n',f));
 const version=createHash('sha256').update(read('i18n/en.js')+read('i18n/runtime.js')+read('i18n/locale.css')).digest('hex').slice(0,12);
 let html=read('index.html');
 // Install early so native dialogs are translated before game initialization.
 html=html.replace(/<script src="i18n\/(?:en\.js|runtime\.js)(?:\?[^"]*)?"><\/script>/g,'').replace(/<link rel="stylesheet" href="i18n\/locale\.css(?:\?[^"]*)?">/g,'');
 if(!html.includes('</head>')||!html.includes('</body>'))throw Error('No injection anchors');
 html=html.replace('</head>','<link rel="stylesheet" href="i18n/locale.css?v='+version+'"><script src="i18n/en.js?v='+version+'"></script><script src="i18n/runtime.js?v='+version+'"></script></head>');
 // Keep game logic independent from displayed labels; allow English spell search as well as Japanese.
 let game=read('game.js'),needle="[learnName(s,n.learning),learnDef(s).name,learnMeta(learningEffectiveSpell(n.learning,s.id))].join(' ').toLowerCase().includes(q)";
 const replacement="(function(){const source=[learnName(s,n.learning),learnDef(s).name,learnMeta(learningEffectiveSpell(n.learning,s.id))];return source.concat(source.map(v=>window.GiftaleI18n?.translate(v)||v)).join(' ').toLowerCase().includes(q)})()";
 if(!game.includes(replacement)){if(!game.includes(needle))throw Error('Spell search anchor missing');game=game.replace(needle,replacement)}
 put('game.js',game);
 let titles=read('core/titles.js');
 const guard="(window.GiftaleI18n?.originalText(next)||next.textContent)==='閉じる'";
 if(!titles.includes(guard)){if(!titles.includes("next.textContent==='閉じる'"))throw Error('Title action guard missing');titles=titles.replace("next.textContent==='閉じる'",guard)}
 put('core/titles.js',titles);
 // Canvas labels are not DOM text; localize at draw time, not in saved objects.
 function patch(f,edits){
  let src=read(f);
  for(const [before,after] of edits){if(src.includes(after))continue;if(!src.includes(before))throw Error('Missing localization anchor in '+f+': '+before);src=src.replace(before,after)}
  put(f,src)
 }
 const tr=expression=>"(window.GiftaleI18n?.display("+expression+")??"+expression+")";
 patch('ui/mage-card.js',[
  ["[[a.name,96,a.color],[' × ',74,gold],[b.name,96,b.color],['の魔法使い',74,white]]","[["+tr("a.name")+",96,a.color],[' × ',74,gold],["+tr("b.name")+",96,b.color],[window.GiftaleI18n?.language==='en'?' Mage':'の魔法使い',74,white]]"],
  ["c.fillText('はじまりの魔法',","c.fillText("+tr("'はじまりの魔法'")+","],
  ["c.fillText(e.spell,","c.fillText("+tr("e.spell")+","]
 ]);
 patch('core/release.js',[
  ...['title','name','sub','owner'].map(k=>["c.fillText(data."+k+",","c.fillText("+tr("data."+k)+","]),
  ["Array.from(data.description).slice(0,100)","Array.from("+tr("data.description")+").slice(0,150)"],
  ["c.fillText('自分の才能を見つける旅。',","c.fillText("+tr("'自分の才能を見つける旅。'")+","],
  ["c.fillText('Giftale  /  #ギフテイル',","c.fillText(window.GiftaleI18n?.language==='en'?'Giftale  /  #Giftale':'Giftale  /  #ギフテイル',"],
  ["encodeURIComponent(data.text)","encodeURIComponent("+tr("data.text")+")"],
  ["navigator.clipboard.writeText(data.text)","navigator.clipboard.writeText("+tr("data.text")+")"],
  ["prompt('投稿文をコピーしてください',data.text)","prompt('投稿文をコピーしてください',"+tr("data.text")+")"],
  ["{files:[file],text:data.text}","{files:[file],text:"+tr("data.text")+"}"]
 ]);
 // Cache-bust changed source scripts for a later release.
 for(const f of ['game.js','core/titles.js','core/release.js','ui/mage-card.js']){
  const hash=createHash('sha256').update(read(f)).digest('hex').slice(0,12);
  const esc=f.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
  html=html.replace(new RegExp('(src="'+esc+')(?:\\?[^"]*)?"','g'),'$1?v='+hash+'"');
 }
 put('index.html',html);
 console.log('Localization installed: '+Object.keys(dictionary).length+' labels (including '+nameCount+' generated names).');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Usage: node apply.mjs <isolated-distribution-directory>');
 applyI18n(resolve(process.argv[2]));
}
