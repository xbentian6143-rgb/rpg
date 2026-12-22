 // Keep consent and per-member visibility on the server. No default can
 // replace a previous choice just because the app reloaded on another device.
 let lending=null;
 function loanContext(){
  if(!enabled()||!p.records?.['sky-tower']||giftalePlayPaused||giftaleRestorePending()||
    giftaleFlowActive||giftaleLocalFailed||!v2DeviceCurrent())return null;
  if(!lending||lending.owner!==p||lending.user!==giftaleCloudUser||lending.client!==giftaleCloudClient){
   lending={owner:p,user:giftaleCloudUser,client:giftaleCloudClient,status:null,key:null,
    pending:null,wait:false,deferred:false,saving:false,retries:0};
  }
  return lending;
 }
 function sameLoan(ctx){
  return !!ctx&&loanContext()===ctx;
 }
 function loanResult(ctx,status){
  if(!sameLoan(ctx)||!Array.isArray(status?.members)||typeof status.started!=='boolean'||
    !status.version||!Object.hasOwn(scopeNames,status.defaultVisibility)||
    status.members.some(m=>!Number.isInteger(m.slot)||!Object.hasOwn(scopeNames,m.visibility)))invalid();
  ctx.status=status;paintLoanSummary();
  return status;
 }
 async function loanStatus(){
  const ctx=loanContext();
  if(!ctx)invalid();
  return loanResult(ctx,await rpc('roster_status'));
 }
 // Exclude battle UI and travel checkpoints from change detection. Recreating
 // companion spellbooks on every turn can be expensive for a long-running save.
 function loanKey(){
  const identity=c=>[c.name,c.appearance,c.titleAuto,c.titleEquipped,c.titleUnlocked,
    c.uses,c.spellUses,c.magicAuto,c.manualDeck,c.magicTuning,c.secondAwakened,
    c.secondLevel,c.starSpell,c.palaceSpell,c.seed];
  return JSON.stringify([p.level,p.hp,p.mp,p.power,p.defense,p.avatarName,p.avatarAppearance,
   p.learningDeck,p.learning?.tuning,identity(p),roster().map(identity),
   ['deep-sea-temple','twin-fort','union-sanctuary','world-tree'].map(id=>!!p.records[id])]);
 }
 function loanPayload(scopes){
  const map=new Map(scopes.map(m=>[m.slot,m.visibility]));
  return loanActors().filter(a=>(map.get(a.slot)??map.get(-1)??'off')!=='off')
   .map(({slot,deck,build,titleId})=>({slot,deck,titleId,...(slot?{build}:{})}));
 }
 async function loanSave(scopes,version){
  const ctx=loanContext();
  if(!ctx||ctx.saving)invalid();
  ctx.saving=true;
  try{
   await sync();
   if(!sameLoan(ctx)||!giftaleCloudLastOK)invalid();
   const key=loanKey(),revision=giftaleCloudRevision;
   const data=await rpc('roster_save',{revision,version,scopes,actors:loanPayload(scopes)});
   const status=loanResult(ctx,data);
   if(!status.started)invalid();
   ctx.key=key;ctx.deferred=false;ctx.retries=0;
   return status;
  }finally{ctx.saving=false}
 }
 function quietLoanScreen(){
  return (['home','dungeon'].includes(screen)||screen==='friendParty'&&friendParty?.coop&&!friendParty.busy&&friendParty.detail==null)&&!guideOpen&&!guideQueue.length&&
    !p.returnMap?.result&&!document.querySelector('dialog[open]')&&document.visibilityState!=='hidden';
 }
 async function refreshLoans(){
  const ctx=loanContext();
  if(!ctx||!giftaleCloudLastOK||ctx.saving)return;
  if(ctx.pending){ctx.wait=true;return ctx.pending}
  if(!ctx.status?.started&&(ctx.deferred||!quietLoanScreen()))return;
  const task=async()=>{
   const status=ctx.status||await loanStatus();
   if(!sameLoan(ctx)||ctx.saving||!giftaleCloudLastOK)return;
   if(!status.started){
    if(!quietLoanScreen())return;
    ctx.deferred=true;
    const saved=await loanWelcome(status);
    if(saved&&sameLoan(ctx)&&screen==='friendParty')coopRefreshCandidates(true);
    return;
   }
   const key=loanKey();
   if(ctx.key===key)return;
   const scopes=[...status.members,{slot:-1,visibility:status.defaultVisibility}];
   if(scopes.every(m=>m.visibility==='off')){ctx.key=key;return}
   const actors=loanPayload(scopes);
   const result=await rpc('roster_sync',{revision:giftaleCloudRevision,actors});
   if(ctx.saving||ctx.status!==status)return;
   loanResult(ctx,result);
   ctx.key=key;ctx.retries=0;
  };
  ctx.pending=task().catch(()=>{
   // A failed projection never blocks a cloud save, a battle or offline play.
   // Re-check server preferences before retrying after reconnect.
   if(lending!==ctx||ctx.saving)return;
   ctx.status=null;ctx.key=null;
   if(ctx.retries++<3)setTimeout(()=>{if(lending===ctx)scheduleLoans()},5000*ctx.retries);
  }).finally(()=>{
   ctx.pending=null;paintLoanSummary();
   if(ctx.wait&&lending===ctx){ctx.wait=false;scheduleLoans()}
  });
  return ctx.pending;
 }
 function scheduleLoans(){
  // Run outside the save critical path, including after the 2-2 popup closes.
  void Promise.resolve().then(refreshLoans).catch(()=>{});
 }

 function loanSummary(){
  const ctx=loanContext();
  if(!ctx)return '通信とセーブの同期を確認してください。';
  const s=ctx.status;
  if(!s)return ctx.retries?'貸出状況を確認できません。設定から再確認できます。':'貸出状況を確認しています…';
  if(!s.started)return '自動貸出はまだ始まっていません。';
  const count=s.members.filter(m=>m.published).length;
  if(count)return '貸出中：'+count+'人';
  return s.members.every(m=>m.visibility==='off')?'全員非公開':'貸出中の冒険者はいません。';
 }
 function paintLoanSummary(){
  const label=document.getElementById('coop-loan-summary');
  if(label&&screen==='friendParty')label.textContent=loanSummary();
 }
