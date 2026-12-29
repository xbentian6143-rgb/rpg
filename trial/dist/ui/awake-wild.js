// Five living landscapes. Events use normalized scene time, idle motions use
// seconds. A fixed particle layout makes replays and reduced motion consistent.
function giftaleAwakeWild(ctx,core,p,t,front){
 const {sin,cos,round,abs,PI}=Math,TAU=2*PI;
 const clamp=x=>Math.max(0,Math.min(x,1));
 const ease=x=>1-(1-clamp(x))**3;
 const ramp=(a,b)=>clamp((p-a)/(b-a));
 const pulse=sin(PI*ramp(.42,.75)),rise=ramp(.03,.35);
 const rand=i=>{const a=sin(i*128.733+15.172)*48727.51;return a-Math.floor(a)};
 const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(round(x),round(y),Math.max(1,round(w)),Math.max(1,round(h)))};
 const poly=(c,...a)=>{
  ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(round(a[0]),round(a[1]));
  for(let i=2;i<a.length;i+=2)ctx.lineTo(round(a[i]),round(a[i+1]));
  ctx.closePath();ctx.fill();
 };
 const line=(x,y,X,Y,w,c)=>{
  const n=Math.max(1,Math.ceil(Math.max(abs(X-x),abs(Y-y))));
  ctx.fillStyle=c;
  for(let i=0;i<=n;i++)ctx.fillRect(round(x+(X-x)*i/n)-w/2+.5*(w%2),round(y+(Y-y)*i/n)-w/2+.5*(w%2),w,w);
 };
 function glow(x,y,r,c,power=1){
  if(r<1||power<=0)return;
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,c);g.addColorStop(1,c+'00');
  const a=ctx.globalAlpha;ctx.globalAlpha=a*clamp(power);box(x-r,y-r,2*r,2*r,g);ctx.globalAlpha=a;
 }
 function disc(x,y,r,c){
  box(x-r*.5,y-r,r,2*r,c);box(x-r*.8,y-r*.8,r*1.6,r*1.6,c);box(x-r,y-r*.5,r*2,r,c);
 }
 function star(x,y,r,c){
  if(r<1)return;
  r=round(r);box(x-r,y,2*r+1,1,c);box(x,y-r,1,2*r+1,c);
  if(r>=3)box(x-1,y-1,3,3,'#fffff1');
 }
 function ring(x,y,r,c,h=.2){
  if(r<=1)return;
  let X=x+r,Y=y;
  for(let i=1;i<=36;i++){
   const a=i*TAU/36,u=x+cos(a)*r,v=y+sin(a)*h*r;
   if(!front||i<=18)line(X,Y,u,v,1,c);
   X=u;Y=v;
  }
 }
 const sides=[-1,1];
 ctx.save();
 if(core==='crystal'){
  if(!front){
   glow(160,119,126,'#7f45f6',rise*.62+pulse*.3);
   for(let k=0;k<3;k++)ring(160,153,Math.min(144,160*ramp(.08*k,.47+.08*k)),['#9560ee','#bf8fff','#eedcff'][k]);
  }
  function prism(x,y,d,h,w,f){
   const a=ease(f);
   if(a<.005)return;
   const X=x+round(d*a),Y=y-round(h*a);
   w*=.35+.65*a;
   const l=X-w*.75,r=X+w*.75,z=Y+h*.28*a,B=X-d*.18*a;
   glow(X,Y,w*2.2,'#b989ff',.6);
   poly('#382b76',x-w-2,y,l-2,z,X,Y-3,r+2,z,x+w+2,y,x,y+5);
   poly('#8d65ed',x-w,y,l,z,X,Y,r,z,x+w,y,x,y+4);
   poly('#633dce',B,z+4,r,z,x+w,y,x,y+4);
   poly('#cab5ff',X,Y,l,z,B,z+4);
   poly('#f5eaff',X,Y,r,z,B,z+4);
   poly('#b992fc',x-w,y,l,z,B,z+4,x+w*.17,y-h*.36*a);
   poly('#d5baff',x+w,y,B,z+4,x+w*.42,y-h*.35*a);
   poly('#503eac',x-w,y,x+w*.06,y-h*.32*a,x,y+4);
   line(X,Y,l,z,1,'#fff7ff');line(l,z,x-w,y,1,'#e6c4ff');
   line(r,z,x+w,y,1,'#a280fd');line(B,z+4,x,y+4,1,'#c4a0ff');
   star(X,Y,2+2*sin(3*t+x)+6*pulse,'#fff4ff');
  }
  for(const s of sides){
   const mirror=rand(14+s);
   for(const [d,y,dx,h,w,delay] of (front?
    [[51,163,11,44,10,.41],[83,158,29,40,11,.43],[102,155,26,20,7,.47]]:
    [[42,140,8,85,13,.28],[72,149,32,110,19,.18],[88,148,46,73,12,.34],[63,152,11,67,13,.37]])){
    prism(160+d*s,y,s*dx,h*(.93+mirror*.12),w,ramp(delay,delay+.25));
   }
  }
  // A fan of detached facets breaks away from the tall prisms.
  if(front)for(let i=0;i<38;i++){
   const d=i%2?1:-1,v=rand(i+132),u=ramp(.42+rand(i+74)*.13,.94);
   if(!u||u===1)continue;
   const x=160+d*(71+u*(rand(i+17)*230-110)),y=94+18*rand(i+17)-270*u*(.58+v)+310*u*u;
   if(abs(x-160)<32&&y>68)continue;
   const w=1+3*v;
   poly('#d2baff',x-w,y,x+w*sin(t*7+i),y-3*w,x+w,y,x,y+w*2);
   line(x,y-2*w,x-w,y,1,'#fffbff');
  }
  if(!front)for(let i=0;i<18;i++){
   const a=i*TAU/18+.16*t,x=160+cos(a)*75,y=91+55*sin(a);
   star(x,y,rise*(1+2*sin(i+t*4)),i%2?'#e9d9ff':'#fffbfc');
  }
 }
 if(core==='ice'){
  function frost(x,y,r,a,level){
   if(r<1)return;
   for(let i=0;i<6;i++){
    const angle=a+i*PI/3,b=cos(angle),d=sin(angle);
    line(x,y,x+b*r,y+d*r,level?5:2,'#327abf');
    line(x,y,x+b*r,y+d*r,level?3:1,'#b5fbff');
    if(level)line(x,y,x+b*r,y+d*r,1,'#ffffff');
    for(let j=0;j<(level?3:1);j++){
     const k=r*(.52+j*.17),l=r*(.28-.06*j);
     for(const s of sides){
      const X=x+k*b,Y=y+k*d,U=X+cos(angle+s*.9)*l,V=Y+sin(angle+s*.9)*l;
      if(level)line(X,Y,U,V,3,'#4fcbf3');
      line(X,Y,U,V,1,'#efffff');
     }
    }
    const D=.28*r;
    line(x+b*D,y+d*D,x+cos(angle+PI/3)*D,y+sin(angle+PI/3)*D,level?2:1,'#7fe2ff');
    if(level)star(x+b*r,y+d*r,3+2*sin(i+t*3),'#ffffff');
   }
  }
  if(!front){
   glow(160,96,155,'#168ef1',.7*rise);
   for(const s of sides){
    const x=160+s*101,y=87+sin(t*1.2+s)*9;
    glow(x,y,60,'#57d5ff',rise*.7);
    frost(x,y,(30+pulse*5)*ease(ramp(.34,.62)),s*t*.24,false);
   }
   frost(160,94,(82+6*pulse)*ease(ramp(.11,.65)),PI*.45+t*.12,true);
   for(let i=0;i<3;i++){
    const u=ramp(.23+.1*i,.72+.12*i);
    ring(160,151,148*ease(u),['#388af2','#aeefff','#ffffff'][i]);
   }
  }else{
   // Interlocking plate edges as the lake ices over.
   for(let i=0;i<29;i++){
    const X=(i-14)*11,y=159+round(15*cos(X*.01))+6*rand(i+16);
    const k=ease(ramp(.18+abs(X)*.002,.65+abs(X)*.002));
    if(!k)continue;
    const x=160+X,h=(4+rand(i)*16)*k;
    poly('#2463b2',x-9,y+4,x-12,y,x-7,y-h,x+7,y-h*.8,x+11,y+2);
    poly('#61b9e6',x-10,y,x-7,y-h,x+7,y-h*.8,x+3,y-h*.4);
    line(x-7,y-h,x+7,y-h*.8,2,'#e6ffff');
    line(x-7,y-h,x-10,y,1,'#92e7ff');
   }
  }
  const snowAlpha=ctx.globalAlpha;
  ctx.globalAlpha*=rise;
  for(let i=front?1:0;i<84;i+=2){
   const x=320*rand(i+388)+sin(t+i)*8,y=(200*rand(i+123)+t*(13+18*rand(i)))%210;
   if(front&&abs(x-160)<29&&y>67&&y<155)continue;
   if(i%9===0)frost(x,y,5+2*sin(t+i),t*.5+i,false);
   else box(x,y,1+i%2,1+i%2,i%3?'#ccf6ff':'#68b5fd');
  }
  ctx.globalAlpha=snowAlpha;
 }
 if(core==='plant'){
  // Each point is a centre and a half-width. Bark and living wood advance
  // together from the fracture, with the thickening just behind the tip.
  function wood(points,start,span,lit=1){
   const u=ramp(start,start+span);
   if(!u)return;
   const n=points.length-1,end=n*u*(1.28-.28*u),last=Math.ceil(end);
   const edge=[],tone=['#282636','#58403c','#936348','#bc885d','#e2b278','#ffe09a'];
   for(let i=0;i<=last;i++){
    const [x,y,r]=points[i],[a,b,w]=points[i?i-1:0],[c,d]=points[Math.min(i+1,n)];
    const k=i>0?Math.min(1,end-i+1):1;
    const s=lit*(w+(r-w)*k)*clamp((end-i+1-k)*.8)/Math.max(1,Math.hypot(c-a,d-b));
    edge.push([a+(x-a)*k,b+(y-b)*k,(b-d)*s,(c-a)*s]);
   }
   // Long bands with uneven edges give each arch a twisting grain.
   function band(from,to,v,w,color,taper=0){
    const path=[];
    for(let side=0;side<2;side++)for(let j=from;j<=to;j++){
     const i=side?from+to-j:j,[x,y,X,Y]=edge[i];
     const a=(side?w:v)+(i===from||i===to?(side?-taper:taper):0);
     path.push(x+X*a,y+Y*a);
    }
    poly(color,...path);
   }
   for(const [v,w,c] of [[-1.06,1.06,0],[-.92,.93,1],[-.39,.88,2],[.08,.83,3],[.54,.88,4]]){
    band(0,last,v,w,tone[c]);
   }
   for(let i=0;i<last;i++){
    const a=Math.min(i+2,last),j=(i+points[0][0])%3;
    const q=[-.67,-.17,.33][j];
    band(i,a,q-.12,q+.11,tone[j?1:2],a-i===2?.115:0);
    if(j!==1)band(i,i+1,.71,.84,tone[5]);
   }
   if(u<1)glow(edge[last][0],edge[last][1],14,'#dbff70',.74*(1-u*u));
  }
  // Layer small sprays around the boughs, with the palest tips turned
  // towards the shaft of light. Every sprig unfolds from a branch junction.
  function spray(x,y,dx,dy,size,delay,shade=0){
   const k=ease((p-delay)*5);
   if(!k)return;
   const id=x*7+y,tipX=x+k*(dx+sin(t*1.85+id)*1.7),tipY=y+k*(dy+cos(t*1.5+id));
   const angle=Math.atan2(tipY-y,tipX-x);
   line(x,y,tipX,tipY,2,'#253730');
   line(x,y-1,tipX,tipY-1,1,'#9d9561');
   for(let i=0;i<7;i++){
    const u=i===6?1:.17+.27*(i>>1)+.13*(i%2);
    const a=angle+(i===6?0:(i%2?-1:1)*(.64+.53*rand(id+i)))+.09*sin(2.3*t+i+id);
    const h=size*(.76+.49*rand(id+38*i))*ease((p-delay-u*.06)*6);
    if(h<1.6)continue;
    const x0=x+(tipX-x)*u,y0=y+(tipY-y)*u;
    const X=cos(a)*h,Y=sin(a)*h,b=(i%2?1:-1)*.14;
    const tx=x0+X,ty=y0+Y, cx=x0+X*.56-Y*b,cy=y0+Y*.56+X*b;
    const w=.295+.068*rand(id-i);
    const lit=clamp(.56+.24*rand(id+i)-shade-.17*sin(a)+.15*cos(a)*Math.sign(160-x));
    const tones=lit<.29?['#113633','#1d5645','#387955']:lit<.52?['#174439','#287051','#54a360']:lit<.76?['#216145','#489757','#85c865']:['#387e46','#7cb959','#c8ec78'];
    poly(tones[0],x0,y0,cx-Y*w,cy+X*w,tx,ty,cx+Y*w,cy-X*w);
    poly(tones[1],x0,y0,cx-Y*w*.92,cy+X*w*.92,tx,ty,cx,cy);
    if(h>6)line(cx,cy,tx,ty,1,tones[2]);
   }
  }
  if(!front){
   glow(160,86,136,'#4fd95d',rise*.35+pulse*.3);
   // Split the paving, then throw the first pieces of stone clear.
   for(const s of sides){
    let x=160+24*s,y=153;
    for(let i=1;i<=12*ramp(.02,.19);i++){
     const X=x+s*(4+rand(i+s)*5),Y=y+rand(i+16)*12-6;
     line(x,y,X,Y,3,'#142127');line(x,y,X,Y,1,'#b4e95b');
     x=X;y=Y;
    }
   }
   // Distant boughs, then the trunks twisting out of the stone.
   wood([[67,143,15],[43,119,12],[40,87,10],[15,56,8],[-6,43,2]],.19,.31);
   wood([[250,147,16],[279,125,11],[271,90,9],[284,72,8],[332,47,3]],.2,.32,-1);
   wood([[74,156,24],[78,133,19],[95,113,17],[90,90,17],[71,71,13],[64,47,11],[72,25,9],[69,-10,5]],.14,.36);
   wood([[247,156,25],[231,129,19],[226,114,20],[239,89,16],[243,66,16],[227,47,13],[226,25,9],[246,-9,4]],.17,.34,-1);
   wood([[81,91,11],[66,79,9],[49,74,7],[28,40,4],[10,36,0]],.29,.23);
   wood([[238,83,12],[239,67,10],[264,54,8],[278,35,7],[278,14,4],[304,-4,0]],.3,.24,-1);
   wood([[89,105,11],[91,78,10],[113,55,8],[116,37,7],[137,22,5],[140,-4,0]],.29,.25);
   wood([[114,49,5],[137,43,4],[146,33,2],[162,25,0]],.42,.13);
   wood([[231,84,10],[218,66,9],[199,60,7],[181,40,6],[183,20,4],[168,-4,0]],.32,.22,-1);
   wood([[193,55,6],[193,36,5],[209,18,4],[207,-3,1]],.42,.17,-1);
   // Smaller shoots coil around the heavy boles.
   wood([[51,158,10],[59,127,10],[83,109,9],[106,98,6],[113,77,4],[110,66,0]],.29,.27);
   wood([[273,150,11],[258,132,10],[251,109,9],[228,98,7],[213,82,4],[214,73,0]],.31,.27,-1);
   // Outer sprays bind to the dark boughs, then the tips nearest the
   // opening pick up the warm light. Leave gaps between the two crowns.
   const sprigs=[
    [30,44,-8,-34,17,.5,.45],[69,17,26,5,17,.46,.46],[71,8,-29,-3,16,.47,.4],
    [120,36,-16,-24,16,.48,.43],[205,16,-17,15,16,.57,.49],[232,11,25,5,19,.49,.44],
    [274,31,25,-18,18,.49,.45],[306,58,16,-28,17,.49,.4],
    [18,59,-15,16,13,.48,.23],[34,49,19,-27,16,.48,.14],[14,37,-17,-14,14,.52,.19],
    [69,24,-20,-21,16,.5,.15],[69,29,19,-4,15,.51,.13],[126,30,-10,-27,17,.5,.13],
    [141,37,15,-16,11,.54],[181,33,-13,-26,14,.51,.06],[207,18,16,-18,15,.57,.15],
    [227,39,23,-9,17,.5,.22],[266,51,20,-30,16,.48,.17],[276,34,22,7,14,.49,.04],
    [302,62,14,12,13,.52,.18],[226,20,-21,10,13,.52,.13],
    [61,51,-15,13,13,.54,.21],[26,40,-22,14,14,.48,.19],[275,40,-24,-14,18,.51,.19],[119,36,-25,12,14,.55,.07],
    [205,23,-13,26,12,.56,.025],[137,20,-14,-19,12,.5,.015],[293,65,22,-24,14,.53,.08],
    [113,53,16,-2,10,.54,.03],[275,80,17,-4,11,.53,.15],[39,85,-16,-5,10,.53,.09],[110,69,-8,-10,9,.56,.18],[215,77,10,-13,9,.57,.13]
   ];
   for(const branch of sprigs)spray(...branch);
   glow(161,37,54,'#e1fd68',.43*ramp(.4,.62));
   glow(150,104,77,'#d9ff63',.17*rise+.34*pulse);
  }else{
   // Roots race across the front of the dais, splintering into upward spurs.
   for(const s of sides){
    const q=160+s*83;
    for(let i=0;i<12;i++){
     const u=ramp(.12+.10*rand(i+3*s),.51+.12*rand(i+s)),d=rand(i+71),r=2+4*d;
     if(!u||u===1)continue;
     const x=q+s*(rand(i+24*s)*105-34)*u,y=152-4*u*(1-u)*(42+69*d)+34*u;
     box(x,y,r,r,'#302e39');box(x,y,r,2,'#a59876');
    }
   }
   wood([[80,134,14],[63,149,15],[39,148,11],[29,137,7],[16,115,6],[1,104,0]],.2,.24,-1);
   wood([[242,133,14],[259,151,12],[284,137,10],[288,123,8],[311,106,5],[317,83,0]],.23,.25);
   wood([[80,142,14],[65,151,14],[41,164,13],[16,157,9],[-9,164,5]],.21,.27);
   wood([[237,136,15],[250,151,14],[272,155,12],[297,173,10],[328,166,5]],.22,.27,-1);
   wood([[82,131,12],[83,148,11],[103,159,10],[118,161,7],[132,174,5],[153,178,0]],.26,.24,-1);
   wood([[240,130,13],[236,149,11],[217,162,10],[188,167,6],[177,176,4],[154,188,0]],.25,.26);
   wood([[92,158,8],[71,166,8],[59,181,6],[28,187,0]],.36,.23);
   wood([[221,161,8],[249,170,7],[273,190,4],[302,192,0]],.37,.24,-1);
   if(p>.46)for(let i=0;i<39;i++){
    const a=rand(i)*TAU+t*.4,v=(rand(i+25)+t*(.11+.09*rand(i+5)))%1;
    const x=160+cos(a)*141,y=10+v*179;
    if(abs(x-160)<32&&y>58&&y<157)continue;
    const k=Math.min(1,(p-.46)*8,v*12,(1-v)*12);
    if(i%3===0){star(x,y,k*(2.1+sin(t*3+i)),'#f3ff89');continue}
    const d=k*(2+rand(i+11)*4)*cos(t*3+i);
    poly('#519636',x-d,y+2,x,y-k*3,x+d,y-2,x+1,y+k*3);
    line(x-d,y+2,x+d,y-2,1,'#c5f560');
   }
  }
 }
 if(core==='lava'){
  const surge=ease(ramp(.18,.56));
  if(!front){
   glow(160,146,180,'#fb3813',rise*.55);
   const lavaAlpha=ctx.globalAlpha;ctx.globalAlpha*=rise;
   if(rise)for(const s of sides){
    const x=160+s*89;
    glow(x,121,89,'#ff4b0d',rise*.6);
    // A molten spout arcs away from each vent.
    for(let i=0;i<12;i++){
     const v=rand(i+16*s),k=(t*(.57+.2*v)+rand(i+3))%1;
     const X=x+s*(v*95-32)*k,Y=152-4*k*(1-k)*surge*(54+v*44+pulse*53);
     if(!surge)continue;
     const w=(3+9*(1-k))*surge;
     const srcY=Y+(152-Y)*.24,srcX=X+(x-X)*.11;
     poly('#ec3516',X-w,Y+w,X,Y-w,X+w,Y+w,srcX,srcY+w);
     disc(X,Y,w*.69,'#ff9422');box(X-1,Y-2,3,4,'#ffea6c');
    }
    for(let j=0;j<12;j++){
     const d=rand(24+j)*70-35,h=rise*(25+j*1.7)*(1-abs(d)/59);
     const X=x+d,y=151-h;
     poly('#2b1e38',X-25,162,X-10,y+10,X-7,y,X+9,y+4,X+23,162);
     poly('#482637',X-24,161,X-10,y+10,X-7,y,X-2,y+18,X+6,161);
     line(X+1,y+6,X+5,y+15,2,'#c74020');
     line(X+5,y+15,X+1,y+20,1,'#ff9915');
     poly('#6f3543',X-10,y+10,X-7,y,X+9,y+4,X-1,y+12);
     line(X-7,y,X+9,y+4,2,'#fd4814');line(X-7,y,X-10,y+10,2,'#ffb121');
    }
    for(let i=0;i<17;i++){
     const v=rand(i+36),u=(t*.47+rand(i+31*s))%1;
     const X=x+s*u*(v*190-131),Y=138+u*22-4*u*(1-u)*(71+54*v+pulse*38)*surge;
     const size=(2+v*4)*surge;
     if(size<1)continue;
     glow(X,Y,size*3,'#fb5415',.8);disc(X,Y,size,'#ff5c10');
     disc(X,Y-size*.2,size*.84,'#49263a');box(X-size*.6,Y+1,size,1,'#ffcb3b');
    }
   }
   ctx.globalAlpha=lavaAlpha;
  }else{
   for(let i=-20;i<=20;i++){
    const x=160+i*8,j=rand(i+23),h=158+13*cos(i/13),angle=sin(6*i);
    if(rise>j*.46){
     box(x,h,7,2,'#ff5330');box(x,h,5,1,'#ffdf6d');
     if(i%3===0){
      line(x,h,x+angle*10,h+8,3,'#d54c21');
      line(x,h,x+angle*10,h+8,1,'#ffef7c');
      line(x+angle*10,h+8,x+angle*4,h+20*j+9,2,'#ff7826');
     }
    }
   }
   for(let i=0;i<70;i++){
    const x=rand(i)*320+5*sin(t*3+i),k=(rand(i+41)+t*(.35+rand(i+92)*.34))%1;
    if(abs(x-160)>32&&rise>k)box(x,167-k*141,1+i%2,(1-k)*4,i%2?'#ff7319':'#ffef86');
   }
  }
 }
 if(core==='poison'){
  const bloom=ease(ramp(.21,.59));
  if(!front){
   glow(160,95,142,'#92cf12',rise*.47);
   if(bloom)for(const s of sides){
    for(let i=0;i<35;i++){
     const u=i/34;
     if(u>bloom)break;
     const x=160+s*(81-52*u*u+sin(12*u-t*2.2)*18),y=153-113*u;
     const r=(19+7*sin(18*u+t*2.2))*(1-.45*u);
     disc(x,y,r,'#34673895');disc(x+s*3,y-3,r*.77,'#77b624a6');
     disc(x+s*3,y-6,r*.47,'#c5f63087');
    }
   }
   // Hand-cut skull at the head of the billowing venom cloud.
   if(bloom){
    const size=2*bloom+pulse*.43,X=160,Y=41+sin(t*2.8)*3;
    glow(X,Y,52*bloom,'#ceff33',.88);
    const rows=[
     '.....GGGGGGGG.....','...GGWWWWWWWWGG...','..GWWWWWWWWWWWWG..',
     '.GWWWWWWWWWWWWWWG.','.GWWWWWWWWWWWWWWG.','GWWWWWWWWWWWWWWWWG',
     'GWWWWWWWWWWWWWWWWG','GWWKKWWWWWWWWKKWWG','GWWKKKKKWWKKKKKWWG',
     'GWWKKKKKWWKKKKKWWG','.GWGKKKWWWWKKKGWG.','.GWWWWWWKKWWWWWWG.',
     '..GGWWWWKKWWWWGG..','....GWWWWWWWWG....','....GWWGWWGWWG....',
     '....GWWGWWGWWG....','.....GG.GG.GG.....'
    ];
    const colors={G:'#a8e637',W:'#ebffb2',K:'#282135'};
    rows.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(colors[row[i]])box(X+(i-9)*size,Y+(j-8)*size,Math.ceil(size),Math.ceil(size),colors[row[i]])});
    for(const s of sides)box(X+s*4*size-1,Y+2*size,3,2,'#ee76ef');
   }
  }
  for(let i=front?1:0;i<40;i+=2){
   const v=rand(i+68),s=i%4<2?-1:1,k=(rand(i+184)+t*(.23+v*.18))%1;
   const x=160+s*(38+v*103+sin(t*2+i)*9),y=167-k*(front?97:165);
   const r=(4+rand(i+33)*8)*Math.min(1,8*k)*rise;
   if(r<1.5)continue;
   if(k>.88){
    const fade=ctx.globalAlpha;ctx.globalAlpha*=clamp((1-k)/.12);
    for(let j=0;j<6;j++)box(x+cos(j*TAU/6)*(k-.86)*r*14,y+sin(j*TAU/6)*(k-.86)*r*14,2,2,'#d5fa7a');
    ctx.globalAlpha=fade;continue;
   }
   disc(x,y,r,'#c6fc55');disc(x,y,r-1,'#397431');
   disc(x,y+1,r*.63,'#8aca35');box(x-r*.56,y-r*.42,Math.ceil(r*.5),2,'#fffff0');
  }
 }
 ctx.restore();
}
