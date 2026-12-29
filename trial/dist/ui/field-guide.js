// Read-only art viewer. No game account, random encounters, or story progress.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const tabs=['一章','二章','三章','四章','五章','高難度','無限の塔'];
 const list=giftaleMonsterAssets.map(m=>{
  const place=D.findIndex(d=>d[2].some(w=>w.some(e=>e[0]===m.name)));
  const tier=endgameStage(place);
  const group=!tier?Math.floor(place/3):tier.type==='raid'?5:6;
  const location=group===6?'無限の塔　'+tier.last+'階':D[place][0];
  const hp=D[place][2].flat().find(e=>e[0]===m.name)[1];
  return {m,group,place,location,hp};
 });
 let at=-1,mini=false;
 const index=id=>Math.max(0,list.findIndex(e=>e.m.id===id));
 const hero=avatarSVG();
 $('player').innerHTML=hero;
 const chapters=$('chapters'),grid=$('collection');
 tabs.forEach((name,i)=>{
  const button=document.createElement('button');
  button.textContent=name;
  button.onclick=()=>show(list.findIndex(e=>e.group===i));
  chapters.append(button);
 });
 function populate(group){
  for(const [idx,b] of Array.from(chapters.children).entries())b.setAttribute('aria-pressed',String(idx===group));
  grid.replaceChildren();
  list.forEach(({m,group:g},i)=>{
   if(group!==g)return;
   const b=document.createElement('button');
   b.className='monster-slot';b.dataset.idx=i;
   b.innerHTML=giftaleCreatures.draw(m)+'<span>'+m.name+'</span>';
   b.onclick=()=>show(i);
   grid.appendChild(b);
  });
 }
 function stage({m,group,place,hp}){
  $('portrait').hidden=mini;$('field').hidden=!mini;
  if(!mini){
   giftaleRoadLandscape($('hills'),[1,2,3,4,5,6,3][group]);
   $('spirit').innerHTML=giftaleCreatures.draw(m);
   return;
  }
  // Sample the same board size, terrain, HP and resistance overlays as combat.
  const foe=giftaleCreatures.draw(m);
  const ally='<span class="grid-avatar">'+hero+'<i></i></span>';
  const board=document.querySelector('.battle-board');
  board.innerHTML=Array.from({length:21},(_,i)=>{
   const x=i%7,y=Math.floor(i/7);
   const unit=i===8?ally:i===10||i===12?foe:'';
   const ground=i===12?'#996139':i===8?'#285b82':giftaleTerrainGround(place,x,y);
   const info=i===10?'<span class="enemy-number">1</span>':i===12?'<span data-resistance-badge>100%</span>':'';
   return '<div class="tile" style="background:'+ground+'">'+(unit?'<div class="giftale-unit">'+unit+'</div>':'')+
    (info?info+'<small>'+hp+'</small>':'')+'</div>';
  }).join('');
 }
 function show(i){
  const previous=list[at]?.group;
  at=(i+list.length)%list.length;
  const entry=list[at],{m,group,location}=entry;
  if(group!==previous)populate(group);
  for(const b of grid.children)b.setAttribute('aria-pressed',String(Number(b.dataset.idx)===at));
  $('name').textContent=m.name;
  $('number').textContent=String(at+1).padStart(2,'0')+' / '+list.length;
  $('source').textContent=(m.id==='fire_lizard'?'フレイムリザード　·　':'')+location;
  stage(entry);
  if(window.location.hash!=='#'+m.id)history.replaceState(null,'','#'+m.id);
 }
 $('mode').onclick=()=>{
  mini=!mini;$('mode').setAttribute('aria-pressed',String(mini));
  $('mode').querySelector('span').textContent=mini?'大きく見る':'戦闘サイズ';
  stage(list[at]);
 };
 $('back').onclick=()=>show(at-1);$('forward').onclick=()=>show(at+1);
 window.addEventListener('hashchange',()=>show(index(location.hash.slice(1))));
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();show(at+(e.key==='ArrowLeft'?-1:1));
  }
 });
 show(index(location.hash.slice(1)));
})();
