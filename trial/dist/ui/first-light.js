// The first gift. Presentation only: use the character and three spells already drawn.
// Keep the elemental hint out of the story until the player reaches for the light.
function giftaleFirstLight(){
 const spells=p.learning.spells.filter(s=>s.level===1).slice(0,3);
 const core=p.learning.renewalPrimary||spells[0].core;
 const name=esc(giftaleIcons.name(core)||learnDef(spells[0]).name);
 return '<section id="first-light" data-step="story" data-core="'+esc(core)+'" style="--fl-tint:'+giftaleIcons.color(core)+'">'+
  '<div class="fl-shell"><h2 class="fl-night">はじまりの夜</h2>'+
  '<div class="fl-prose"><p>この世界では、ある日突然、魔法に目覚める。<br>それがいつか、どんな力が宿るのか。<br>誰にもわからない。</p>'+
  '<p>昨日まで魔法を使えなかったあなたにも、<br>今日、その時が訪れた。</p></div>'+
  '<h2 class="fl-aptitude" tabindex="-1" hidden>あなたの適性：<span>'+name+'属性魔法</span></h2>'+
  '<div class="fl-portrait"><div class="fl-scene" aria-hidden="true">'+
  '<canvas width="320" height="180"></canvas><div class="fl-actor">'+avatarSVG(playerAvatar())+'</div><canvas width="320" height="180"></canvas></div></div>'+
  '<div class="fl-chapter"><p class="fl-sense" aria-live="polite" hidden></p><button type="button" class="fl-act">手をかざす</button></div>'+
  '<div class="renewal-spells" hidden>'+spells.map(s=>renewalSpellCard(s,p)).join('')+'</div>'+
  '<div class="fl-path" hidden><p>「この力、試してみたい」<br>街の外なら、思いきり魔法を使えそうだ。</p>'+
  '<button type="button" class="fl-go">街の外へ</button>'+
  '<div class="fl-tools"><button type="button" class="fl-again">演出をもう一度</button><button type="button" onclick="giftaleInitialShare()">魔法を共有</button></div></div></div></section>';
}

const giftaleFirstLightMount=(()=>{
 const sense={
  fire:'足もとに灯った火が、ふわりと舞い上がった。', water:'宙に浮いた水の粒が、指先を追いかける。',
  wind:'風もないのに、木の葉が踊りだした。', earth:'足もとの大地が震え、岩が宙に浮かんだ。',
  thunder:'指先がぴりりと痺れ、夜空に稲妻が走った。'
 };
 const {sin,cos,PI,round,abs}=Math, tau=PI*2;
 const unit=x=>Math.min(1,Math.max(0,x)), ease=x=>{x=unit(x);return x*x*(3-2*x)};
 const pulse=(x,c,w)=>Math.exp(-((x-c)*(x-c))/(w*w));
 // All animation is deterministic and independent of the game's RNG.
 const noise=i=>{const n=sin(i*47.91+13)*15983.41;return n-Math.floor(n)};
 function block(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(round(x),round(y),w,h)}
 function star(c,x,y,n,col){
  block(c,x-n,y,2*n+1,1,col);block(c,x,y-n,1,n*2+1,col);block(c,x,y,1,1,'#fffce7');
 }
 function light(c,x,y,r,col,alpha){
  if(alpha<.01)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(1,col+'00');
  const old=c.globalAlpha;c.globalAlpha*=alpha;c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=old;
 }
 function path(c,pts,col,size=1){
  c.beginPath();
  for(const [x,y] of pts)c.lineTo(round(x)+.5,round(y)+.5);
  c.strokeStyle=col;c.lineWidth=size;c.stroke();
 }
 function ring(c,x,y,r,col){
  c.beginPath();c.ellipse(x,y,r,r*.17,0,0,tau);c.lineWidth=1;c.strokeStyle=col;c.stroke();
 }
 function stamp(c,rows,colors,x,y,scale,dir=1){
  x-=dir*rows[0].length*scale/2;y-=rows.length*scale/2;
  rows.forEach((row,j)=>{
   for(let i=0;i<row.length;i++){
    const k=row[i];if(k!=='.')block(c,x+dir*i*scale,y+j*scale,scale,scale,colors[k]);
   }
  });
 }
 // Flames grow from a bed of coals. Each tongue curls further at its tip.
 function fire(back,front,t,power){
  const palette=['#cb2923','#ff5925','#ffac28','#ffdf61','#fff8bb'];
  for(let i=0;i<25;i++){
   const k=i-12, x=160+k*6,y=155+cos(k*.45)*4, face=abs(k)>4&&i%2===0;
   const c=face?front:back;
   const h=(19+36*noise(i)+19*cos(k*.46)**2)*(1+.17*sin(t*11+i))*power;
   light(c,x,y-h*.28,h*.55+8,'#ff541b',.19);
   for(let j=0;j<h;j+=2){
    const u=j/h,dx=sin(t*8+i*4-u*5)*u*7+u*u*10*sin(i*9+t*3);
    const width=Math.max(1,round((1-u)**.7*(6+noise(i*3)*6)));
    block(c,x+dx-width,y-j,width*2,2,palette[u>.74?0:1]);
    if(u<.83)block(c,x+dx-width*.64,y-j,Math.ceil(width*1.25),2,palette[u>.55?2:3]);
    if(u<.43)block(c,x+dx-width*.36,y-j,Math.ceil(width*.65),2,palette[4]);
   }
  }
  for(let i=0;i<48;i++){
   const u=(noise(i)+t*(.35+.36*noise(i+137)))%1,d=1+Math.floor(noise(i+87)*3);
   const x=160+(noise(i+83)-.5)*166+sin(i+5*u)*11;
   block(abs(x-160)>33?front:back,x,148-u*135*power,d,d+1,palette[i%2?2:4]);
  }
 }
 // A pair of water streams wrap around the caster, breaking into droplets.
 const drop=['...1...','..131..','.13331.','1342331','1442221','1322231','.13331.','..111..'];
 function water(back,front,t,power){
  const blues=['','#318fe2','#49cbf7','#9befff','#ffffff'];
  for(let i=0;i<3;i++)ring(front,160,154,19+((t*.6+i/3)%1)*78,'#a2ebff99');
  for(const sign of [-1,1]){
   for(let i=0;i<112;i++){
    const u=i/112, a=u*4.85+t*2.8;
    const x=160+sign*cos(a)*(69+11*sin(a*1.5)),y=147-u*98*power+sign*sin(a)*13;
    const c=sign*sin(a)>0&&y>107?front:back;
    const w=round((1-u)**.55*9)+1;
    block(c,x,y,4,w+2,'#247ddf');block(c,x,y,4,w,'#4edbff');
    block(c,x,y,3,1,'#e2fcff');
   }
  }
  for(let i=0;i<24;i++){
   const u=(noise(i)+t*(.21+noise(i+67)*.19))%1, a=t*1.7+i*6.73;
   const x=160+cos(a)*(42+noise(i+3)*67), y=154-(u*123-6*sin(a))*power;
   const c=abs(x-160)>38&&sin(a)>.2?front:back;
   if(i%3===0){light(c,x,y,15,'#52cefc',.4);stamp(c,drop,blues,x,y,i%6?1:2)}
   else star(c,x,y,i%2?1:0,'#cfffff');
  }
 }
 const leaf=['....21','..3221','.3221.','3211..','21....'];
 function wind(back,front,t,power){
  for(let i=0;i<3;i++){
   const center=141-(i+.5)*32*power;
   for(let j=0;j<145;j++){
    const u=j/145, a=t*3.5+i*2.43-u*4.81, r=59+i*10+11*cos(a*1.8);
    const x=160+cos(a)*r,y=center+sin(a+i*.4)*13+(u-.5)*35+cos(a)*13;
    const c=sin(a)>0&&y>101?front:back;
    const width=round(sin(u*PI)**1.7*(3+sin(i+t)))+1;
    block(c,x,y,4,width,u<.34?'#dbfff0':u<.63?'#70f7cf':'#66d9cda0');
    if(u<.75)block(c,x,y+4,3,1,'#8dfac6b0');
   }
  }
  for(let i=0;i<35;i++){
   const u=(noise(i+66)+t*.32)%1,a=t*(3+noise(i)*1.7)+i*2.4;
   const x=160+cos(a)*(53+noise(i+20)*48),y=151-u*134*power+7*sin(a);
   const c=sin(a)>0&&abs(x-160)>32?front:back;
   stamp(c,leaf,['', '#248b73',i%3?'#78eda8':'#c0ed6f','#edffac'],x,y,i%3?1:2,sin(t*7+i)>0?1:-1);
  }
 }
 // The ground splits first. Stones of different masses break free and hover.
 const rock=['...22221..','..2444431.','.244333321','2433322221','2333211121','2322211121','122221111.','.1111111..'];
 function earth(back,front,t,power){
  for(const sign of [-1,1]){
   for(let i=0;i<3;i++){
    const pts=[];
    for(let j=0;j<13*ease(t*2);j++)pts.push([160+sign*(j*8+6),152+(i-1)*j*1.56+noise(i*99+j)*7]);
    path(back,pts,'#713828',4);path(back,pts,'#ffcf74',1.3);
   }
   for(let i=0;i<8;i++){
    const seed=i*7+sign*2,scale=i===3?3:i===1||i===6?2:1;
    const u=ease((t-.15-noise(seed)*.39)*1.65);
    const x=160+sign*(48+(i%2?0:28)+noise(seed+1)*22)+sin(i+t*2)*u*6;
    const y=150-u*(13+i*12+noise(seed+3)*6)*power+sin(i+t*3)*4;
    const c=i%2?back:front;
    light(c,x,y+3,scale*10,'#ffa24d',.42);
    stamp(c,rock,['','#613b3d','#b86434','#de9651','#ffcf80'],x,y,scale,sign);
    block(c,x-3*scale,y-scale*3,scale*2,scale,'#ffe9a3');
   }
  }
  for(let i=0;i<53;i++){
   const u=(noise(i)+t*.64)%1,x=160+Math.sign(i%2-.5)*(33+noise(i+67)*68);
   block(front,x+7*sin(i+t*6),150-u*78*power,2,2,i%2?'#ffc861':'#ad6647');
  }
 }
 function thunder(back,front,t,power){
  const bolt=(c,pts,n)=>{
   path(c,pts,'#895afe50',n+7);path(c,pts,'#ffb939',n+2);path(c,pts,'#fff8ae',n+.4);path(c,pts,'#ffffff',1);
  };
  const phase=Math.floor(t*5);
  const moving=k=>noise(k+phase)+(noise(k+phase+1)-noise(k+phase))*ease(t*5-phase);
  // The third strike shares the timing but stays entirely behind the caster.
  for(const sign of [-1,0,1]){
   const x=160+sign*(61+cos(t*6)*12),pts=[];
   for(let j=0;j<=18*ease(t*4);j++){
    const dx=(moving(j*31+sign)-.5)*22;
    const q=[x+dx+(j<10?sign*(10-j)*2:0),j*8.5];
    pts.push(q);
    if(sign&&(j===4||j===10))bolt(back,[q,[q[0]+sign*24,q[1]+7],[q[0]+sign*19,q[1]+14],[q[0]+sign*44,q[1]+28]],1);
   }
   bolt(back,pts,2.5*power);
   if(!sign)continue;
   const arc=[];
   for(let j=0;j<=10;j++)arc.push([160+sign*(25+j*4),127+(moving(j*41)-.5)*14+j*2]);
   bolt(front,arc,1.3);light(front,x,149,21,'#ffdc5a',.72);
   for(let j=0;j<10;j++){
    const a=(t*1.6+noise(j))%1;
    star(front,x+a*(noise(j+6)-.5)*69,148-35*sin(a*PI),j%3?1:2,'#ffe976');
   }
  }
 }
 const scenes={fire,water,wind,earth,thunder};
 function theatre(root,core){
  const [back,front]=Array.from(root.querySelectorAll('canvas'),c=>c.getContext('2d'));
  if(!back||!front)return ()=>{};
  const sky=document.createElement('canvas');giftaleHorizon(sky);
  const actor=root.querySelector('.fl-actor'),hue=giftaleIcons.color(core);
  return (phaseSeconds,phase)=>{
   const playing=phase==='play',done=phase==='result';
   // The portrait changes size, but the elements and sparks keep one continuous clock.
   const seconds=done?duration+phaseSeconds:phaseSeconds;
   const t=Math.max(0,seconds-.82);
   const pulse1=playing?pulse(seconds,.32,.19):0,bloom=playing?pulse(seconds,1.96,.38):0;
   const power=ease(t*1.72)*(.88+.32*bloom);
   const tint=power>0?hue:'#ffdd97',jitter=core==='earth'&&playing?round(sin(t*43)*2.2*pulse(t,.46,.28)):0;
   back.drawImage(sky,0,jitter);front.clearRect(0,0,320,180);
   back.fillStyle='#041124';back.globalAlpha=.13+.5*pulse1;back.fillRect(0,0,320,180);back.globalAlpha=1;
   if(playing||done)light(back,160,116,84+power*29,tint,.09+.3*pulse1+.32*power);
   back.fillStyle='#041024cd';back.beginPath();back.ellipse(160,154,34,5,0,0,tau);back.fill();
   // The story is a still portrait. Keep even the glint at the hand for the button press.
   if(!playing&&!done){
    actor.style.transform='';actor.style.filter='';
    return;
   }
   if(power&&scenes[core]){
    back.globalAlpha=front.globalAlpha=unit(power*1.7)*(done?.85:1);
    scenes[core](back,front,t,power);
    back.globalAlpha=front.globalAlpha=1;
   }
   for(let i=0;i<36;i++){
    const u=(noise(i+73)+seconds*.42)%1;
    const r=playing&&t===0?1-u:.8+.2*u;
    const x=160+sin(i*2.4+seconds*.5)*r*124,y=151-u*134*r;
    const c=i%4||abs(x-160)<31?back:front;
    c.globalAlpha=Math.sin(u*PI)*.88;star(c,x,y,i%7?0:2,i%3?tint:'#fffbdc');c.globalAlpha=1;
   }
   if(!power){
    light(front,185,124,16+sin(4*seconds)*5,'#ffdc80',.54+pulse1*.36);
    star(front,185,124,round(2+sin(4*seconds)),'#ffde8d');
   }
   actor.style.transform='translateY('+round(jitter-bloom*4)+'%)';
   actor.style.filter='brightness('+(1+.29*pulse1+.31*bloom)+') drop-shadow(0 0 '+(3+power*6)+'px '+tint+'85)';
  };
 }
 let state=null,frame=0,active=null;
 const duration=3.6;
 function sound(core,from,to){
  if(from<0&&to>=0)giftaleAudio.effect('lab-charge',core,1);
  if(from<.94&&to>=.94)giftaleAudio.effect('lab-cast',core,1,'area');
  if(from<1.95&&to>=1.95)giftaleAudio.effect('lab-impact',core,1,'area');
  if(from<duration&&to>=duration)giftaleAudio.effect('reward');
 }
 function mount(restart=false){
  const root=document.getElementById('first-light');
  if(!root||root===active)return;
  if(frame){cancelAnimationFrame(frame);frame=0}
  active=root;
  const core=root.dataset.core,key=p.learning.seed+'/'+core;
  if(restart===true||state?.key!==key){
   const saved=p.returnMap?.lightStep;
   state={key,phase:saved==='play'||saved==='result'?saved:'story',time:0};
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw=theatre(root,core), el=selector=>root.querySelector(selector);
  let previous=-1,caption='',lastDraw=-1;
  function setText(str){
   if(str===caption)return;
   caption=str;el('.fl-sense').textContent=str;
  }
  function show(phase,focus=false,start=0){
   if(phase!==state.phase){
    state.time=start;state.phase=phase;
    (p.returnMap??={}).lightStep=phase;
    save();
   }
   const result=phase==='result',story=phase==='story';
   root.dataset.step=phase;
   el('.fl-night').hidden=result;
   el('.fl-chapter').hidden=result;
   el('.fl-prose').hidden=!story;
   el('.fl-sense').hidden=story;
   el('.fl-act').textContent=story?'手をかざす':'演出をスキップ';
   for(const sel of ['.fl-aptitude','.renewal-spells','.fl-path'])el(sel).hidden=!result;
   if(!result)setText('……とくん。');
   draw(state.time,phase);
   if(focus){
    root.scrollIntoView({block:'start',behavior:'instant'});
    el(result?'.fl-aptitude':'.fl-act').focus({preventScroll:true});
   }
  }
  function play(){
   if(reduced){show('result',true);giftaleAudio.effect('cast',core);return}
   sound(core,-1,0);
   show('play',true);
   if(!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
   if(!root.isConnected||active!==root){if(active===root)active=null;return}
   const elapsed=previous<0?0:Math.min(100,now-previous)/1000;
   previous=now;
   if(!document.hidden){
    const t0=state.time,t=state.time+=elapsed;
    if(state.phase==='play'){
     sound(core,t0,t);
     if(t>=.94)setText(sense[core]||'胸の奥に、初めての力が宿った。');
     if(t>=duration){show('result',true,t-duration);lastDraw=now}
    }
    if(now-lastDraw>=1000/32){
     draw(state.time,state.phase);lastDraw=now;
    }
   }
   frame=requestAnimationFrame(tick);
  }
  el('.fl-act').onclick=()=>state.phase==='story'?play():show('result',true);
  el('.fl-again').hidden=reduced;
  el('.fl-again').onclick=play;
  el('.fl-go').onclick=()=>giftaleOutsideTown();
  show(reduced&&state.phase==='play'?'result':state.phase);
  if(!reduced&&state.phase!=='story')frame=requestAnimationFrame(tick);
 }
 // The comparison page reuses this exact scene, audio cues and timing without a save.
 return Object.assign(mount,{duration,sound,sense,theatre});
})();
