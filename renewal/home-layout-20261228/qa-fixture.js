// Offline synthetic fixture, only on the QA branch.
window.addEventListener('load',()=>{
 try{
  p.giftaleIntro='done';p.tutorialCompleteV2=true;p.avatarName='検証用';p.level=35;p.xp=300;p.records={...p.records,'grass-cave':true,'pack-forest':true};p.guideSeen={home:true,dex:true,dungeon:true,book:true};guideOpen=false;guideQueue.length=0;
  screen='home';render();
  const el=document.createElement('div');el.id='qa-status';el.textContent='オフラインQA・本番データ接続なし';el.style.cssText='position:fixed;bottom:4px;left:4px;z-index:10000;background:#14314f;color:white;font-size:10px;pointer-events:none';document.body.append(el);
 }catch(e){const el=document.createElement('pre');el.id='qa-error';el.textContent='QA fixture failed: '+e.message;document.body.append(el);console.error(e)}
},{once:true});