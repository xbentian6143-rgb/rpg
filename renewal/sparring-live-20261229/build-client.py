"""Reuse visual bridge and battle renderer, exclude QA transport and fixture users."""
from pathlib import Path
import sys
src=Path(sys.argv[1]);out=Path(sys.argv[2])
out.mkdir(exist_ok=True)
src_js=(src/'core/sparring-dev.js').read_text()
def between(a,b):return src_js[src_js.index(a):src_js.index(b)]
header=r'''/* Real authenticated sparring integration. No QA access code or test fixture. */
(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const date=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date()),clone=x=>structuredClone(x);
let dialog=null,battleToken=null,target=null,targetKey=null,owner=null,remote=null,remoteOwner=null,rivalSnapshot=null,opening=false,recovering=null;
const active=()=>!!(giftaleCloudReady&&!giftaleCloudConflict&&!giftaleResetting&&!giftalePlayPaused&&!giftaleRestorePending()&&v2DeviceCurrent()&&giftaleCloudClient&&giftaleCloudUser);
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
function localGP(){return remoteOwner===p?Math.max(0,Number(remote?.gp)||0):0;}
function setRemote(value){
 if(value&&Array.isArray(value.history)){remote=value;remoteOwner=p;}return remote;
}
function getRecord(){
 const data=remoteOwner===p&&remote?clone(remote):{gp:0,xp:0,visits:{},history:[],matchTotals:{},uses:{},coreUses:{},daily:{day:date(),opponents:[],count:0},incoming:null};
 if(targetKey)data.daily.opponents=data.daily.opponents.includes(targetKey)?[1]:[];
 return data;
}
function visitButton(row){
 if(!row.rivalKey||row.isSelf||row.members?.length<3)return '';
 if(!unlocked())return '<button type="button" class="gh-spar-locked" data-spar-locked>拠点訪問・模擬戦 🔒</button>';
 return '<button type="button" class="primary gh-spar-visit" data-spar-visit="'+esc(row.rivalKey)+'">拠点訪問・模擬戦</button>';
}
'''
# Exact battle snapshot preview and visuals; actual match stats are returned from the server.
pure=between('function unlocked(', 'const clone=')
portraits=r'''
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
function visitorMarkup(index,theme){
 if(!valid()||index!==target||!rivalSnapshot)return '';
 return giftaleHome.markup({visitor:true,theme,guildName:rivalSnapshot.guild,members:rivalSnapshot.chars.map((m,j)=>({index:j,name:m.name,leader:j===0,avatar:'<img class="spar-portrait" src="'+esc(visitorPortrait(index,j))+'" alt="" draggable="false">'}))});
}
'''
visual=between('function cardFace(', 'async function open(').replace('giftale-spar-dev-dialog','giftale-spar-live-dialog').replace('target=null;owner=null','target=null;targetKey=null;owner=null')
logic=r'''
async function open(key){
 if(!/^[a-f0-9]{64}$/.test(key)||!unlocked()||!['home','dungeon'].includes(screen)||dialog||opening)return;
 opening=true;const original=p;try{
  await refresh();
  const data=await api('visit',{id:crypto.randomUUID(),rival:key});
  if(p!==original)return;setRemote(data);rivalSnapshot=data.opponent;targetKey=key;portraitCache.clear();makeDialog(1);
 }catch(e){connectionError(e)}finally{opening=false}
}
async function record(){if(dialog||opening||!unlocked()||!['home','dungeon'].includes(screen))return;opening=true;try{await refresh();makeDialog(0)}catch(e){connectionError(e)}finally{opening=false}}
function valid(){return dialog?.open&&owner===p&&unlocked()&&active()}
function withPortraits(snapshot,fallback){return {...snapshot,chars:snapshot.chars.map((c,i)=>({...c,portrait:fallback.chars[i].portrait}))}}
function rivalPortraits(s){return {...s,chars:s.chars.map((c,i)=>({...c,portrait:visitorPortrait(1,i)}))}}
async function begin(index){
 if(!valid()||index!==1||!targetKey||battleToken)return null;
 const original=p,expectedRevision=await syncSave(),id=crypto.randomUUID(),party=scene();
 const info=await api('begin',{id,rival:targetKey,expectedRevision});
 if(!valid()||p!==original||!info.party||!info.opponent)return null;
 rivalSnapshot=info.opponent;portraitCache.clear();
 battleToken={id,trace:[],offset:0,chain:Promise.resolve()};ledger().pending={id,trace:[],complete:false};safeSave();
 return {id,seed:info.seed,party:withPortraits(info.party,party),opponent:rivalPortraits(info.opponent)}
}
'''
trace=between('async function syncTrace(', 'function applyReceipt(')
reward=r'''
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
  const pending=ledger().pending;
  if(pending?.complete){
   let answer=await api('receipt',{id:pending.id});
   if(!answer.receipt)answer=await syncTrace(pending.id,pending.trace);
   if(answer.receipt)await applyReceipt(answer.receipt);
  }
  for(const id of data.pending||[]){if(p!==original)throw authError();const v=await api('receipt',{id});if(v.receipt)await applyReceipt(v.receipt)}
  data=await api('status');setRemote(data);return data;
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
window.GiftaleSparring={online:true,localGP,visitButton,open,record,close,begin,settle,action,refresh,unlocked,needsVisitHelp:()=>valid()&&window.GiftaleGuildOnboarding?.needsVisitHelp(),markVisitHelp:()=>{if(valid())window.GiftaleGuildOnboarding?.markVisitHelp()},visitorMarkup,visitorPortrait,visitorIdentity,roomBackground:giftaleHome.roomBackground,cardFace,battleGround,setView,playSound,fxCell,fxOverlay,fxUnit,fxDuration,fxSound,ownParty:()=>valid()?scene():null,getRecord,getIncomingRecord:()=>remoteOwner===p?remote?.incoming:null,publicVisitCount:()=>null,getOpponent:()=>rivalSnapshot?rivalPortraits(rivalSnapshot):null};
})();
'''
(out/'sparring-live.js').write_text(header+pure+portraits+visual+logic+trace+reward)
s=(src/'ui/guild-ranking-loading-20261227-v1-home-20261228-v1.js').read_text().replace('GiftaleDevSparring','GiftaleSparring').replace("  if(window.GiftaleSparring)return window.GiftaleSparring.ranking(own());\n",'').replace("'giftale_v2_guild_ranking'","'giftale_spar_live_ranking'").replace('Number(owner?.sparringServerV1?.gp??owner?.sparringV1?.gp)','Number(window.GiftaleSparring?.localGP())').replace("'開発用記録 '+fmt(mine.points)+' pt'","'集計時 '+fmt(mine.points)+' pt'").replace('数分ごとに更新','10分を目安に更新')
# On-screen total / breakdown use the authoritative published GP instead of
# unverified locally stored points.
s=s.replace('const mine=sample?list.find(r=>r.isSelf):result?.self,total=sample?list.length:result?.total;', 'const mine=sample?list.find(r=>r.isSelf):result?.self,total=sample?list.length:result?.total;if(mine&&!sample){self.points=self.points-self.sparringPoints+(mine.sparringPoints||0);self.sparringPoints=mine.sparringPoints||0;}')
(out/'guild-ranking-live.js').write_text(s)
s=(src/'sparring/ui.js').read_text().replace('parties=window.PARTIES','parties=[]')
s=s.replace("const territory=params.get('territory')==='1',territoryMode=territory?(params.get('mode')||'attack'):null;let bridge=null;try{if(window.parent!==window)bridge=territory?window.parent.GiftaleTerritoryBattle:window.parent.GiftaleDevSparring}catch{}","const territory=false,territoryMode=null;let bridge=null;try{if(window.parent!==window)bridge=window.parent.GiftaleSparring}catch{}if(!bridge||!bridge.online){app.textContent='ゲーム内のギルドランキングから開いてください。';return;}")
s=s.replace('territory?rival:mergePortraits(rival,parties[opponent])','rival').replace('mergePortraits(info.opponent,parties[opponent])','info.opponent')
# Guild names can be duplicated, but history is based on the server ledger.
s=s.replace('data.matchTotals[p.name]','data.matchTotals[p.guild]')
(out/'sparring-ui.js').write_text(s)
html=(src/'sparring/index.html').read_text().replace('<script src="fixtures.js"></script>','').replace('ui.js?v=territory2','ui.js?v=live1').replace('engine.js?v=territory2','engine.js?v=live1')
if 'fixtures.js' in html:raise RuntimeError('fixture script still referenced')
(out/'sparring-index.html').write_text(html)
(out/'sparring-live.css').write_text((src/'ui/sparring-dev.css').read_text().replace('giftale-spar-dev-dialog','giftale-spar-live-dialog'))
