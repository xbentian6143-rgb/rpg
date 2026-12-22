// On a resumed formation the cloud session can finish after the first render.
// Recheck an empty list on tab return, without resetting a player's choices.
function coopRefreshCandidates(automatic=false){
 const d=coopDraft();
 if(!d||d.loading||d.detail!=null||!coopOnline.enabled()||document.querySelector('dialog[open]'))return;
 if(d.selected.some(i=>coopRemote(d.options[i])))return;
 if(automatic&&(d.options.some(o=>coopRemote(o)&&!o.disabled)||d.guide))return;
 const keys=d.selected.map(i=>coopKey(d.options[i]));
 coopOpen(d.id,keys,d.guild);
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'&&screen==='friendParty'&&giftaleCloudReady)coopRefreshCandidates(true);
});
