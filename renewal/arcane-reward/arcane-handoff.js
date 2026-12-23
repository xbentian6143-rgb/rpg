// Capture before analytics, OAuth and the game router. Never log/share proof.
(()=>{
 const key='giftale-v2-arcane-pending-v1',format=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
 const valid=x=>typeof x==='string'&&x.length<=2048&&format.test(x);
 let memory=null;
 function pending(){try{const x=localStorage.getItem(key);if(valid(x))return x}catch{}return memory}
 function clear(expected){if(pending()!==expected)return;memory=null;try{localStorage.removeItem(key)}catch{}}
 window.giftaleArcanePending=pending;window.giftaleArcaneClear=clear;
 if(location.hash.startsWith('#arcane_reward=')){
  try{
   const raw=location.hash.slice('#arcane_reward='.length);
   const proof=raw.length<=2400?decodeURIComponent(raw):null;
   if(valid(proof)){memory=proof;try{localStorage.setItem(key,proof)}catch{}}
  }catch{}
  history.replaceState(history.state,'',location.pathname+location.search);
 }
})();
