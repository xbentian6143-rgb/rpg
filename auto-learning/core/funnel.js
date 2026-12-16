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
 let rank=done?5:current==='battle'?4:current==='intro'?({title:0,concept:1,gender:2,genderConfirm:2,drawing:2,reveal:3}[step]??0):0;
 if(current==='battle'&&battle&&!battle.tutorial&&ids[battle.id])stage='battle:'+ids[battle.id]+':'+(Number(battle.floor)+1);
 return {last_stage:/^[a-zA-Z0-9:_-]{1,100}$/.test(stage)?stage:'unknown',stage_rank:rank};
}
// Only a validated external HTTP(S) domain; never a path, query, IP, port or fragment.
function giftaleFunnelReferrerHost(referrer){
 try{
  const u=new URL(referrer),host=u.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
  if(!['http:','https:'].includes(u.protocol)||host.length>253||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host))return null;
  if(host===location.hostname.replace(/^www\./,'')||host==='giftale.games'||host.endsWith('.giftale.games')||host==='rpg-7gh.pages.dev'||host.endsWith('.rpg-7gh.pages.dev')||host==='xbentian6143-rgb.github.io')return null;
  return host;
 }catch{return null}
}
const giftaleFunnelStages=['title','concept','character_start','gender_confirm','draw','reveal','tutorial_start','tutorial_move','tutorial_skip_move','tutorial_spell','tutorial_aim','tutorial_cast','tutorial_complete','home','exploration','dungeon_attempt','dungeon_clear'];
let giftaleFunnelAuthPending=null,giftaleFunnelPending=null,giftaleFunnelBusy=false,giftaleFunnelLast='',giftaleFunnelObservedAt=0,giftaleFunnelRetryAt=0;
const giftaleFunnelSourceAtEntry=giftaleFunnelSource(location.search,document.referrer);
const giftaleFunnelHostAtEntry=giftaleFunnelReferrerHost(document.referrer);
function giftaleFunnelMark(stage){
 if(!giftaleFunnelStages.includes(stage)||!giftaleBetaTrackingAllowed()||giftaleResetting||giftaleCloudConflict||giftaleRestorePending())return;
 window.giftaleGAMark?.(stage);
 const a=accountSave.analyticsV1??={milestones:{},runs:{},tutorial:{},screens:{}};
 (a.onboarding??={})[stage]??=new Date().toISOString();
}
function giftaleFunnelObserve(force=false){
 if(!giftaleBetaTrackingAllowed()||giftaleRestorePending()||giftaleResetting||giftaleCloudConflict)return;
 const point=giftaleFunnelPoint(screen,introStep,p.giftaleIntro==='done',b,dungeonIds);
 const step=screen==='intro'?({title:'title',concept:'concept',gender:'character_start',genderConfirm:'gender_confirm',reveal:'reveal'}[introStep]):screen==='battle'&&b?.tutorial?'tutorial_start':screen==='home'?'home':screen==='dungeon'?'exploration':null;
 if(step)giftaleFunnelMark(step);
 if(navigator.onLine===false||!window.supabase)return;
 // Do not create anonymous auth users just for visiting the title. The title is
 // carried forward to the consented concept signup or an existing session.
 if(point.last_stage==='intro:title'&&!p.serverDrawVersion&&!giftaleCloudReady)return;
 const stages=giftaleFunnelStages.filter(k=>!!accountSave.analyticsV1?.onboarding?.[k]);
 const key=point.last_stage+':'+point.stage_rank+':'+stages.join(',');
 if(!force&&key===giftaleFunnelLast&&!giftaleFunnelPending)return;
 if(force&&Date.now()-giftaleFunnelObservedAt<60000&&!giftaleFunnelPending&&key===giftaleFunnelLast)return;
 giftaleFunnelPending={point,key,stages,account:accountSave,early:screen==='intro'&&['concept','gender','genderConfirm'].includes(introStep)&&!accountSave.startPending&&!p.serverDrawVersion};
 if(!giftaleFunnelBusy&&(force||Date.now()>=giftaleFunnelRetryAt))void giftaleFunnelFlush();
}
async function giftaleFunnelFlush(){
 if(navigator.onLine===false||giftaleFunnelBusy||!giftaleFunnelPending||!giftaleBetaTrackingAllowed()||giftaleRestorePending()||giftaleResetting||giftaleCloudConflict)return;
 giftaleFunnelBusy=true;let pending=giftaleFunnelPending;giftaleFunnelPending=null;let ok=false;
 try{
  const client=giftaleAuthClient();
  // Share the pre-play signup with cloud initialization to prevent two anonymous accounts.
  let result;
  if(pending.early){
   giftaleFunnelAuthPending=(async()=>{let x=await client.auth.getSession();if(x.error)throw x.error;if(!x.data.session)x=await client.auth.signInAnonymously();if(x.error)throw x.error;return x})();
   try{result=await giftaleFunnelAuthPending}finally{giftaleFunnelAuthPending=null}
  }else result=await client.auth.getSession();
  const user=result.data?.session?.user?.id;
  if(result.error||!user||pending.account!==accountSave||giftaleCloudUser&&giftaleCloudUser!==user||giftaleRestorePending()||giftaleResetting||giftaleCloudConflict||!giftaleBetaTrackingAllowed())return;
  const version=new URL(document.getElementById('giftale-game-script').src).searchParams.get('v')||'0';
  const q=await client.from('giftale_funnel').upsert({user_id:user,source:giftaleFunnelSourceAtEntry,referrer_host:giftaleFunnelHostAtEntry,stages_seen:pending.stages,...pending.point,version},{onConflict:'user_id'});
  if(q.error)throw q.error;
  giftaleFunnelLast=pending.key;giftaleFunnelObservedAt=Date.now();giftaleFunnelRetryAt=0;ok=true;
 }catch(e){console.warn('Funnel telemetry unavailable')}
 finally{giftaleFunnelBusy=false;if(!ok){giftaleFunnelRetryAt=Date.now()+30000;giftaleFunnelPending??=pending}else if(giftaleFunnelPending&&giftaleFunnelPending.key!==giftaleFunnelLast){void giftaleFunnelFlush()}else giftaleFunnelPending=null}
}
window.addEventListener('online',()=>giftaleFunnelObserve(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')giftaleFunnelObserve(true)});
