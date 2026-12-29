// One-time continuation of the mandatory first magic upgrade, owned by the
// current character. A missing marker means an existing player, not pending.
const giftaleHomeTutorial=(()=>{
 const pending=ch=>!!ch?.tutorialCompleteV2&&!!ch.records?.['grass-cave']&&!ch.records?.['pack-forest']&&(ch.homeTutorialV1===1||ch.homeTutorialV1===2);
 const eligible=()=>screen==='home'&&pending(p)&&!giftaleReading&&!giftaleResetting&&!giftaleRestorePending()&&!giftaleCloudConflict;
 let active=null,frame=0;
 function begin(ch){if(ch&&!ch.records?.['pack-forest']&&ch.homeTutorialV1==null)ch.homeTutorialV1=1}
 function schedule(){
  if(active){active.position();return}
  if(frame||!eligible())return;
  frame=requestAnimationFrame(()=>{
   frame=0;if(!eligible()||guideOpen||guideQueue.length||document.querySelector('dialog[open]'))return;
   queueGuide('ホームの案内',{homeTutorial:true,owner:p});
  });
 }
 function open(d,body){
  const owner=body?.owner;
  if(!eligible()||owner!==p){showNextGuide();return}
  let ring=null,closed=false;
  const next=()=>{
   if(closed||!eligible()||p!==owner)return d.close();
   if(owner.homeTutorialV1===1){owner.homeTutorialV1=2;save();paint();return}
   if(owner.homeTutorialV1!==2)return d.close();
   owner.homeTutorialV1=3;save();giftaleWorkshopDetailMark('continued');
   giftaleEngagement.workshopMove();d.close();
   const toast=document.createElement('div');toast.className='giftale-home-tutorial-finish';toast.setAttribute('role','status');toast.textContent='これでチュートリアルは終了です！';document.body.append(toast);
   setTimeout(()=>toast.remove(),2300);
  };
  function position(){
   if(closed||owner.homeTutorialV1!==2)return;
   const target=document.querySelector('#nav [data-home-tutorial-explore]:not(:disabled)');
   if(!target){
    ring?.remove();ring=null;d.classList.remove('home-tutorial-anchored');d.style.removeProperty('left');d.style.removeProperty('top');return;
   }
   if(!ring){ring=document.createElement('div');ring.className='giftale-home-tutorial-ring';ring.setAttribute('aria-hidden','true');document.body.append(ring)}
   const r=target.getBoundingClientRect();
   if(!r.width||!r.height)return;
   Object.assign(ring.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
   d.classList.add('home-tutorial-anchored');
   const w=document.documentElement.clientWidth,h=window.visualViewport?.height||document.documentElement.clientHeight;
   const width=d.offsetWidth,height=d.offsetHeight;
   const left=Math.max(8,Math.min(w-width-8,r.left+r.width/2-width/2));
   const above=r.top-height-18,below=r.top+r.height+18;
   const top=above>=8?above:Math.max(8,Math.min(h-height-8,below));
   Object.assign(d.style,{left:left+'px',top:top+'px'});
  }
  function paint(){
   const stage=owner.homeTutorialV1;
   d.innerHTML=stage===1
    ?'<h2 id="home-tutorial-title">ここがホームです</h2><p>様々なボタンがありますが、ストーリーを進めていく中でだんだん説明があります。</p><button class="primary" type="button" data-home-next>次へ</button>'
    :'<h2 id="home-tutorial-title">次の冒険へ</h2><p>何をするか迷ったら、ストーリーを進めましょう。</p><button class="primary" type="button" data-home-next>次へ</button>';
   const btn=d.querySelector('[data-home-next]');btn.onclick=next;position();btn.focus({preventScroll:true});
  }
  d.className='guide-dialog giftale-home-tutorial';
  d.setAttribute('aria-labelledby','home-tutorial-title');
  d.addEventListener('cancel',e=>e.preventDefault());
  d.addEventListener('close',()=>{
   closed=true;ring?.remove();window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);window.visualViewport?.removeEventListener('resize',position);
   active=null;d.remove();guideOpen=false;showNextGuide();
  },{once:true});
  document.body.append(d);guideOpen=true;active={position};d.showModal();paint();
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);window.visualViewport?.addEventListener('resize',position);
 }
 document.addEventListener('close',schedule,true);
 return {begin,schedule,open,pending};
})();
