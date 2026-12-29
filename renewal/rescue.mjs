import {buildLocal,localCandidate} from './local-copy.mjs';
import {buildBeta} from './beta.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const source=join(here,'../beta-origin');
const view=String.raw`// A guest may have an account ID. Only the separate play client checks the session.
function rescueRecord(store,valid){
 const slot='magic-rpg-auto-learning-v1';
 const present=store.getItem(slot)!==null||store.getItem('magic-rpg-auto-learning-legacy-v1')!==null;
 const record={kind:present?'damaged':'missing'};
 const describe=p=>({level:p.level,name:typeof p.avatarName==='string'?p.avatarName.slice(0,30):''});
 try{
  const source=localCandidate(store,null,valid);
  if(!['gender','concept'].includes(source.progress.giftaleIntro)){
   Object.assign(record,describe(source.progress));
   record.kind=source.kind==='backup'?'backup':source.kind==='legacy'?'legacy':'found';
  }
 }catch(e){if(e.name==='SecurityError')throw e}
 const copy=store.getItem('giftale-beta-copy-v1:'+slot);
 if(copy!==null){
  try{
   const saved=localCandidate(store,{getItem:()=>copy},valid);
   record.copy=describe(saved.progress);
  }catch{record.badCopy=true}
 }
 return record;
}
function showRescue(record,preview){
 const $=id=>document.getElementById(id);
 $('result').textContent='';
 $('character').textContent='';
 $('actions').replaceChildren();$('linked').replaceChildren();
 const action=(group,href,label,explain,primary=false)=>{
  const el=document.createElement(preview?'button':'a');
  if(preview)el.onclick=()=>{$('result').textContent=explain};
  else{el.href=href;el.rel='noreferrer'}
  el.className=primary?'action primary':'action';el.textContent=label;
  $(group).append(el);
 };
 const guidance={
  found:['冒険が見つかりました','以前の冒険を開くと、初回にこの端末の中に控えを作ります。認証が切れて開けないときは「端末専用のコピー」をお試しください。'],
  legacy:['以前の冒険が見つかりました','この記録は端末にだけ保存されています。コピーを作ると、同じブラウザで遊び続けられます。'],
  backup:['直前のバックアップがあります','現在の冒険を読み取れません。バックアップの名前とレベルを確認して、端末専用のコピーから再開できます。'],
  missing:['現在の記録が見つかりません','以前使っていたブラウザか、ホーム画面のアイコンから開いてください。すでにGoogleに連携していた方は移転先のβ版で復元できます。'],
  damaged:['記録を読み取れません','元の記録を保護するため、冒険の起動を止めました。下のボタンからバックアップを確認してください。'],
  blocked:['保存領域にアクセスできません','ブラウザの設定を確認し、元の端末で開き直してください。サイトのデータは消さないでください。']
 };
 const [status,hint]=guidance[record.kind];
 $('status').textContent=status;$('hint').textContent=hint;
 const label=info=>(info.name||'冒険者')+'　Lv.'+info.level;
 if(['found','legacy','backup'].includes(record.kind))$('character').textContent=label(record);
 if(record.kind==='found'){
  action('actions','./play/','この冒険を開く','表示例です。公開後は控えを作り、以前のβ版の冒険と認証を確認します。',true);
 }
 const localAction=record.copy||['backup','legacy'].includes(record.kind);
 if(record.copy||!record.badCopy&&localAction){
  action('actions','./local/',record.copy?'端末専用コピーを再開　'+label(record.copy):'端末専用コピーを作る',
   '表示例です。名前とレベルを確認してから、このブラウザにだけ保存するコピーで遊べます。',record.kind!=='found');
 }
 if(record.badCopy)$('result').textContent='端末専用コピーを読み取れません。上書きせず、元の記録の控えを保存してください。';
 if(record.kind!=='blocked')action('actions','./play/recovery','バックアップを確認・保存','表示例です。公開後はβ版の控えを確認し、JSON形式で保存できます。');
 $('local-help').hidden=!!localAction||!!record.badCopy||record.kind!=='found';
 action('linked','https://beta.giftale.games/','移転先のβ版へ','表示例です。移転先はまだ公開していません。',!localAction&&record.kind!=='found');
}
`;
const controls='<div class="test">開発用の表示例です。端末のセーブは読みません。<label><select id="sample" aria-label="記録の状態"><option value="found">冒険あり</option><option value="legacy">端末のみに記録あり</option><option value="backup">直前のバックアップのみ</option><option value="copy">端末専用コピーあり</option><option value="missing">記録なし</option><option value="damaged">読み取りエラー</option><option value="blocked">ブラウザの保存制限</option></select></label></div>';
const preview=`
document.getElementById('local').onclick=e=>{e.preventDefault();document.getElementById('local-note').textContent='表示例です。実際のコピーは作りません。'};
document.getElementById('local').onkeydown=e=>{if(e.key==='Enter'||e.key===' ')document.getElementById('local').onclick(e)};
const select=document.getElementById('sample');
select.onchange=()=>showRescue(select.value==='copy'?{kind:'found',name:'旅人',level:12,copy:{name:'旅人',level:15}}:{kind:select.value,name:'旅人',level:12},true);
select.onchange();`;
export function buildGuide(out,release){
 const dir=join(out,'beta-rescue');
 mkdirSync(dir,{recursive:true});
 let body=readFileSync(join(here,'web/rescue.html'),'utf8');
 let load=preview;
 if(release){
  const valid=readFileSync(join(source,'storage/account.js'),'utf8').match(/^function validCharacter\(p\).*$/m)?.[0];
  if(!valid)throw Error('Missing legacy validator');
  load=valid+`
if(location.origin==='https://giftale.games'&&['/beta-rescue/','/beta-rescue/index.html'].includes(location.pathname)){
 let record;
 try{record=rescueRecord(localStorage,validCharacter)}catch{record={kind:'blocked'}}
 showRescue(record,false);
 if(new URLSearchParams(location.search).has('interrupted'))document.getElementById('result').textContent='連携手続きが中断されました。元の冒険からやり直してください。';
}else document.getElementById('status').textContent='元のアドレスで開いてください。';`;
  buildBeta(source,join(dir,'play'),{rescue:true});
  buildLocal(source,join(dir,'local'));
  body=body.replace('id="local"','id="local" href="./local/"');
 }
 const script=release?localCandidate.toString()+'\n'+view:view.slice(view.indexOf('function showRescue'));
 body=body.replace('<!--test-only-->',release?'':controls).replace('/*GUIDE*/',()=>script+load);
 writeFileSync(join(dir,'index.html'),body,{flag:'wx'});
}
