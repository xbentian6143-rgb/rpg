// Consent-gated, bounded account funnel. Analytics is best-effort and never claims a play session.
function giftaleFunnelSource(search,referrer){
 const raw=(new URLSearchParams(search).get('utm_source')||'').toLowerCase();
 let host='';try{host=new URL(referrer).hostname.toLowerCase()}catch{}
 if(/^(x|twitter)$/.test(raw)||/^(?:www\.|mobile\.)?(?:x|twitter)\.com$/.test(host)||host==='t.co')return 'x';
 if(raw==='google'||/(^|\.)google\.(com|co\.jp|com\.au|co\.uk)$/.test(host))return 'google';
 if(/^(bing|yahoo|duckduckgo)$/.test(raw)||/(^|\.)(bing\.com|yahoo\.co\.jp|yahoo\.com|duckduckgo\.com)$/.test(host))return 'other_search';
 if(/^(instagram|facebook|reddit|tiktok|youtube|discord)$/.test(raw)||/(^|\.)(instagram\.com|facebook\.com|reddit\.com|tiktok\.com|youtube\.com|discord\.com)$/.test(host))return 'social';
 return raw?'campaign':host&&host!==location.hostname?'other':'direct';
}
function giftaleFunnelPoint(current,step,done,battle,ids){
 let stage=current==='intro'?'intro:'+step:current;
 let rank=done?5:current==='battle'?4:current==='intro'?({title:0,concept:1,gender:2,drawing:2,reveal:3}[step]??0):0;
 if(current==='battle'&&battle&&!battle.tutorial&&ids[battle.id])stage='battle:'+ids[battle.id]+':'+(Number(battle.floor)+1);
 return {last_stage:/^[a-zA-Z0-9:_-]{1,100}$/.test(stage)?stage:'unknown',stage_rank:rank};
}
let giftaleFunnelAuthPending=null,giftaleFunnelPending=null,giftaleFunnelBusy=false,giftaleFunnelLast='',giftaleFunnelObservedAt=0,giftaleFunnelRetryAt=0;
const giftaleFunnelSourceAtEntry=giftaleFunnelSource(location.search,document.referrer);
function giftaleFunnelObserve(force=false){
 if(navigator.onLine===false||!giftaleBetaTrackingAllowed()||(localStorage.getItem('giftale-oauth-pending-v2')||sessionStorage.getItem('giftale-oauth-restore'))||!window.supabase||giftaleResetting||giftaleCloudConflict)return;
 const point=giftaleFunnelPoint(screen,introStep,p.giftaleIntro==='done',b,dungeonIds);
 if(point.last_stage==='intro:title'&&!p.serverDrawVersion&&!giftaleCloudReady)return;
 const key=point.last_stage+':'+point.stage_rank;
 if(!force&&key===giftaleFunnelLast&&!giftaleFunnelPending)return;
 if(force&&Date.now()-giftaleFunnelObservedAt<60000&&!giftaleFunnelPending)return;
 giftaleFunnelPending={point,key,early:screen==='intro'&&['concept','gender'].includes(introStep)&&!accountSave.startPending&&!p.serverDrawVersion};
 if(!giftaleFunnelBusy&&(force||Date.now()>=giftaleFunnelRetryAt))void giftaleFunnelFlush();
}
async function giftaleFunnelFlush(){
 if(navigator.onLine===false||giftaleFunnelBusy||!giftaleFunnelPending||!giftaleBetaTrackingAllowed())return;
 giftaleFunnelBusy=true;let pending=giftaleFunnelPending;giftaleFunnelPending=null;let ok=false;
 try{
  const client=giftaleAuthClient();
  // Share the pre-play signup with cloud initialization to prevent two anonymous accounts.
  let result;
  if(pending.early){
   giftaleFunnelAuthPending=(async()=>{let x=await client.auth.getSession();if(x.error)throw x.error;if(!x.data.session)x=await client.auth.signInAnonymously();if(x.error)throw x.error;return x})();
   try{result=await giftaleFunnelAuthPending}finally{giftaleFunnelAuthPending=null}
  }else result=await client.auth.getSession();
  if(result.error||!result.data.session||(localStorage.getItem('giftale-oauth-pending-v2')||sessionStorage.getItem('giftale-oauth-restore')))return;
  const version=new URL(document.getElementById('giftale-game-script').src).searchParams.get('v')||'0';
  const q=await client.from('giftale_funnel').upsert({user_id:result.data.session.user.id,source:giftaleFunnelSourceAtEntry,...pending.point,version},{onConflict:'user_id'});
  if(q.error)throw q.error;
  giftaleFunnelLast=pending.key;giftaleFunnelObservedAt=Date.now();giftaleFunnelRetryAt=0;ok=true;
 }catch(e){console.warn('Funnel telemetry unavailable')}
 finally{giftaleFunnelBusy=false;if(!ok){giftaleFunnelRetryAt=Date.now()+30000;giftaleFunnelPending??=pending}else if(giftaleFunnelPending&&giftaleFunnelPending.key!==giftaleFunnelLast){void giftaleFunnelFlush()}else giftaleFunnelPending=null}
}
window.addEventListener('online',()=>giftaleFunnelObserve(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')giftaleFunnelObserve(true)});
