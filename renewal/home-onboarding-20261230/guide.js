// The first spell upgrade opens a one-time, resumable tour. Marker 4 waits
// for a real Home-tab activation; 1 and 2 are the Home tour; 3 is complete.
const giftaleHomeTutorial=(()=>{
 const pending=ch=>!!ch?.tutorialCompleteV2&&!!ch.records?.['grass-cave']&&!ch.records?.['pack-forest']&&[4,1,2].includes(ch.homeTutorialV1);
 const eligible=()=>pending(p)&&!giftaleReading&&!giftaleResetting&&!giftaleRestorePending()&&!giftaleCloudConflict&&(p.homeTutorialV1===4?screen==='book':screen==='home');
 let active=null,frame=0;
 function begin(ch){if(ch&&!ch.records?.['pack-forest']&&ch.homeTutorialV1==null)ch.homeTutorialV1=4}
 function beforeRender(){if(!pending(p)||giftaleReading||giftaleRestorePending()||giftaleResetting)return;if(p.homeTutorialV1===4&&screen==='home')screen='book';else if([1,2].includes(p.homeTutorialV1)&&['book','lab','dex','dungeon'].includes(screen))screen='home'}
 function arriveHome(s){if(s==='home'&&pending(p)&&p.homeTutorialV1===4){p.homeTutorialV1=1;return true}return false}
 function schedule(){
  if(active){if(eligible()&&active.owner===p)active.update();else active.close();return}
  if(frame||!eligible())return;
  frame=requestAnimationFrame(()=>{
   frame=0;if(!eligible()||guideOpen||guideQueue.length||document.querySelector('dialog[open]'))return;
   queueGuide('ホームの案内',{homeTutorial:true,owner:p});
  });
 }
 const clamp=(x,a,b)=>Math.max(a,Math.min(Math.max(a,b),x));
 function open(d,body){
  const owner=body?.owner;if(!eligible()||owner!==p){showNextGuide();return}
  // Non-modal overlay: the actual Home tab remains clickable and the Home
  // overview is fully lit. Only the permitted real control receives input.
  const root=document.createElement('aside');root.className='giftale-home-tour';
  root.innerHTML='<div class="home-tour-mask" aria-hidden="true"></div><div class="home-tour-outline" aria-hidden="true"></div><div class="home-tour-arrow" aria-hidden="true"></div><section class="home-tour-bubble" aria-live="polite"></section>';
  const mask=root.querySelector('.home-tour-mask'),outline=root.querySelector('.home-tour-outline'),arrow=root.querySelector('.home-tour-arrow'),bubble=root.querySelector('.home-tour-bubble');
  let stage=0,closed=false,allowed=null,inerted=[];
  function unlock(){for(const el of inerted)el.inert=false;inerted=[]}
  function lock(){
   unlock();allowed=stage===4?document.querySelector('#nav [data-home-tutorial-home]:not(:disabled)'):bubble.querySelector('[data-home-next]');
   const controls=document.querySelectorAll('#app,#stats,.header-tools,#giftale-help-button,#giftale-audio-button,#nav button');
   for(const el of controls)if(el!==allowed&&!el.contains?.(allowed)&&!el.inert){el.inert=true;inerted.push(el)}
  }
  function guard(e){if(!closed&&active?.owner===p&&allowed&&(e.target===allowed||allowed.contains?.(e.target)))return;if(!closed){e.preventDefault();e.stopImmediatePropagation()}}
  const rect=el=>el?.getBoundingClientRect();
  const box=(el,r)=>Object.assign(el.style,{left:r.left+'px',top:r.top+'px',width:Math.max(0,r.right-r.left)+'px',height:Math.max(0,r.bottom-r.top)+'px'});
  function position(){
   if(closed||!eligible()||owner!==p)return;
   const vv=window.visualViewport,w=document.documentElement.clientWidth,h=vv?.height||document.documentElement.clientHeight,vt=vv?.offsetTop||0,vb=vt+h;
   const home=document.querySelector('.gh-home'),nav=document.querySelector('#nav'),target=stage===4?allowed:document.querySelector('.gh-adventure'),tr=rect(target);
   if(stage!==1&&(!tr||tr.width<=0||tr.height<=0))return;
   root.dataset.stage=String(stage);
   if(stage===1){
    const hr=rect(home),sr=rect(document.querySelector('.gh-stage')),lr=rect(document.querySelector('.gh-side.left')),rr=rect(document.querySelector('.gh-side.right')),pr=rect(document.querySelector('.gh-party-scene'));
    if(!hr||!sr)return;
    box(outline,{left:Math.max(1,hr.left+2),right:Math.min(w-1,hr.right-2),top:Math.max(vt+1,hr.top+2),bottom:Math.min(vb-1,hr.bottom-2)});
    // Keep both icon rails, the XP row, the party and story action readable.
    const l=Math.max(sr.left+6,(lr?.right||sr.left)+6),r=Math.min(sr.right-6,(rr?.left||sr.right)-6);
    const bw=Math.min(284,Math.max(132,r-l));
    bubble.style.width=bw+'px';bubble.style.maxHeight='none';
    const limit=Math.max(sr.top+4,Math.min(pr?.top||sr.bottom,sr.bottom)-7);
    const avail=Math.max(90,limit-Math.max(vt+8,sr.top+6));
    bubble.style.maxHeight=avail+'px';
    const bh=bubble.offsetHeight;
    bubble.style.left=clamp((l+r-bw)/2,6,w-bw-6)+'px';
    bubble.style.top=clamp(sr.top+Math.max(6,(avail-bh)*.32),vt+6,Math.max(vt+6,limit-bh))+'px';
    return;
   }
   let focus={left:tr.left,top:tr.top,right:tr.right,bottom:tr.bottom};
   if(stage===2){
    // On mobile the story panel and bottom navigation form one lower region.
    // On desktop the navigation is at the top, so only the lower story panel is lit.
    const nr=rect(nav);
    if(nr&&nr.top>=tr.top&&nr.top-tr.bottom<36){focus={left:Math.min(tr.left,nr.left),top:tr.top,right:Math.max(tr.right,nr.right),bottom:Math.max(tr.bottom,nr.bottom)}}
   }
   focus={left:clamp(focus.left-2,1,w-1),right:clamp(focus.right+2,1,w-1),top:clamp(focus.top-2,vt+1,vb-1),bottom:clamp(focus.bottom+2,vt+1,vb-1)};
   box(mask,focus);
   const aim=stage===2?rect(document.querySelector('.gh-explore .home-primary'))||tr:tr;
   box(outline,stage===2?{left:aim.left,top:aim.top,right:aim.right,bottom:aim.bottom}:focus);
   const bw=Math.min(w-24,320);bubble.style.width=bw+'px';bubble.style.maxHeight='none';
   const bh=bubble.offsetHeight,tc=(aim.left+aim.right)/2;
   const above=focus.top-bh-36>=vt+8||focus.top-vt>vb-focus.bottom;
   const by=above?clamp(focus.top-bh-35,vt+8,vb-bh-8):clamp(focus.bottom+35,vt+8,vb-bh-8);
   const bx=clamp(tc-bw/2,12,w-bw-12);
   Object.assign(bubble.style,{left:bx+'px',top:by+'px'});
   // Arrow extends out of the bubble towards the lit region, not across the text.
   const x=clamp(tc,bx+20,bx+bw-20),start=above?by+bh:by,end=above?focus.top-5:focus.bottom+5;
   Object.assign(arrow.style,{left:x+'px',top:Math.min(start,end)+'px',height:Math.max(10,Math.abs(end-start))+'px'});
   arrow.classList.toggle('down',above);
  }
  function finish(){
   owner.homeTutorialV1=3;save();giftaleWorkshopDetailMark('continued');giftaleEngagement.workshopMove();close();
   const toast=document.createElement('div');toast.className='giftale-home-tutorial-finish';toast.setAttribute('role','status');toast.textContent='これでチュートリアルは終了です！';document.body.append(toast);setTimeout(()=>toast.remove(),2300);
  }
  function next(){if(!eligible()||owner!==p)return close();if(stage===1){owner.homeTutorialV1=2;save();update()}else if(stage===2)finish()}
  function update(){
   if(closed)return;
   if(stage!==owner.homeTutorialV1){
    stage=owner.homeTutorialV1;
    bubble.innerHTML=stage===4?'<strong>ホームへ戻ろう</strong><p>魔法の改良ができました！「ホーム」をタップしましょう。</p>':stage===1?'<strong>ここがホームです</strong><p>様々なボタンがありますが、ストーリーを進めていく中でだんだん説明があります。</p><button class="primary" type="button" data-home-next>次へ</button>':'<strong>次の冒険へ</strong><p>何をするか迷ったら、ストーリーを進めましょう。</p><button class="primary" type="button" data-home-next>次へ</button>';
    const btn=bubble.querySelector('[data-home-next]');if(btn)btn.onclick=next;lock();position();allowed?.focus({preventScroll:true});
   }else{lock();position()}
  }
  function close(){
   if(closed)return;closed=true;unlock();document.removeEventListener('click',guard,true);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);window.visualViewport?.removeEventListener('resize',position);window.visualViewport?.removeEventListener('scroll',position);root.remove();active=null;guideOpen=false;showNextGuide();
  }
  document.body.append(root);guideOpen=true;active={owner,update,close};document.addEventListener('click',guard,true);window.addEventListener('resize',position);window.addEventListener('scroll',position,true);window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);update();
 }
 document.addEventListener('close',schedule,true);
 return {begin,beforeRender,arriveHome,schedule,open,pending};
})();
