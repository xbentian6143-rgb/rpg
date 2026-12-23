'use strict';
const el=id=>document.getElementById(id),base='media/promo/';
const asset=name=>base+name+'?v=20261223';
let items=[],kind='sets',shareFile=null,shareVersion=0,shareController=null;
const buttons=Array.from(document.querySelectorAll('[data-kind]'));
const mediaType=item=>item.kind==='image'?'image/png':'video/mp4';
const saveAction=item=>item.kind==='image'?'画像を保存':'ビデオを保存';
const fallbackText=item=>item.kind==='image'
 ?'共有できない場合：Safariで開き直すか、画像を直接開いて長押しし「写真に保存」を選択してください。ファイルに保存した場合も、ファイルアプリで画像を開き、共有から写真に保存できます。'
 :'共有できない場合：Safariで開き直すか、MP4をファイルに保存し、iPhoneの「ファイル」アプリで動画を開いて、共有メニューの「ビデオを保存」を選んでください。';
function prepareShare(item){
 const version=++shareVersion,button=el('share');shareFile=null;
 shareController?.abort();
 const fallback=message=>{if(version!==shareVersion)return;button.hidden=true;button.disabled=true;el('share-status').textContent=message;el('download').classList.add('primary-fallback')};
 button.hidden=false;button.disabled=true;button.textContent='写真アプリに保存するため準備中…';
 el('share-status').textContent='';el('download').classList.remove('primary-fallback');
 if(typeof navigator.share!=='function'||typeof navigator.canShare!=='function'||typeof File!=='function'){
  fallback('このブラウザでは写真への直接共有に対応していません。下の保存方法をご利用ください。');return;
 }
 shareController=new AbortController();
 fetch(asset(item.file),{signal:shareController.signal}).then(r=>{if(!r.ok)throw Error('素材を取得できません');return r.blob()}).then(blob=>{
  if(version!==shareVersion)return;
  const file=new File([blob],'Giftale_'+item.file,{type:mediaType(item)});
  if(!navigator.canShare({files:[file]})){fallback('このブラウザでは素材の共有に対応していません。下の保存方法をご利用ください。');return}
  shareFile=file;button.disabled=false;button.textContent='写真アプリに保存';
 }).catch(()=>fallback('共有の準備ができませんでした。素材をファイルに保存するか、再読み込みしてください。'));
}
function show(){
 const item=items.find(x=>x.file===el('item').value);
 if(!item){el('preview').hidden=true;return}
 el('preview').hidden=false;el('title').textContent=item.title;el('media').replaceChildren();
 let node;
 if(item.kind==='image'){node=document.createElement('img');node.alt=item.title;node.src=asset(item.file);}
 else{node=document.createElement('video');node.controls=true;node.playsInline=true;node.preload='metadata';node.poster=asset(item.poster);node.src=asset(item.file);}
 el('media').append(node);
 const info=item.kind==='image'?'PNG画像｜刷新前と正式版のドット絵を比較。':item.kind==='awakening'?'MP4動画・無音｜正式版のドット絵と覚醒演出を使った投稿用動画。':'MP4動画・無音｜現行のキャラクター・魔法の着弾ドット絵・戦闘例を使って投稿用に再構成。実際のプレイ画面の直接録画ではありません。';
 el('note').textContent=(item.set?item.count+'種類・約'+Math.round(item.duration)+'秒｜':'')+info;
 el('download').href=asset(item.file);el('download').download='Giftale_'+item.file;el('download').textContent=(item.kind==='image'?'PNG画像':'MP4動画')+'をファイルに保存';
 el('open-media').href=asset(item.file);
 el('open-media').textContent=item.kind==='image'?'画像を直接開く（長押し保存）':'動画を直接開く';
 el('save-help').textContent='iPhoneの共有メニューで「'+saveAction(item)+'」を選ぶと写真アプリに保存できます。';
 el('fallback-help').textContent=fallbackText(item);
 prepareShare(item);
}
el('share').onclick=()=>{
 // Start native sharing synchronously within the tap's user activation, not after a fetch.
 if(!shareFile)return;
 const version=shareVersion,button=el('share');
 const restore=()=>{if(version===shareVersion)button.disabled=false};
 const onError=e=>{if(version===shareVersion&&e?.name!=='AbortError')el('share-status').textContent='共有できませんでした。Safariまたはファイルアプリ経由の保存方法をご利用ください。';restore()};
 try{
  const operation=navigator.share({files:[shareFile]});
  button.disabled=true;
  Promise.resolve(operation).then(()=>{if(version===shareVersion)el('share-status').textContent='共有メニューを閉じました。写真アプリに保存されたか確認してください。';restore()},onError);
 }catch(e){onError(e)}
};
function selectKind(next){
 kind=next;for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.kind===kind));
 const list=items.filter(x=>kind==='sets'?x.set:x.kind===kind&&!x.set);el('item').replaceChildren();
 for(const x of list){const o=document.createElement('option');o.value=x.file;o.textContent=x.title;el('item').append(o)}
 el('status').textContent=list.length+'種類の素材';show();
}
for(const b of buttons)b.onclick=()=>selectKind(b.dataset.kind);
el('item').onchange=show;
Promise.all(['clips.json','images.json'].map(f=>fetch(asset(f)).then(r=>{if(!r.ok)throw Error('素材情報を取得できません');return r.json()}))).then(([clips,images])=>{items=[...clips.filter(x=>x.kind!=='image'),...images];selectKind('sets')}).catch(()=>{el('status').textContent='素材情報を読み込めませんでした。再読み込みしてください。'});
