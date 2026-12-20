// Both an actual Lv.2 reveal and the theatre run the same six-second score.
// A foreground canvas lets particles pass in front of the real, layered avatar SVG.
const giftaleAwakeStage=(()=>{
 const lines={
  crystal:'小さな欠片が、足もとで鳴った。',ice:'吐いた息が、雪のかけらに変わる。',
  plant:'石畳が割れ、太い根がせり上がる。',lava:'靴の裏に、大地の熱が伝わる。',
  poison:'甘い香りがした。草木が一斉に萎れる。',
  blast:'ひと粒の火花に、空気が吸い寄せられる。',light:'閉じたまぶたの奥に、夜明けが見える。',
  dark:'足もとの影が広がり、あたりを夜が包む。',magnet:'赤と青の光が、互いに引き寄せ合う。',
  sound:'ひとつ息を吐くと、空気が波打った。',gravity:'小石がひとつ、空へ落ちた。',
  time:'風が止まった。散った花びらが枝に戻る。',life:'小さな灯が、胸の奥へ帰ってくる。',
  void:'ひとつ、またひとつ。星が消えていく。',space:'湖の向こうにいたはずの自分と目が合う。'
 };
 const sites=new Map();
 function background(place){
  if(sites.has(place))return sites.get(place);
  const base=document.createElement('canvas');
  if(place&&typeof giftaleAwakePlace==='function')giftaleAwakePlace(base,place==='temple');else giftaleHorizon(base);
  const site=document.createElement('canvas');site.width=320;site.height=200;
  const c=site.getContext('2d');c.fillStyle='#071427';c.fillRect(0,0,320,200);
  c.drawImage(base,0,0);c.fillStyle='#050e2450';c.fillRect(0,0,320,200);
  // A terraced stone landing with an inlaid compass rose.
  function ring(y,w,h,color,fill=false){
   c.beginPath();c.ellipse(160,y,w,h,0,0,Math.PI*2);c.fillStyle=c.strokeStyle=color;fill?c.fill():c.stroke();
  }
  ring(167,105,20,'#040c1d88',true);
  for(let i=11;i>=0;--i)ring(155+i,90,19,i===0?'#2e3c57':i===1?'#767486':i===8?'#384363':'#131f39',true);
  for(let i=0;i<26;i++){
   const a=Math.PI*i/26,x=160+Math.cos(a)*90,y=155+Math.sin(a)*19;
   c.fillStyle='#101932';c.fillRect(x|0,y+2|0,1,8);
  }
  ring(155,86,18,'#aea384');ring(155,72,15,'#927e62');ring(155,52,11,'#6f7481');
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,x=160+79*Math.cos(a),y=155+16*Math.sin(a);
   c.fillStyle=i%4?'#bca67d':'#f5d491';c.fillRect(x-2|0,y|0,4,1);
  }
  sites.set(place,site);return site;
 }
 function create(host,core,actor,place){
  host.innerHTML='<canvas width="320" height="200" aria-hidden="true"></canvas><div class="aw-actor" aria-hidden="true">'+actor+'</div><canvas width="320" height="200" aria-hidden="true"></canvas>';
  const [base,fore]=Array.from(host.querySelectorAll('canvas'),c=>c.getContext('2d'));
  const hero=host.querySelector('.aw-actor'), tint=giftaleIcons.color(core);
  const fx=['crystal','ice','plant','lava','poison'].includes(core)?giftaleAwakeWild:
   ['blast','light','dark','sound','magnet'].includes(core)?giftaleAwakeForce:giftaleAwakeCosmos;
  host.style.setProperty('--aw-tint',tint);
  const land=background(place);
  const TAU=Math.PI*2;
  const clamp=x=>Math.min(1,Math.max(x,0));
  function wave(q){return Math.exp(-q*q)}
  function frame(seconds){
   const t=Math.max(0,seconds-2),p=clamp(t/4),beat=wave((seconds-.28)*9)+wave((seconds-1.2)*8),
    bloom=wave((p-.55)*8), rise=clamp(t*1.5), glow=rise*(.36+.25*Math.sin(t*3)+.39*bloom);
   base.drawImage(land,0,0);fore.clearRect(0,0,320,200);
   base.fillStyle='rgba(3,8,27,'+(.18+.49*wave((seconds-1.85)*1.08))+')';base.fillRect(0,0,320,200);
   const color=seconds<2?'#ffe0a3':tint;
   const g=base.createRadialGradient(160,116,1,160,116,85+beat*17+glow*48);
   g.addColorStop(0,color);g.addColorStop(1,color+'00');
   base.globalAlpha=.15+beat*.37+glow*.32;base.fillStyle=g;base.fillRect(0,0,320,200);base.globalAlpha=1;
   base.fillStyle='#020916ab';base.beginPath();base.ellipse(160,154,22-4*rise,3,0,0,TAU);base.fill();
   for(let i=0;i<3;i++){
    const a=(seconds*(.34+.33*rise)+i/3)%1;
    base.strokeStyle=color;base.globalAlpha=(1-a)*(.6+beat*.4);base.beginPath();
    base.ellipse(160,154,15+a*(70+rise*30),4+a*17,0,0,TAU);base.stroke();
   }
   base.globalAlpha=1;
   const fly=rise*(6+Math.sin(3*t)*2)+5*bloom;
   hero.style.transform='translateY('+(-fly*100/96)+'%)';
   hero.style.filter='brightness('+(1+.5*beat+.6*bloom)+') drop-shadow(0 0 '+(4+beat*12+6*rise)+'px '+color+'96)';
   if(seconds>=2)for(const [ctx,front] of [[base,false],[fore,true]]){
    ctx.save();fx(ctx,core,p,t,front,126-fly);ctx.restore();
   }
   // Seeded dust spirals inward on the two heartbeats, then flies outward.
   for(let i=0;i<55;i++){
    const u=(i*.618+seconds*(.16+.04*(i%4)))%1;
    const r=seconds<2?96*(1-u):18+(125+bloom*28)*u;
    const a=i*2.4+seconds*.55, x=160+Math.sin(a)*r,y=115+Math.cos(a)*r*.53-u*53*rise;
    const ctx=i%3?base:fore;
    ctx.globalAlpha=Math.sin(Math.PI*u)*.85;ctx.fillStyle=i%3?color:'#fff7df';
    const k=i%6===0?2:1;
    ctx.fillRect(x|0,y|0,k,k);
    if(i%10===0&&u<.65){ctx.fillRect((x|0)-2,y|0,5,1);ctx.fillRect(x|0,(y|0)-2,1,5)}
    ctx.globalAlpha=1;
   }
   fore.fillStyle='#fff7e8';fore.globalAlpha=.31*wave((seconds-4.2)*9);fore.fillRect(0,0,320,200);fore.globalAlpha=1;
  }
  return frame;
 }
 // One master clock even for paired previews. The time slider uses seconds.
 function clock(draw,audible,done){
  let pos=0,origin=0,raf=0,playing=false,suspended=false,last=-1;
  function tick(now){
   if(!playing)return;
   pos=Math.max(0,(now-origin)/1000);
   if(now-last>=1000/(pos<6?30:18)||last<0){draw(pos);last=now}
   if(pos>=6&&!ended){ended=true;done()}
   raf=requestAnimationFrame(tick);
  }
  let ended=false;
  function stop(){
   cancelAnimationFrame(raf);playing=false;suspended=false;
   giftaleAudio.endAwakening();
  }
  function start(at=0){
   stop();ended=at>=6;pos=at;origin=performance.now()-at*1000;playing=true;last=-1;
   draw(at);if(!ended)giftaleAudio.awaken(audible(),at);
   raf=requestAnimationFrame(tick);
  }
  function seek(at){stop();pos=at;draw(at)}
  function visibility(){
   if(document.hidden&&playing){stop();suspended=true}
   else if(!document.hidden&&suspended)start(pos);
  }
  document.addEventListener('visibilitychange',visibility);
  return {start,seek,stop,close(){stop();document.removeEventListener('visibilitychange',visibility)},get position(){return pos},get running(){return playing}};
 }
 return {create,clock,lines};
})();

function giftaleAwakeSpellPanel(host,who,spell,name){
 const c=learningPerformance(who.learning,spell,who);
 const shape=({point:'単点',cross:'十字',diamond:'ひし形',line:'直線',ring:'リング',fan:'扇形',square:'四角'})[spell.shape];
 const data=['威力 '+c.damage,'MP '+c.mp, c.range?'射程 '+c.range:'自分中心',shape+(c.tiles>1?c.tiles+'マス':'')];
 host.style.setProperty('--aw-tint',giftaleIcons.color(spell.core));
 host.innerHTML='<h3>'+giftaleIcons.icon(spell.core)+'<span></span></h3><div class="aw-values">'+data.map(x=>'<span>'+x+'</span>').join('')+'</div><div class="aw-demo-host"></div>';
 host.querySelector('h3 span').textContent=name;
 return giftaleAwakeDemo(host.querySelector('.aw-demo-host'),who,spell);
}
