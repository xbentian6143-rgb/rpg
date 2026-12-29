// Isolated acquisition telemetry: no signup, save, session claim or OAuth changes.
(function(){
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


 const source=giftaleFunnelSource(location.search,document.referrer);
 let busy=false,last='',lastAt=0,retryAt=0;
 async function observe(){
  if(typeof giftaleFunnelObserve==='function')return;
  if(!['giftale.games','rpg-7gh.pages.dev'].includes(location.hostname)||document.visibilityState==='hidden'||navigator.onLine===false||busy||Date.now()<retryAt)return;
  if(typeof giftaleBetaAccepted!=='function'||!giftaleBetaAccepted()||typeof giftaleCloudReady==='undefined'||!giftaleCloudReady||giftaleCloudConflict||giftaleResetting||!giftaleCloudClient||!giftaleCloudUser)return;
  if(sessionStorage.getItem('giftale-oauth-restore'))return;
  busy=true;
  try{
   const user=giftaleCloudUser;
   const point=giftaleFunnelPoint(screen,introStep,p.giftaleIntro==='done',b,dungeonIds);
   const key=user+':'+point.last_stage+':'+point.stage_rank;
   if(key===last&&Date.now()-lastAt<60000)return;
   const q=await giftaleCloudClient.auth.getSession();
   if(q.error||q.data?.session?.user?.id!==user||giftaleCloudUser!==user||!giftaleCloudReady||giftaleCloudConflict||giftaleResetting||sessionStorage.getItem('giftale-oauth-restore')||!giftaleBetaAccepted())return;
   const version=new URL(document.getElementById('giftale-game-script').src).searchParams.get('v')||'175';
   const result=await giftaleCloudClient.from('giftale_funnel').upsert({user_id:user,source,...point,version},{onConflict:'user_id'});
   if(result.error)throw result.error;
   last=key;lastAt=Date.now();
  }catch(e){retryAt=Date.now()+30000;console.warn('Funnel telemetry unavailable')}
  finally{busy=false}
 }
 const safeObserve=()=>{void observe().catch(()=>{})};
 window.addEventListener('load',safeObserve,{once:true});
 window.addEventListener('online',safeObserve);
 document.addEventListener('visibilitychange',safeObserve);
 setInterval(safeObserve,4000);
})();
