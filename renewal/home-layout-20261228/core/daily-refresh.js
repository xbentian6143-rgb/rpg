// Safe day-boundary refresh. The date of this loaded document is kept only in
// memory: a freshly opened/reloaded page is already current for the day.
// No new RPCs, no storage clearing, no changes to save/auth/checkout schemas.
(function(){
 'use strict';
 const day=(now=Date.now())=>new Date(now+9*3600000).toISOString().slice(0,10);
 const loadedDay=day();
 let scheduled=false,moving=false,refreshing=false,announced=false;
 const message='日付が変わったので一度ホームに戻ります';
 function safe(){
  if(typeof giftaleResumeReady==='undefined'||!giftaleResumeReady||typeof p==='undefined'||giftaleReading||!['home','dungeon'].includes(screen)||p.giftaleIntro!=='done'||(!p.tutorialCompleteV2&&!p.records?.['pack-forest'])||renewalWorkshopRequired(p)||giftaleWorkshopNeedsNav(p))return false;
  if(document.visibilityState!=='visible'||navigator.onLine===false||!giftaleCloudReady||!giftaleCloudUser||giftaleCloudBusy||giftaleCloudConnecting||giftaleCloudConflict||!giftaleCloudLastOK||!giftaleLocalSaved||giftaleLocalFailed||giftaleResetting||giftalePlayPaused||giftaleRestorePending()||!v2DeviceCurrent())return false;
  if(giftaleFlowActive||giftaleAuthActionBusy||storeBusy||friendBusy||guideOpen||guideQueue.length||document.querySelector('dialog[open]')||giftaleStoryLocked()||p.returnMap?.pending||p.returnMap?.result||p.returnMap?.memory||p.returnMap?.awakeStep||giftaleStarting)return false;
  if(typeof storeMembershipReturnLoading!=='undefined'&&(storeMembershipReturnLoading||storeMembershipReturnPending))return false;
  const url=new URL(location.href);
  // OAuth / Checkout return routes belong to their own existing state machines.
  if(['code','error','giftale_v2_checkout','giftale_membership','giftale_v2_membership'].some(k=>url.searchParams.has(k))||/(?:access_token|refresh_token|error)=/.test(url.hash))return false;
  return true;
 }
 function notify(text){
  const old=document.getElementById('giftale-daily-refresh-status');old?.remove();
  const el=document.createElement('div');
  el.id='giftale-daily-refresh-status';el.setAttribute('role','status');
  el.textContent=text;el.style.cssText='position:fixed;z-index:20000;left:50%;top:12px;transform:translateX(-50%);max-width:calc(100% - 24px);padding:12px 16px;border:1px solid #d9bb79;border-radius:9px;background:#122337;color:#fff2cf;box-shadow:0 4px 18px #0008;font-size:14px;line-height:1.4;text-align:center;pointer-events:none';
  document.body.append(el);setTimeout(()=>el.remove(),1800);return el;
 }
 function check(){
  if(refreshing||moving||day()<=loadedDay||!safe())return;
  if(screen==='dungeon'){
   // Let the normal navigation/save path record Home. Do not force another save
   // or bypass its throttling; retry only after the usual sync completes.
   moving=true;announced=true;notify(message);
   Promise.resolve(go('home')).catch(()=>{}).finally(()=>{moving=false});
   return;
  }
  if(accountSave.resume?.screen!=='home')return;
  const owner=giftaleCloudUser,sessionAccount=accountSave;
  refreshing=true;const toast=announced?null:notify(message);
  // Short announcement, not a confirmation dialog. Recheck every safeguard
  // before navigation: a payment, combat, guide, sync or account switch wins.
  setTimeout(()=>{
   if(!safe()||screen!=='home'||accountSave!==sessionAccount||giftaleCloudUser!==owner||accountSave.resume?.screen!=='home'){
    refreshing=false;toast?.remove();return;
   }
   try{
    const target=new URL(location.href);
    target.searchParams.set('giftale_daily',day());
    location.replace(target.href);
   }catch{refreshing=false;toast?.remove()}
  },650);
 }
 function schedule(){
  if(scheduled)return;scheduled=true;setTimeout(()=>{scheduled=false;check()},100);
 }
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule()});
 window.addEventListener('pageshow',schedule);window.addEventListener('online',schedule);
 // A continuously open tab also picks up the date change. Local clock only.
 setInterval(()=>{if(document.visibilityState==='visible')schedule()},5000);
 schedule();
})();
