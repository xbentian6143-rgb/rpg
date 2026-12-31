/* Real authenticated sparring integration. No QA access code or test fixture. */
(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const date=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date()),clone=x=>structuredClone(x);
let dialog=null,battleToken=null,target=null,targetKey=null,owner=null,remote=null,remoteOwner=null,remoteLogin=null,rivalSnapshot=null,opening=false,recovering=null;
const active=()=>!!(giftaleCloudReady&&!giftaleCloudConflict&&!giftaleResetting&&!giftaleFlowActive&&!giftaleReading&&!giftaleDrawPending()&&!giftalePlayPaused&&!giftaleRestorePending()&&v2DeviceCurrent()&&giftaleCloudClient&&giftaleCloudUser);
function authError(){return Error('クラウド同期済みの端末で再度お試しください。')}
async function api(op,body={}){
 if(!active())throw authError();
 const client=giftaleCloudClient,uid=giftaleCloudUser,original=p,a=await client.auth.getSession();
 if(a.error||!a.data?.session||a.data.session.user.id!==uid||p!==original||!active())throw authError();
 // Use the existing client session and endpoint, with no new browser credential.
 const response=await client.functions.invoke('giftale-sparring-live-v1',{body:{op,...body}});
 if(p!==original||client!==giftaleCloudClient||uid!==giftaleCloudUser||!active())throw authError();
 if(response.error||response.data?.error)throw Error('模擬戦サーバーとの通信に失敗しました。同期状況を確認して再試行してください。');
 return response.data;
}
async function syncSave(){
 if(!active())throw authError();const original=p;
 for(let i=0;i<100&&giftaleCloudBusy;i++)await new Promise(r=>setTimeout(r,80));
 if(!active()||p!==original||giftaleCloudBusy)throw authError();
 if(!giftaleCloudLastOK){await giftaleCloudFlush()}
 if(!active()||p!==original||!giftaleCloudLastOK||giftaleLocalFailed)throw authError();
 return giftaleCloudRevision;
}
function safeSave(){
 if(!active())throw authError();save();
 if(giftaleLocalFailed||!active())throw authError();
}
function ledger(){return p.sparringLiveV1??={applied:{},pending:null}}
function localGP(){return remoteOwner===p&&remoteLogin===giftaleCloudUser?Math.max(0,Number(remote?.gp)||0):0;}
function setRemote(value){
 if(value&&Array.isArray(value.history)){remote=value;remoteOwner=p;remoteLogin=giftaleCloudUser;}return remote;
}
function getRecord(){
 const data=remoteOwner===p&&remoteLogin===giftaleCloudUser&&remote?clone(remote):{gp:0,xp:0,visits:{},history:[],matchTotals:{},uses:{},coreUses:{},daily:{day:date(),opponents:[],count:0},incoming:null};
 if(targetKey)data.daily.opponents=data.daily.opponents.includes(targetKey)?[1]:[];
 return data;
}
function visitButton(row){
 if(!row.rivalKey||row.isSelf||row.members?.length<3)return '';
 if(!unlocked())return '<button type="button" class="gh-spar-locked" data-spar-locked>拠点訪問・模擬戦 🔒</button>';
 return '<button type="button" class="primary gh-spar-visit" data-spar-visit="'+esc(row.rivalKey)+'">拠点訪問・模擬戦</button>';
}
function unlocked(character=p,companions=roster().length){
 const r=character?.records?.['demon-castle']; // Story 2-3; independent of later introduction popups.
 return companions>=2&&(r===true||!!(r&&typeof r==='object'&&Number(r.count)>0));
}

function scene(){let members=[p,...roster()].slice(0,3);return {name:giftalePlayerName(p.avatarName),guild:giftaleGuildRanking.guildName(p.guildName,giftalePlayerName(p.avatarName)),level:p.level,xp:p.xp,theme:giftaleTheme('world'),chars:members.map((c,j)=>{let ch=j?companionBuild(c.seed,p.level):p,st=ch.learning;let avatar=j?(c.appearance||avatarData(c.seed)):playerAvatar();return{name:j?c.name:giftalePlayerName(p.avatarName),level:ch.level||p.level,hp:ch.hp,mp:ch.mp,power:ch.power,defense:ch.defense,attributes:(st.active||[]).slice(0,3),title:c.titleEquipped||'',portrait:'data:image/svg+xml,'+encodeURIComponent(avatarSVG(avatar,true)),spells:(ch.learningDeck||[]).slice(0,6).map(id=>{let s=learningEffectiveSpell(st,id);if(!s)return null;let v=learningPerformance(st,s,ch);return{id,name:learnName(s,st),...v,shape:s.shape,reach:s.reach||null,target:s.target,uses:ch.uses?.[s.core]||0,spellUses:ch.spellUses?.[id]||0}}).filter(Boolean)}})}}

const portraitCache=new Map();
function visitorPortrait(index,j){
 if(!valid()||index!==target)return '';
 const m=rivalSnapshot?.chars[j];if(!m)return '';
 const key=JSON.stringify(m.appearance||{});
 if(!portraitCache.has(key))portraitCache.set(key,'data:image/svg+xml,'+encodeURIComponent(avatarSVG(friendSafeAvatar(m.appearance),true)));
 return portraitCache.get(key);
}
function visitorIdentity(index,j){
 if(!valid()||index!==target)return null;
 return {guild:rivalSnapshot.guild,title:titleEntry(rivalSnapshot.chars[j]?.title)?.name||''};
}
function cardFace(s,ch){
 const adjusted={...s};
 // Display the actual sparring heal amount instead of a misleading exploration value.
 const c=giftaleCardFace(s,adjusted,ch,s.name);
 if(['heal','cure','life'].includes(s.effect)){
  const n=Math.max(1,Math.round((s.effect==='cure'?40:30)*ch.power/100*s.strength*.3));
  return giftaleIcons.chip(s.core)+giftaleIcons.icon(s.core)+'<strong>'+esc(s.name)+'</strong><small>回復 '+n+' / MP '+s.mp+'</small>';
 }
 return c;
}
function battleGround(x,y){return giftaleTerrainGround(0,x,y)}
function setView(v){if(valid())dialog.dataset.view=v}
function playSound(id){try{giftaleAudio.effect(id)}catch{}}
// Both teams reuse the original normal-battle visual and audio routines.
const sparAudioBattle={phase:"magic",fx:null};
function fxCell(f,x,y){return enemyFeedback.cell(f,x,y)}
function fxOverlay(f){return giftaleBattleTrajectory(f)+enemyFeedback.heads(f)}
function fxUnit(f,x,y){return giftaleArtUnit(f,x,y)}
function fxDuration(f){return learningImpactDuration(f)}
function fxSound(f,speed){try{sparAudioBattle.fx=f;giftaleAudio.observe(f?sparAudioBattle:null,speed)}catch(e){console.warn("Sparring effect sound",e)}}
function close(){fxSound(null,1);if(dialog?.open)dialog.close()}
// Keep the current ranking visible behind an immediate modal. The same
// dialog becomes the visit frame; never expose an empty iframe while loading.
function visitLoading(){
 const d=document.createElement('dialog');d.className='giftale-spar-visit-loading';d.setAttribute('aria-label','拠点へ移動中です');
 d.innerHTML='<div class="spar-visit-loading-panel" role="status" aria-live="polite"><span class="spar-visit-spinner" aria-hidden="true"></span><strong>拠点へ移動中です…</strong><small>相手の旅団の情報を取得しています。</small></div>';
 d.addEventListener('cancel',e=>e.preventDefault());document.body.append(d);d.showModal();return d;
}
function makeDialog(index,loading=null){
 target=index;owner=p;battleToken=null;
 const d=loading||document.createElement('dialog');dialog=d;d.className='giftale-spar-live-dialog';d.setAttribute('aria-label',index?'模擬戦':'模擬戦の記録');
 const f=document.createElement('iframe');f.title=index?'旅団の拠点・模擬戦':'模擬戦の記録';
 let timer=null,frameError=null;
 if(loading){
  d.dataset.visitLoading='true';
  const fail=()=>{if(dialog===d&&d.open){frameError=Error('拠点の表示に失敗しました。通信状況を確認して再試行してください。');d.close()}};
  timer=setTimeout(fail,20000);
  f.addEventListener('load',()=>{
   if(dialog!==d||!d.open)return;
   if(!valid()||!f.contentDocument?.querySelector('#app .gh-visitor')){fail();return;}
   clearTimeout(timer);timer=null;d.querySelector('.spar-visit-loading-panel')?.remove();delete d.dataset.visitLoading;
  },{once:true});
 }
 f.src='sparring/index.html?ui=live-20270101-teleport&'+(index?'opponent='+index:'record=1');
 d.append(f);d.addEventListener('cancel',e=>e.preventDefault());
 d.addEventListener('close',()=>{clearTimeout(timer);d.remove();if(dialog!==d)return;dialog=null;target=null;targetKey=null;owner=null;battleToken=null;rivalSnapshot=null;render();if(frameError)connectionError(frameError);else document.querySelector('.gr-dialog[open]')?.dispatchEvent(new Event('giftale-sparring-return'))},{once:true});
 if(!loading){document.body.append(d);d.showModal()}
}
function connectionError(e){console.warn('Sparring server',e);const d=document.querySelector('.gr-dialog[open]');if(d){let note=d.querySelector('[data-spar-server-error]');if(!note){note=document.createElement('p');note.dataset.sparServerError='';note.className='gr-status';note.setAttribute('role','alert');d.querySelector('.gr-body').prepend(note)}note.textContent=e.message||'模擬戦サーバーに接続できません。';note.scrollIntoView({block:'nearest'})} }

async function open(key){
 if(!/^[a-f0-9]{64}$/.test(key)||!unlocked()||!['home','dungeon'].includes(screen)||dialog||opening)return;
 opening=true;const original=p,login=giftaleCloudUser,client=giftaleCloudClient,ranking=document.querySelector('.gr-dialog[open]');
 let loading=null,timer=null,expired=false;
 const current=()=>!expired&&p===original&&login===giftaleCloudUser&&client===giftaleCloudClient&&active()&&unlocked()&&['home','dungeon'].includes(screen)&&ranking?.open&&loading?.open;
 try{
  loading=visitLoading();
  const request=(async()=>{
   await refresh();
   if(!current())throw authError();
   return api('visit',{id:crypto.randomUUID(),rival:key});
  })();
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('拠点の読み込みに時間がかかっています。通信状況を確認して再試行してください。'))},25000)});
  const data=await Promise.race([request,timeout]);
  if(!current())return;
  setRemote(data);rivalSnapshot=data.opponent;targetKey=key;portraitCache.clear();makeDialog(1,loading);loading=null;
 }catch(e){connectionError(e)}finally{clearTimeout(timer);if(loading){if(loading.open)loading.close();loading.remove()}opening=false}
}
async function record(){if(dialog||opening||!unlocked()||!['home','dungeon'].includes(screen))return;opening=true;try{await refresh();makeDialog(0)}catch(e){connectionError(e)}finally{opening=false}}
function valid(){return dialog?.open&&owner===p&&unlocked()&&active()}
function withPortraits(snapshot,fallback){return {...snapshot,chars:snapshot.chars.map((c,i)=>({...c,portrait:fallback.chars[i].portrait}))}}
function rivalPortraits(s){return {...s,chars:s.chars.map((c,i)=>({...c,portrait:visitorPortrait(1,i)}))}}
async function begin(index){
 if(!valid()||index!==1||!targetKey||battleToken)return null;
 const original=p,expectedRevision=await syncSave(),id=crypto.randomUUID(),party=scene();if(p!==original||!valid())throw authError();
 const info=await api('begin',{id,rival:targetKey,expectedRevision,teleportVersion:1});
 if(!valid()||p!==original||!info.party||!info.opponent)return null;
 if(info.party.teleportVersion!==1)throw Error('模擬戦サーバーが更新中です。時間をおいて再度お試しください。');
 rivalSnapshot=info.opponent;portraitCache.clear();
 battleToken={id,trace:[],offset:0,chain:Promise.resolve()};ledger().pending={id,trace:[],complete:false};safeSave();
 return {id,seed:info.seed,party:withPortraits(info.party,party),opponent:rivalPortraits(info.opponent)}
}
async function syncTrace(id,trace,offset=0){let response={count:offset};if(trace.length===0)return api('checkpoint',{id,actions:[]});while(offset<trace.length){const next=Math.min(trace.length,offset+6);response=await api('checkpoint',{id,actions:trace.slice(0,next)});if(response.receipt)return response;if(!Number.isInteger(response.count)||response.count<=offset)throw Error('戦闘記録の同期に失敗しました');offset=response.count}return response}
function action(a){if(!valid()||!battleToken)return;const bt=battleToken;bt.trace.push(clone(a));if(bt.trace.length%6===0){const trace=clone(bt.trace);bt.chain=bt.chain.then(async()=>{if(bt.receipt)return;const q=await syncTrace(bt.id,trace,bt.offset);bt.offset=q.count;if(q.receipt)bt.receipt=q}).catch(e=>{console.warn('Checkpoint will retry',e)})}}

async function applyReceipt(receipt){
 if(!active())throw authError();
 const original=p;
 const x=window.GiftaleSparringReceipt.prepare(p,receipt,(ch,x,id)=>{
  // Stable random growth if the same unapplied receipt is recovered later.
  learningGrantExperience(ch,x,learningRandom(renewalHash(id)));
 });
 if(x.next){
  const before=clone(p);
  try{
   Object.assign(p,x.next);safeSave();
  }catch(e){
   // Restore memory if the normal local save did not commit; do not write
   // foreign characters, clear storage, or modify the server save directly.
   if(p===original){for(const k of Object.keys(p))if(!Object.hasOwn(before,k))delete p[k];Object.assign(p,before)}
   throw e;
  }
 }
 if(receipt.acknowledged)return x.uses;
 await syncSave();
 if(p!==original)throw authError();
 const ack=await api('ack',{id:receipt.id});
 if(!ack.acknowledged)throw Error('報酬は保存済みです。同期後に再取得します。');
 return x.uses;
}
async function refresh(){
 if(recovering)return recovering;
 const original=p;
 const task=(async()=>{
  let data=await api('status');if(p!==original)throw authError();setRemote(data);
  const pending=p.sparringLiveV1?.pending;let recovered=false;
  if(pending?.complete){
   let answer=await api('receipt',{id:pending.id});
   if(!answer.receipt)answer=await syncTrace(pending.id,pending.trace);
   if(answer.receipt){await applyReceipt(answer.receipt);recovered=true}
  }
  for(const id of data.pending||[]){if(p!==original)throw authError();const v=await api('receipt',{id});if(v.receipt){await applyReceipt(v.receipt);recovered=true}}
  // The first status is already authoritative if recovery made no changes.
  // Preserve the fresh status read after any receipt application.
  if(recovered){data=await api('status');setRemote(data)}
  return data;
 })();recovering=task;
 try{return await task}finally{if(recovering===task)recovering=null}
}
async function settle(id,result){
 if(!valid()||!battleToken||battleToken.id!==id)return null;
 const bt=battleToken;ledger().pending={id,trace:clone(bt.trace),complete:true};safeSave();
 await bt.chain;
 const ans=bt.receipt||await syncTrace(id,bt.trace,bt.offset);
 const r=ans.receipt||(await api('receipt',{id})).receipt;
 if(!r||r.result!==result)throw Error('サーバーで勝敗を確認できませんでした');
 if(!valid())return null;await applyReceipt(r);if(!valid())return null;
 setRemote(await api('status'));battleToken=null;
 return {reward:{xp:r.xp,gp:r.gp,uses:(r.uses||[]).reduce((n,v)=>n+Object.values(v).reduce((a,b)=>a+b,0),0)},data:getRecord()};
}
window.GiftaleSparring={online:true,localGP,visitButton,open,record,close,begin,settle,action,refresh,unlocked,needsVisitHelp:()=>valid()&&window.GiftaleGuildOnboarding?.needsVisitHelp(),markVisitHelp:()=>{if(valid())window.GiftaleGuildOnboarding?.markVisitHelp()},visitorPortrait,visitorIdentity,roomBackground:giftaleHome.roomBackground,cardFace,battleGround,setView,playSound,fxCell,fxOverlay,fxUnit,fxDuration,fxSound,ownParty:()=>valid()?scene():null,getRecord,getIncomingRecord:()=>remoteOwner===p&&remoteLogin===giftaleCloudUser?remote?.incoming:null,publicVisitCount:()=>null,getOpponent:()=>rivalSnapshot?rivalPortraits(rivalSnapshot):null};
})();
