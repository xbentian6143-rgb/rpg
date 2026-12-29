// Notice-only delivery and safe update prompts. Never writes save, auth or checkout state.
(function(){
'use strict';
const build=document.querySelector('meta[name="giftale-release-version"]')?.content;
const origin='https://giftale.games';
if(location.origin!==origin||!build)return;
let owner=null,client=null,unread=0,refreshed=0,pending=null,lastPopup=0,shown=new Set(),sending=new Set();
let poll=null,checking=false,lastCheck=0,updateReady=false;
function available(){return typeof giftaleCloudUser!=='undefined'&&!!giftaleCloudUser&&storeAvailable()}
function resetOwner(){
 const u=available()?giftaleCloudUser:null,c=available()?giftaleCloudClient:null;
 if(u===owner&&c===client)return;
 owner=u;client=c;unread=0;refreshed=0;pending=null;lastPopup=0;shown=new Set();sending=new Set();
 document.getElementById('giftale-notice-prompt')?.close();
}
function same(u,c){return available()&&giftaleCloudUser===u&&giftaleCloudClient===c}
function count(){resetOwner();return unread}
const call=storePersonalCall;
storePersonalCall=async function(op,arg={}){
 if(op!=='personal_summary'){
  const x=await call(op,arg);if(op==='personal_read'){try{await pending}catch{}refreshed=0}return x;
 }
 resetOwner();if(!owner)return call(op,arg);
 const u=owner,c=client;if(pending)return pending;
 if(refreshed&&Date.now()-refreshed<15000)return {unread};
 const task=(async()=>{const x=await call(op,arg);if(same(u,c)){
  const n=Math.max(0,Number(x?.unread)||0);if(n!==unread){lastPopup=0;shown.clear();document.getElementById('giftale-notice-prompt')?.close()}
  unread=n;refreshed=Date.now();paint();scheduleUI();
 }return x})();
 pending=task;try{return await task}finally{if(pending===task)pending=null}
};
storePersonalUnread=count;
const badge=storePersonalBadge;
storePersonalBadge=function(){badge();scheduleUI()};
function paint(){
 if(typeof screen==='undefined'||screen!=='home')return;
 const el=document.getElementById('giftale-personal-notice'),label=document.getElementById('giftale-personal-notice-count');
 if(el)el.style.display=unread?'':'none';if(label)label.textContent=String(unread);
}
function safeHome(){
 return typeof screen!=='undefined'&&screen==='home'&&document.visibilityState==='visible'&&!giftaleReading&&!giftaleFlowActive&&!giftaleRestorePending()&&!giftaleResetting&&!giftaleCloudConflict&&!giftalePlayPaused&&!guideOpen&&!storeBusy&&!document.querySelector('dialog[open]');
}
let scheduled=false;
function scheduleUI(){
 if(scheduled)return;scheduled=true;setTimeout(()=>{scheduled=false;try{ui()}catch(e){console.warn('notice display',e)}},100);
}
function inView(el){
 if(!el||!el.isConnected||document.visibilityState!=='visible')return false;
 const r=el.getBoundingClientRect(),s=getComputedStyle(el);
 return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight;
}
// Read-only, authenticated summary request with a distinguishable first-party log
// header. No notice is marked read, and no database row is inserted or modified.
async function impression(kind,el){
 if(!owner||!unread||!inView(el))return;
 const key=kind+':'+unread;if(shown.has(key)||sending.has(key))return;
 const u=owner,c=client; sending.add(key);
 try{
  const req=c.rpc('giftale_store',{op:'personal_summary',arg:{}});
  if(typeof req.setHeader!=='function')return;
  const result=await req.setHeader('X-Client-Info','giftale-notice-display-v1/'+kind);
  if(!result.error&&same(u,c))shown.add(key);
 }catch(e){console.warn('notice display telemetry',e)}finally{if(same(u,c))sending.delete(key)}
}
function button(text,primary,fn){const b=document.createElement('button');b.type='button';if(primary)b.className='primary';b.textContent=text;b.onclick=fn;return b}
function ui(){
 resetOwner();paint();
 if(typeof screen==='undefined'||screen!=='home'||document.visibilityState!=='visible')return;
 const el=document.getElementById('giftale-personal-notice');
 if(!document.querySelector('dialog[open]'))void impression('home',el);
 if(unread&&safeHome()&&lastPopup!==unread){
  const u=owner,c=client;const d=document.createElement('dialog');d.id='giftale-notice-prompt';d.className='guide-dialog';
  d.setAttribute('aria-labelledby','giftale-notice-prompt-title');
  const h=document.createElement('h2');h.id='giftale-notice-prompt-title';h.textContent='✉ 新しいお知らせ';
  const p=document.createElement('p');p.textContent='運営からのお知らせが'+unread+'件届いています。';
  d.append(h,p,button('お知らせを確認する',true,()=>{d.close();if(same(u,c))void storeOpen('inbox')}),button('あとで',false,()=>d.close()));
  d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);
  try{d.showModal();lastPopup=unread;requestAnimationFrame(()=>void impression('popup',d))}catch{d.remove()}
  return;
 }
 if(updateReady&&safeHome())showUpdate();
}
function showUpdate(){
 if(document.getElementById('giftale-release-update'))return;
 const el=document.createElement('section');el.id='giftale-release-update';el.className='giftale-panel';el.setAttribute('role','status');
 const t=document.createElement('strong');t.textContent='新しいバージョンがあります';
 const p=document.createElement('p');p.textContent='ホーム画面で更新すると、最新のお知らせや改善を利用できます。';
 const b=button('最新バージョンに更新',true,()=>{
  if(!safeHome()||!giftaleCloudReady||!giftaleCloudLastOK||giftaleCloudBusy||giftaleLocalFailed){p.textContent='セーブの同期完了後に更新してください。';return}
  // User-initiated only; no forced reload or storage clearing.
  location.reload();
 });
 el.append(t,p,b);document.getElementById('app')?.prepend(el);
}
async function checkVersion(){
 if(checking||document.visibilityState!=='visible'||Date.now()-lastCheck<300000)return;
 lastCheck=Date.now();checking=true;
 try{const r=await fetch('/release-version.json',{cache:'no-store',credentials:'same-origin'});if(!r.ok)return;
 const x=await r.json();if(typeof x.version==='string'&&/^[a-f0-9]{16}$/.test(x.version)&&x.version!==build){updateReady=true;scheduleUI()}
 }catch{}finally{checking=false}
}
async function refresh(){
 resetOwner();if(!owner||document.visibilityState!=='visible'||navigator.onLine===false)return;
 try{await storePersonalCall('personal_summary')}catch(e){console.warn('notice refresh (independent)',e)}
 scheduleUI();
}
const start=storeStart;
storeStart=function(){
 start();if(!poll){
  poll=setInterval(()=>{void refresh();void checkVersion()},30000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void refresh();void checkVersion()}});
  window.addEventListener('online',()=>{void refresh();void checkVersion()});
  setTimeout(()=>void checkVersion(),1500);
 }
 void refresh();scheduleUI();
};
})();
