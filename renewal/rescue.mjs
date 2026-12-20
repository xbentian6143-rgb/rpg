import {buildLocal} from './local-copy.mjs';
import {buildBeta} from './beta.mjs';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const source=join(here,'../beta-origin');
const view=String.raw`// Read only the two documented beta save slots. Never infer Google linkage
// from a nonempty account ID: guests have server identities as well.
function rescueRecord(store,valid){
 const current=store.getItem('magic-rpg-auto-learning-v1');
 const raw=current??store.getItem('magic-rpg-auto-learning-legacy-v1');
 if(raw===null)return {kind:'missing'};
 try{
  const account=JSON.parse(raw);
  if(!account||account.edition||current!==null&&(account.schemaVersion!==1||!account.activeCharacterId))throw Error();
  const p=current===null?account:account.characters?.[account.activeCharacterId]?.progress;
  if(!valid(p))throw Error();
  return {kind:'found',level:p.level,name:typeof p.avatarName==='string'?p.avatarName.slice(0,30):''};
 }catch{return {kind:'damaged'}}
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
  missing:['現在の記録が見つかりません','以前使っていたブラウザか、ホーム画面のアイコンから開いてください。すでにGoogleに連携していた方は移転先のβ版で復元できます。'],
  damaged:['記録を読み取れません','元の記録を保護するため、冒険の起動を止めました。下のボタンからバックアップを確認してください。'],
  blocked:['保存領域にアクセスできません','ブラウザの設定を確認し、元の端末で開き直してください。サイトのデータは消さないでください。']
 };
 const [status,hint]=guidance[record.kind];
 $('status').textContent=status;$('hint').textContent=hint;
 if(record.kind==='found'){
  $('character').textContent=(record.name||'冒険者')+'　Lv.'+record.level;
  action('actions','./play/','この冒険を開く','表示例です。公開後は控えを作り、以前のβ版の冒険を開きます。',true);
 }
 if(record.kind!=='blocked')action('actions','./play/recovery','バックアップを確認・保存','表示例です。公開後はβ版の控えを確認し、JSON形式で保存できます。');
 action('linked','https://beta.giftale.games/','移転先のβ版へ','表示例です。移転先はまだ公開していません。',record.kind!=='found');
}
`;
const controls='<div class="test">開発用の表示例です。端末のセーブは読みません。<label><select id="sample" aria-label="記録の状態"><option value="found">冒険あり</option><option value="missing">記録なし</option><option value="damaged">読み取りエラー</option><option value="blocked">ブラウザの保存制限</option></select></label></div>';
const preview=`
document.getElementById('local').onclick=e=>{e.preventDefault();document.getElementById('local-note').textContent='表示例です。実際のコピーは作りません。'};
document.getElementById('local').onkeydown=e=>{if(e.key==='Enter'||e.key===' ')document.getElementById('local').onclick(e)};
const select=document.getElementById('sample');
select.onchange=()=>showRescue({kind:select.value,name:'旅人',level:12},true);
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
 const script=release?view:view.slice(view.indexOf('function showRescue'));
 body=body.replace('<!--test-only-->',release?'':controls).replace('/*GUIDE*/',()=>script+load);
 writeFileSync(join(dir,'index.html'),body,{flag:'wx'});
}
