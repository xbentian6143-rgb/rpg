/* Chapter 6 uses the same living party portraits and pixel scene scale as
 * the first journey. Backgrounds are scenery; no progress or save changes. */
(function(root,factory){
 if(typeof module==='object')module.exports=factory();
 else root.GiftaleChapter6Art=factory();
})(globalThis,function(){
 'use strict';
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const scenes={
  letter:['guild','冒険者ギルド'],
  briefing:['camp','故郷の軍営'],
  first:['camp','訓練場'],
  'first-clear':['fort','境界の砦'],
  second:['camp','軍営での作戦会議'],
  'second-clear':['fort','街道の砦'],
  deploy:['fort','占領した街道の砦'],
  defend:['fort','街道の砦の防衛'],
  prepare:['fort','防衛を終えた街道の砦'],
  base:['camp','次の出兵に備える軍営'],
  done:['fort','攻略を終えた本陣']
 };
 function details(stage){return scenes[stage]||scenes.letter}
 function stageOrder(party){return party.length===3?[party[1],party[0],party[2]]:party}
 function liveParty(){
  return giftaleRoadStory.party().slice(0,3).map(c=>({name:c.name,portrait:'data:image/svg+xml,'+encodeURIComponent(avatarSVG(c.appearance,true))}));
 }
 // Optional party override keeps isolated QA/review portraits identical to
 // the party that actually enters the sparring battle.
 function markup(stage,side,party){
  const [kind,label]=details(stage),members=stageOrder((party||liveParty()).slice(0,3));
  const faction=side==='A'||side==='B'?side:'neutral';
  const scene=kind==='guild'?'<canvas width="320" height="116" data-chapter6-art="guild"></canvas>':
   kind==='camp'?'<canvas width="320" height="116" data-chapter6-art="camp" data-side="'+faction+'"></canvas>':'';
  return '<div class="map-land tw-story-art tw-story-art-'+kind+' tw-story-art-'+faction+'" role="img" aria-label="'+esc(label)+'にいる旅団の仲間たち">'+scene+
   '<div class="map-party" aria-hidden="true">'+members.map(c=>'<span><img alt="" draggable="false" src="'+esc(c.portrait)+'"></span>').join('')+'</div></div>';
 }
 // The camp sits in the same pixel landscape as the first journey. Tents,
 // camp supplies and a homeland standard are drawn in the original 320px
 // scene resolution; the foreground remains clear for the party.
 function camp(canvas,side){
  giftaleRoadLandscape(canvas,6);
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const colors=side==='A'?['#1c385b','#38729f','#78b7d1']:side==='B'?['#522c39','#9c4d56','#e29383']:['#394053','#72768a','#c8bda7'];
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const poly=(points,c)=>{ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()};
  function tent(x,y,w,h){
   const peak=x+Math.round(w*.45),top=y-h;
   box(x-3,y,w+8,3,'#172237');
   poly([[x-3,y],[peak,top-2],[x+w+3,y]],'#1b2335');
   poly([[x,y-1],[peak,top+1],[x+w,y-1]],'#a57b55');
   poly([[x,y-1],[peak,top+1],[peak-2,y-1]],'#e1bb80');
   poly([[peak,top+1],[x+w,y-1],[peak-2,y-1]],'#a27a58');
   for(let j=4;j<h-2;j+=4){
    const xx=Math.round(peak-(peak-x)*j/h);
    box(xx,top+j,Math.max(1,Math.floor(j*.3)),1,'#f1d59b');
   }
   poly([[peak,top+6],[peak-8,y-1],[peak+9,y-1]],'#493a3c');
   poly([[peak,top+8],[peak-5,y-1],[peak+5,y-1]],'#202631');
   box(peak-1,top,2,3,colors[2]);
   box(x-4,y+2,2,3,'#a68b60');box(x+w+2,y+2,2,3,'#a68b60');
  }
  function crate(x,y,w=10,h=7){box(x,y,w,h,'#342b32');box(x+1,y+1,w-2,h-2,'#785744');box(x+1,y+1,w-2,1,'#ad8655');box(x+2,y+2,1,h-3,'#bd8a58');box(x+w-3,y+2,1,h-3,'#4b3b37')}
  function standard(x,y,h){
   box(x-1,y-h,3,h,'#162336');box(x,y-h+1,1,h-1,'#c0a77b');box(x-1,y-h-2,3,3,'#f3d59a');
   poly([[x+2,y-h+4],[x+22,y-h+4],[x+18,y-h+13],[x+22,y-h+22],[x+2,y-h+19]],colors[0]);
   poly([[x+3,y-h+5],[x+20,y-h+5],[x+16,y-h+13],[x+19,y-h+20],[x+3,y-h+18]],colors[1]);
   box(x+9,y-h+9,2,8,colors[2]);box(x+6,y-h+12,8,2,colors[2]);
  }
  tent(9,85,51,36);tent(56,91,30,23);tent(266,90,47,33);
  standard(91,91,51);standard(241,91,56);
  crate(10,91,11,8);crate(22,94,10,8);crate(284,94,15,9);crate(297,90,11,8);
  // Small travel lanterns, grounded in front of the canvas tents.
  for(const x of [48,272]){box(x-2,90,5,8,'#261e2b');box(x-1,92,3,4,'#ffa954');box(x,92,1,3,'#ffe4a0');box(x-3,89,7,2,'#443034')}
 }
 function paint(root){
  if(!root?.querySelectorAll)return;
  for(const canvas of root.querySelectorAll('canvas[data-chapter6-art]')){
   if(canvas.dataset.chapter6Art==='guild')giftaleGuildHall(canvas);
   else if(canvas.dataset.chapter6Art==='camp')camp(canvas,canvas.dataset.side);
  }
 }
 return {details,markup,paint,stageOrder};
});
