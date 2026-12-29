// This script is injected only into development builds. A rehearsal never
// deletes, signs out, or overwrites another save or its authentication session.
const v2DevOrigin=typeof location!=='undefined'&&['https://giftale-v2-check.poeticanvil18.chatgpt.site','https://dev.play.giftale.games'].includes(location.origin);
const v2DevSlotPointer='giftale-v2-dev-active-slot';
const v2DevSlotValid=x=>x==='original'||/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x||'');
const v2DevSlot=(()=>{
 if(!v2DevOrigin)return 'original';
 try{
  // Static hosting can remove the .html suffix before opening a new tab.
  if(['/recovery','/recovery/','/recovery.html'].includes(location.pathname)){
   const requested=new URLSearchParams(location.search).get('slot');
   if(v2DevSlotValid(requested))return requested;
  }
  const slot=sessionStorage.getItem(v2DevSlotPointer)||localStorage.getItem(v2DevSlotPointer)||'original';
  const safe=v2DevSlotValid(slot)?slot:'original';
  sessionStorage.setItem(v2DevSlotPointer,safe);
  return safe;
 }catch{return 'original'}
})();
function v2DevKey(key){return v2DevSlot==='original'?key:'giftale-v2-dev-slot-'+v2DevSlot+':'+key}
function v2DevRecoveryHref(){return './recovery.html?slot='+v2DevSlot}
function v2DevSelectSlot(slot){
 if(!v2DevOrigin||!v2DevSlotValid(slot))return false;
 let previous;
 try{
  previous=sessionStorage.getItem(v2DevSlotPointer);
  sessionStorage.setItem(v2DevSlotPointer,slot);
  try{localStorage.setItem(v2DevSlotPointer,slot)}catch(e){
   if(previous===null)sessionStorage.removeItem(v2DevSlotPointer);
   else sessionStorage.setItem(v2DevSlotPointer,previous);
   throw e;
  }
  return true;
 }catch{return false}
}
