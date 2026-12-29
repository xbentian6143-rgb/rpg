// Drawn in native pixels. Each effect is a pure function of the scene clock,
// so seeking or replaying an awakening never advances the battle RNG.
function giftaleAwakeCosmos(ctx,core,p,t,front,chestY=120){
 if(p<=0)return;
 const {sin,cos,round,abs,floor,PI,min,max}=Math, tau=2*PI;
 const unit=x=>max(0,min(1,x)), frac=x=>x-floor(x);
 const ease=(a,b,x=p)=>{const k=unit((x-a)/(b-a));return k*k*(3-2*k)};
 const seed=i=>frac(sin(i*713.1+45.1)*43758.545);
 const bloom=ease(.31,.51)*(1-ease(.58,.86));
 const visible=ease(0,.16), sides=[-1,1], cream='#fffbe3';
 ctx.save();
 const alpha=ctx.globalAlpha*visible;
 function color(c,a){
  ctx.fillStyle=c;
  ctx.globalAlpha=alpha*unit(a);
 }
 function rect(x,y,w,h,c,a=1){
  color(c,a);ctx.fillRect(round(x),round(y),round(w),round(h));
 }
 function light(x,y,r,c,a){
  if(r<=0||a<=0)return;
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,c);g.addColorStop(1,c+'00');
  rect(x-r,y-r,2*r,2*r,g,a);
 }
 function line(x,y,X,Y,c,a=1,w=1){
  const n=max(abs(X-x),abs(Y-y),1),dx=(X-x)/n,dy=(Y-y)/n;
  color(c,a);
  for(let j=0;j<=n;j++)ctx.fillRect(round(x+j*dx),round(y+j*dy),w,w);
 }
 function disc(x,y,rx,ry,c,a=1){
  color(c,a);
  for(let i=-floor(ry);i<=ry;i++){
   const h=round(rx*Math.sqrt(max(0,1-(i/max(ry,.5))**2)));
   ctx.fillRect(round(x)-h,round(y)+i,h*2+1,1);
  }
 }
 function spark(x,y,r,c,a=1){
  r=round(r);
  rect(x-r,y,r*2+1,1,c,a);rect(x,y-r*1.45,1,r*2.9+1,c,a);
  if(r>2)rect(x-1,y-1,3,3,cream,a);
  rect(x,y,1,1,cream,a);
 }
 function jewel(x,y,r,c,shine=cream,a=1){
  const n=round(r);
  for(let i=-n;i<=n;i++){
   const w=round((n-abs(i))*.73);
   rect(x-w,y+i,w*2+1,1,c,a);
   if(i<0)rect(x-w,y+i,w+1,1,shine,a);
  }
 }
 function arc(x,y,w,h,c,a=1,start=0,len=tau,slope=0,size=1){
  const n=max(2,Math.ceil(abs(len)*max(w,h)*1.06));
  color(c,a);
  for(let j=0;j<=n;j++){
   const angle=start+len*j/n,dx=w*cos(angle);
   ctx.fillRect(round(x+dx),round(y+h*sin(angle)+dx*slope),size,size);
  }
 }
 function pair(x,y,a,r){return [x+r*cos(a),y+r*sin(a)]}
 function shard(x,y,size,a,c,edge){
  const X=cos(a),Y=sin(a),W=size*.26;
  for(let j=0;j<size*2;j++){
   const w=W*(1-abs(j-size)/size),u=x+(j-size)*X,v=y+(j-size)*Y;
   line(u-w*Y,v+w*X,u+w*Y,v-w*X,c);
   rect(u-w*Y,v+w*X,1,1,edge);
  }
 }
 function stone(x,y,s){
  const rock=['  abbbb  ',' abcccca ','abccccdda','abddcdeea','addddeeea',' addeeea ','  aaaaa  '];
  const shades={a:'#241637',b:'#ff9fe4',c:'#ad78be',d:'#645087',e:'#3b2c56'};
  x=round(x-4*s);y=round(y-3*s);
  for(let row=0;row<rock.length;row++)for(let col=0;col<rock[row].length;col++){
   const tint=shades[rock[row][col]];
   if(tint)rect(x+col*s,y+row*s,s,s,tint);
  }
 }
 function gravity(){
  const lift=ease(.02,.41),squeeze=ease(.38,.54),release=ease(.54,.79);
  const x=160,y=107-lift*52+sin(2.7*t)*2;
  const r=4+26*lift-21*squeeze+12*release;
  const magenta='#f185ed',hot='#ffd9ff',rim='#b668fd';
  if(!front){
   rect(0,0,320,200,'#160927',.35*lift);
   light(x,y,76+42*bloom,'#ce39fb',.82*lift);
   // Bow the field lines toward the center as the mass accumulates.
   for(let i=0;i<6;i++){
    const v=frac(i/6+t*.21),rw=r+25+(1-v)*132;
    arc(x,y,rw,rw*.28,rim,.48*lift*sin(v*PI),0,tau,-.12);
   }
   for(let i=0;i<40;i++){
    const a=seed(i)*tau,v=frac(i*.618+t*.43),dist=r+(1-v)*150;
    const dx=cos(a),dy=sin(a)*.65;
    line(x+dx*dist,y+dy*dist,x+dx*(dist+2+bloom*12),y+dy*(dist+2+bloom*12),hot,.8*sin(PI*v)*lift);
   }
   const tilt=-.31+.055*sin(t*2),rw=r*2.3+5,rh=r*.51;
   arc(x,y,rw,rh,hot,lift,PI,PI,tilt,2);
   disc(x,y,r+1,r+1,hot);
   disc(x,y,r,r,'#3d2063');
   disc(x-1,y-r*.15,r*.92,r*.8,'#7932ae');
   disc(x-r*.2,y-r*.31,r*.68,r*.55,'#bb3ecd');
   arc(x,y,r-2,r-2,magenta,1,PI,PI*.81,0,2);
   arc(x-1,y-1,r*.71,r*.71,hot,1,PI*1.1,.85,0,2);
   arc(x,y,rw,rh,'#b045df',1,0,PI,tilt,4);
   arc(x,y,rw,rh,cream,1,0,PI,tilt,2);
   spark(x+rw*.83,y+rh*.56+tilt*rw*.83,4,hot);
   for(const s of sides)for(let i=0;i<10;i++){
    const u=seed(i+4*s+60),f=seed(i*7+s),h=ease(.02+u*.13,.38+f*.05);
    const k=1-.91*squeeze+.91*release;
    const X=x+s*(34+u*105+sin(t*1.2+i)*6)*k;
    const Y=(152+f*23)*(1-h)+(y+(f-.2)*103*k+4*sin(2*t+i*3))*h;
    if(!h)continue;
    line(X,Y+7,X,Y+9+(1-h)*24,rim,h*.8);
    stone(X,Y,i%4===0?2:1);
   }
   for(const s of sides)for(let i=0;i<6;i++){
    const v=frac(i*.43+t*.55),X=160+s*(29+seed(i+s)*118);
    rect(X,156-v*95,1,3+v*12,magenta,.66*lift*sin(PI*v));
   }
  }else{
   // Compression blooms into an expanding gravitational shock front.
   light(x,y,55,'#ffdcff',.96*squeeze*(1-ease(.55,.61)));
   if(release>0&&release<1){
    const wave=15+175*Math.sqrt(release);
    for(let i=0;i<3;i++)arc(x,y,wave-i*6,wave*.55-i*3,i?magenta:hot,1-release,0,tau,-.12,2);
   }
   for(const s of sides){
    const X=160+s*(91+sin(t*2)*12)*(1-.82*(squeeze-release));
    const Y=157-13*lift+sin(t*2.15+s)*7;
    light(X,Y,24,'#e352ff',lift*.45);stone(X,Y,2);
    spark(X-6,Y-5,2,hot,lift);
   }
  }
 }
 function time(){
  // Hands decelerate to a standstill, then unwind.
  const advance=min(p,.27), rewind=ease(.46,.76);
  const clock=advance*(.54-advance)*24-rewind*1.65-max(0,t-3.04)*.17;
  const charge=ease(.06,.49),x=160,y=91,r=16+charge*60+5*bloom;
  const gold='#ffb847',frost='#aaf6ff';
  const polar=(a,d)=>pair(x,y,a,d);
  function gear(cx,cy,R,phase,n){
   disc(cx,cy,R,R,'#171f38',.87*charge);
   arc(cx,cy,R,R,gold,charge,0,tau,0,2);
   arc(cx,cy,R*.66,R*.66,cream,.66*charge);
   for(let i=0;i<n;i++){
    const a=i*tau/n+phase;
    line(...pair(cx,cy,a,R-1),...pair(cx,cy,a,R+3),gold,.85*charge,3);
    if(!(i%3))line(...pair(cx,cy,a,2),...pair(cx,cy,a,R*.68),gold,charge);
   }
   jewel(cx,cy,4,frost,cream,charge);
  }
  if(!front){
   rect(0,0,320,200,'#091829',.5*charge);
   for(const s of sides){
    gear(x+s*(r+22),y+34,22,clock*s,15);
    gear(x+s*(r+42),y-4,14,-clock*s*1.5,12);
    gear(x+s*(r+12),y-40,12,clock*s*2,9);
   }
   light(x,y,139,'#d48721',.32*charge+.45*bloom);
   disc(x,y,r+2,r+2,'#0b2039',.8*charge);
   for(const d of [-16,-13,-3,0,5])arc(x,y,r+d,r+d,d===-3?cream:gold,charge*(d===5?.6:1));
   for(let i=0;i<60;i++){
    const a=i*tau/60;
    line(...polar(a,r-5),...polar(a,r-(i%5?8:12)),i%5?gold:cream,charge,i%5?1:2);
    if(!(i%5))jewel(...polar(a,r-21),i%15?3:5,gold,cream,charge);
   }
   for(let i=0;i<12;i++){
    const a=i*tau/12+clock*.2;
    arc(x,y,r-28,r-28,frost,charge*.52,a,tau/16);
    line(...polar(a,r-26),...polar(a,r-31),frost,.7*charge);
   }
   for(const [a,d,c] of [[clock*5-PI*.63,r-18,frost],[clock-PI*.19,r*.54,gold]]){
    line(...polar(a,-7),...polar(a,d),c,charge,2);
    line(...polar(a,.34*d),...polar(a,.72*d),cream,charge,3);
    jewel(...polar(a,d),4,c,cream,charge);
   }
   for(let i=0;i<12;i++){
    const a=i*tau/12;
    line(...polar(a,r+7),...polar(a,r+12+bloom*22),gold,bloom);
    if(!(i%3))spark(...polar(a,r+5),3,frost,charge);
   }
  }else{
   for(let i=0;i<36;i++){
    const u=frac(seed(i)+clock*.28);
    const X=160+(i%2?1:-1)*(38+seed(i*5)*117),Y=12+164*u;
    if(!(i%7))spark(X,Y,3,cream,sin(PI*u)*charge);
    else rect(X,Y,2,2,i%4?gold:frost,sin(PI*u)*charge);
   }
   if(bloom>.08)arc(x,y,r+7+70*rewind,r+7+70*rewind,frost,bloom*(1-rewind),0,tau,0,2);
   // The stationary hourglass hovers above the caster.
   const v=41+2*sin(2*t),a=ease(.4,.67);
   light(160,v,29,'#ffd171',.8*a);
   for(const s of sides){
    rect(149,v+12*s-1,23,3,gold,a);rect(150,v+12*s-1,21,1,cream,a);
    for(const q of sides)line(160,v,160+q*9,v+10*s,frost,a,2);
    for(let i=0;i<7;i++)rect(160-i,v+s*(4+i),2*i+1,1,gold,i>2?a:.6*a);
   }
   line(160,v-3,160,v+5,cream,a);
  }
 }
 function life(){
  const gold='#ffc05b',honey='#ffe693',mint='#a0f5be',ice='#e1ffcf';
  const dawn=ease(0,.32),drift=ease(.09,.4);
  const pulse=Math.exp(-(((p-.55)*15)**2));
  // A small flame with a bent tip. The outer hue is strongest on the tail,
  // leaving the two cores almost white even in the smallest motes.
  function wisp(x,y,r,side,green,a,phase){
   if(a<.015||r<.45)return;
   const c=green?mint:gold,rim=green?ice:honey;
   light(x,y,r*3.1,c,.5*a);
   light(x,y,r*1.8,c,.94*a);
   const n=Math.ceil(r*2.9);
   for(let i=n;i>=0;i--){
    const u=i/n,w=r*(1-u)**2;
    const x0=x+side*r*(1.53*sin(u*PI*1.13)+u*u*(.47+.39*sin(phase)));
    rect(x0-w,y-i,2*w+1,1,c,a*(1-u*.64));
    if(w>=1)rect(x0-.56*w,y-i,w+.8,1,rim,a);
   }
   disc(x,y,r,r*.93,c,a);
   disc(x,y,r*.83,r*.84,rim,a);
   disc(x,y+.4,r*.57,r*.58,cream,a);
   light(x,y,r,cream,.9*a);
  }
  if(!front){
   rect(0,0,320,200,'#060e20',.39*dawn);
   light(160,122,134,'#e49440',.18*dawn+.39*pulse);
   // Drifting souls orbit at different depths. Each smaller light
   // lifts off the floor before the two larger ones converge.
   // Stagger their heights to keep the tiny flames distinct from the
   // two bright paths, especially when a preview is only half a phone wide.
   const lights=[[22,101,2.4],[53,130,3],[108,70,2.7],[126,18,1.9],
    [97,150,1.7],[199,57,3],[225,33,1.9],[207,145,2.4],[269,131,3],
    [294,60,2.4],[65,27,1.7],[107,103,1.5],[286,106,1.6]];
   lights.forEach(([bx,by,r],i)=>{
    const enter=ease(.004+.18*seed(i+28),.24+.2*seed(i+153));
    const x=bx+5*sin(t*1.47+i*3);
    const y=158+(by-158)*enter+5*sin(t*2.2+i);
    wisp(x,y,r,bx>160?1:-1,i<10,enter*(.89+.11*sin(3*t+i))*(1-.68*pulse),3*t+i);
   });
   for(let i=0;i<84;i++){
    const u=frac(seed(88+i)+t*(.04+.053*seed(i))),a=seed(i+16)*tau;
    const x=160+cos(a)*(37+103*seed(i+36))+.08*(160-u*220)*sin(i+t);
    const y=171-u*165;
    const c=i%6?honey:ice;
    const bright=dawn*sin(u*PI)*(.59+.41*sin(t*3.5+i));
    if(i%14===0)spark(x,y,1.6,c,bright);
    else rect(x,y,1,1,c,bright);
   }
   for(const s of sides){
    // Broken arcs circle the pedestal, passing behind the shoulders.
    const n=126;
    for(let j=0;j<n;j++){
     const u=j/n,a=PI*u;
     const x=160+s*(115+5*sin(t+s))*sin(a);
     const y=90+54*cos(a)+7*s+sin(t*1.6+s+a)*6;
     const opacity=sin(a)*(.19+.47*(1-frac(u+t*.38+s*.22))**3);
     rect(x,y,1,1,honey,opacity*drift);
     if(j%5===0)rect(x+3*sin(j*6),y+3*cos(j*8),1,1,honey,drift*opacity);
    }
   }
   for(let i=0;i<2;i++){
    const u=frac(t*.54+i*.5);
    arc(160,154,29+u*70,5+u*13,honey,.63*sin(PI*u)*dawn);
   }
   light(160,155,48,gold,.45*drift+.3*pulse);
   return;
  }

  const unfurl=ease(.55,.82);
  // Small sparks break off instead of drawing a solid line to the mage.
  function ember(x,y,r,tilt,s){
   if(r<.75)return;
   const strength=unit(r/4);
   const n=round(r*4.6),tail=3.7;
   const len=Math.hypot(tilt,1),ax=tilt/len,ay=-1/len;
   const bend=(u)=>s*r*(.43*sin(1.96*PI*u)+(.2+u)*.32*sin(t*2.8+3*s-5*u));
   light(x,y,r*3.75,gold,.45*strength);
   light(x,y,r*2.23,'#ffa339',.83*strength);
   for(let j=n;j>=1;j--){
    const q=j/n,v=1-q,h=bend(q),X=x+ax*q*tail*r-ay*h,Y=y+ay*q*tail*r+ax*h;
    const w=r*.94*v**2.24;
    if(j<.62*n || j%3!==0){
     disc(X,Y,w,w,'#ffb245',strength*(.78*v+.08));
     if(w>=.7)disc(X,Y,w*.68,w*.72,honey,strength*(.86*v+.06));
     if(w>2)disc(X,Y,w*.35,w*.35,cream,strength*(.82*v+.05));
    }
   }
   disc(x,y,r,r*.97,'#ffb345',strength);
   disc(x,y,r*.85,r*.85,honey,strength);
   disc(x,y+.3,r*.60,r*.63,cream,strength);
   light(x,y,r*1.34,cream,.84*strength);
   for(let j=0;j<14;j++){
    const u=frac(seed(j+23*s)+t*(.3+.18*seed(j)));
    const h=bend(u)+(seed(92+j*s)-.5)*(r*2.8);
    const X=x+ax*u*tail*r-ay*h,Y=y+ay*u*tail*r+ax*h;
    rect(X,Y,1,1,j%3?honey:cream,sin(u*PI)*strength);
   }
  }

  // Stagger the two wisps while keeping their return on the shared 4.2 s cue.
  for(const s of sides){
   const start=ease(.008+(s+1)*.033,.31+(s+1)*.026);
   const gather=s>0?ease(.383,.55):ease(.338,.531);
   const spread=1-gather+unfurl;
   const v=t*1.42+(s>0?1.19:0);
   const h=106-23*start+8*sin(v*1.77+s)+s*10;
   const x=160+s*spread*(62+18*start+10*sin(v)+10*sin(PI*start));
   const y=chestY+(h-chestY)*spread+22*(1-start)+8*sin(PI*gather)+8*sin(PI*unfurl);
   const r=8.3*(1+.06*cos(v*2.2)-s*.062)*start*(1-.99*pulse);
   ember(x,y,r,s*(.05+.2*sin(t*1.64+s)+.93*sin(PI*gather)),s);
  }
  const shine=drift*(.72+.13*cos(3*t)+.6*pulse);
  light(160,chestY,24+19*pulse,gold,.85*shine);
  light(160,chestY,11,honey,shine);
  spark(160,chestY,5+6*pulse,cream,shine);
 }
 function nothing(){
  const pull=ease(.12,.52),settle=ease(.54,.8);
  const x=160,y=77+sin(t*1.4)*2;
  const r=11+64*pull-33*settle+1.5*sin(2*t);
  const black='#030412',rim='#d7caf2',violet='#8e79bc';
  if(!front){
   rect(0,0,320,200,'#05041a',.25+.49*pull);
   light(x,y,r+57,'#a081ed',.58*pull);
   // Chunks of the night sky shear loose into the tear.
   for(let i=0;i<92;i++){
    const u=frac(seed(i)+t*(.2+seed(i+57)*.15)),s=seed(i+1);
    const rad=(1-u)*(50+94*s)+r;
    const a=i*2.41+u*u*1.85+t*.14;
    const X=x+rad*cos(a),Y=y+rad*sin(a)*.72;
    const size=2+round(s*8*(1-u));
    rect(X,Y,size,size,i%5?black:violet,unit(6*u)*pull);
    if(!(i%4))rect(X,Y,size,1,rim,sin(PI*u)*pull);
   }
   // Curving arms spiral in at different speeds. Dark cores eat the horizon.
   for(let i=0;i<9;i++){
    const a=t*.47+i*tau/9;
    for(let j=70;j>=0;j--){
     const u=j/70,theta=a-u*(1.5+seed(i));
     const R=r+(3+u*(58+seed(i)*42))*pull;
     const X=x+cos(theta)*R,Y=y+sin(theta)*R*.83;
     const w=1+round(10*(1-u)**2);
     rect(X,Y,w,w,black,pull*(1-u*u));
     rect(X-1,Y-1,1+round(2*(1-u)),1,i%2?rim:violet,(1-u)*pull);
    }
   }
   // An eclipsed moon. Hold an empty black silhouette beneath the light.
   disc(x,y,r+3,r+3,'#4b356a',pull);
   for(let i=0;i<4;i++)arc(x,y,r+4+i*4,r+4+i*4,i<2?rim:violet,pull,t*(1+i*.1)+i*1.6,1.1);
   disc(x,y,r+1,r+1,'#f6efff');
   disc(x,y,r,r,black);
   for(let i=0;i<4;i++){
    const a=i*1.53+t*.26;
    arc(x,y,r-4-i*3,r-4-i*3, i? '#4f3d77':'#8c77aa',pull*(.94-i*.18),a,1.2,0,2);
   }
   for(let j=0;j<9;j++){
    const a=t*.78+j*2.4;
    spark(...pair(x,y,a,r+1),j===0?4:1,rim,pull);
   }
   for(const s of sides){
    const h=ease(.39,.63);
    for(let i=0;i<12;i++){
     const v=seed(i*2+s+8),off=sin(i*5+t)*11;
     rect(x+s*(r+15+off+i*5),y-52+v*110,s*40,1+i%3,i%4?black:rim,h*.75);
    }
   }
  }else{
   // The last fragments spiral in front of the hero's feet.
   for(let i=0;i<22;i++){
    const u=frac(seed(i)+t*.4),a=i*3.87+u*.78;
    const s=u>.74?1:2;
    const X=x+(i%2?1:-1)*(35+(1-u)*120+5*sin(a)),Y=169-109*u*u;
    rect(X,Y,s*2,s*2,black,sin(u*PI)*pull);
    rect(X,Y,s*2,1,rim,sin(u*PI)*pull);
   }
   if(settle>0&&settle<1)for(let i=0;i<2;i++){
    const R=r+settle*144+8*i;
    arc(x,y,R,R*.81,i?black:rim,1-settle,0,tau,0,2);
   }
  }
 }
 function space(){
  const split=ease(.13,.53),run=ease(.38,.75),iris=ease(.16,.4);
  const X=36+59*split+sin(t*1.7)*3,Y=92;
  const rx=4+22*iris,ry=5+53*split+5*bloom;
  const cyan='#89efff',indigo='#8270ff';
  if(!front){
   rect(0,0,320,200,'#090e4c',split*.41);
   for(const s of sides){
    const x=160+s*X,y=Y+s*6*sin(t*1.6);
    const lightColor=s<0?cyan:'#d4bbff',hue=s<0?'#297ffe':'#6933fb';
    light(x,y,92,hue,split*(.86+.12*bloom));
    disc(x,y,rx+2,ry+2,lightColor,iris);
    disc(x,y,rx,ry,'#11093e',iris);
    for(let i=0;i<6;i++){
     const v=frac(t*.49*s+i/6),k=.09+v*.91;
     arc(x+5*s*(1-k),y,rx*k,ry*k,hue,iris*v);
    }
    for(let i=0;i<65;i++){
     const v=frac(seed(i*6)+t*s*.31);
     const a=seed(i+11)*tau+t*s*.43;
     const size=i%13===0?2:1;
     rect(x+cos(a)*rx*v,y+sin(a)*ry*v,size,size,i%3?lightColor:cream,iris*sin(v*PI));
    }
    for(let i=0;i<4;i++){
     const a=i*1.56-t*s*.87;
     arc(x,y,rx+7,ry+7,lightColor,split,a,1.2,0,2);
     jewel(x+(rx+7)*cos(a),y+(ry+7)*sin(a),4,hue,cream,split);
    }
    for(let i=0;i<9;i++){
     const a=i*.85+t;
     shard(x+s*(44+5*sin(a)),y+54*sin(a),5+seed(i)*5,a,hue,lightColor);
    }
   }
   // A comet races in one gate, exits its twin and passes overhead.
   for(let i=0;i<3;i++){
    const a=frac(t*.6+i/3);
    for(let j=0;j<49;j++){
     const u=frac(a-j*.0035),v=1-j/49;
     const x=160-X*cos(u*PI);
     const y=Y-sin(u*PI)*(47+13*i)-cos(u*PI)*6*sin(t*1.6);
     rect(x,y,2,2,i===0?indigo:cyan,v*iris);
     if(!j)spark(x,y,3,cream,iris);
    }
   }
  }else{
   const size=9+6*bloom;
   const y=45;
   if(run>0){
    light(160,y,41,'#59b7ff',.8*run);
    for(const s of sides){
     line(160,y,160+s*(21+12*bloom),y,cyan,run);
     line(160,y,160,y+s*(24+10*bloom),cyan,run);
     for(let i=0;i<size;i++){
      const w=round(size*(1-i/size)**2);
      rect(160-w,y+i*s,w*2+1,1,i>4?cyan:cream,run);
     }
    }
   }
   for(let i=0;i<16;i++){
    const u=frac(seed(i)+t*.33),s=i%2?1:-1;
    const x=160+s*(47+72*u),y=164-63*u+7*sin(t+i);
    jewel(x,y,i%3?2:4,s>0?indigo:cyan,cream,sin(u*PI)*run);
   }
  }
 }
 try{
  switch(core){
   case 'gravity':gravity();break;
   case 'time':time();break;
   case 'life':life();break;
   case 'void':nothing();break;
   case 'space':space();break;
  }
 }finally{ctx.restore()}
}
