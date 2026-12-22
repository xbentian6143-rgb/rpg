// Render to the same integer grid as the clothes. The avatar caches the
// packed paths by aura ID. Only independent glints and wisps move.
const giftalePixelAura=(()=>{
 const groups={elements:['fire','water','wind','earth'],forces:['ice','light','dark','blast','lava'],nature:['plant','poison','crystal','magnet','sound'],cosmos:['gravity','time','space','life','void']};
 function draw(id){
  const layers={base:pixelBrush(),float:pixelBrush(),flicker:pixelBrush(),spark:pixelBrush()};
  let active=layers.base;
  const b={mix:active.mix,ramp:active.ramp,layer:name=>{active=layers[name]}};
  for(const fn of ['p','r','line','poly','stamp'])b[fn]=(...args)=>active[fn](...args);
  const m=giftaleAuraMeta(id)||endgameAuraData.find(a=>a.id===id)||{};
  const {key,tier}=m;
  if(key==='thunder')drawThunderAura(b,tier);
  else if(groups.elements.includes(key))drawElementAura(b,key,tier);
  else if(groups.forces.includes(key))drawForceAura(b,key,tier);
  else if(groups.nature.includes(key))drawNatureAura(b,key,tier);
  else if(groups.cosmos.includes(key))drawCosmosAura(b,key,tier);
  else drawRewardAura(b,id,m);
  return layers;
 }
 function render(id,pack){
  const layers=draw(id),still=pixelBrush(),moving=pixelBrush();
  let art='';
  const meta=giftaleAuraMeta(id);
  const glow=meta?.color||endgameAuraData.find(a=>a.id===id)?.light||'#ffe795';
  for(const [name,brush] of Object.entries(layers)){
   if(!brush.cells.size)continue;
   const radiance=name==='float'?moving:still;
   if(name!=='spark')for(const k of brush.cells.keys()){
    for(const offset of [-1,1,-128,128])radiance.cells.set(k+offset,glow);
   }
   const svg=pack(brush).svg;
   art+=name==='base'?svg:'<g class="pixel-aura-'+name+'">'+svg+'</g>';
  }
  for(const {cells} of [layers.base,layers.flicker,layers.spark]){
   for(const k of cells.keys())still.cells.delete(k);
  }
  for(const k of layers.float.cells.keys())moving.cells.delete(k);
  if(meta?.key==='thunder')art='<g class="thunder-aura">'+art+'</g>';
  const halo=(brush,cls)=>brush.cells.size?'<g opacity=".16"'+cls+'>'+pack(brush).svg+'</g>':'';
  return halo(still,'')+halo(moving,' class="pixel-aura-float"')+art;
 }

// Gold lightning on an amber bevel. Keep the silhouette permanently visible
// at party-icon scale. Only the smaller side discharges change brightness.
function drawThunderAura(b,tier){
 const deep='#46255f',edge='#b35610',amber='#f68a0a',gold='#ffc400',yellow='#ffe11a',lit='#fff45a';
 const arc=(flip,c,points)=>{
  const X=x=>flip?47-x:x;
  for(let i=2;i<points.length;i+=2){
   b.line(X(points[i-2]),points[i-1],X(points[i]),points[i+1],c);
  }
 };
 function bolt(flip,points){
  // Rasterize sharp, tapering facets once, then light each exposed edge.
  const shape=pixelBrush();
  shape.poly(yellow,...points);
  const hit=k=>shape.cells.has(k);
  for(const k of shape.cells.keys()){
   const x=k%128-32,y=Math.floor(k/128)-16;
   for(const d of [1,-1,128,-128])if(!hit(k+d)){
    const xx=(k+d)%128-32;
    b.p(flip?47-xx:xx,Math.floor((k+d)/128)-16,deep);
   }
   const rim=!hit(k+1)||!hit(k+128);
   let c=!hit(k-128)?lit:!hit(k-1)?gold:rim?amber:!hit(k-2)?lit:!hit(k+2)?gold:yellow;
   if(!hit(k+128)&&!hit(k+1)&&hit(k-128)&&hit(k-1))c=edge;
   if(!hit(k-1)&&!hit(k+1))c=yellow;
   b.p(flip?47-x:x,y,c);
  }
 }
 for(const flip of [false,true]){
  const branch=(points,color=yellow)=>{
   arc(flip,color===yellow?edge:'#4e48b6',points.map((n,i)=>i%2?n+1:n));
   arc(flip,color,points);
  };
  const shift=(points,y)=>points.map((v,i)=>i%2?v+y:v);
  const d=flip?3:0;
  b.layer('base');
  if(tier===1){
   bolt(flip,shift([1,17,6,14,-1,28,6,26,-5,45,0,31,-6,33],d));
   b.layer('flicker');
   branch(shift([-6,23,-3,17,-4,17,-1,12],d));
   b.layer('spark');
   branch(shift([0,46,5,39,4,43,8,41],d));
  }else{
   const h=flip?2:0;
   if(tier===3){
    bolt(flip,[21,-6,3,-2,8,0,-5,11,15,1,10,0]);
    bolt(flip,[-6,51,3,57,1,51,11,60,5,56,7,63]);
   }
   bolt(flip,shift([2,9,6,6,-2,22,6,18,-1,36,7,32,-3,54,2,38,-6,42,1,24,-6,27],h));
   b.layer('flicker');
   branch(shift([-6,18,-3,12,-5,13,0,6],h));
   branch(shift([1,29,6,25,5,29,9,27],h));
   branch(shift([2,44,6,40,5,44,9,42],h));
   b.layer('spark');
   if(tier===2){
    branch([3,7,7,3,6,6,12,2]);
    branch([0,56,7,50,5,56,10,58]);
    branch([-4,29,-6,34,-4,32,-6,37],'#82cfff');
   }else{
    branch([-5,8,1,0,-1,0,10,-5],'#8fcfff');
    branch([10,3,14,3,13,5,20,2]);
    branch([-4,29,-6,34,-4,32,-6,37],'#8fcfff');
    branch([4,51,8,47,7,50,11,48]);
    branch([-5,56,-1,61,-1,59,6,65],'#8fcfff');
    branch([-2,49,-6,46,-5,50,-6,53]);
   }
  }
 }
 b.layer('base');
}

function drawElementAura(b,key,tier){
 const inks={
  fire:['#98233e','#dd3035','#ff6b25','#ffb62c','#ffea76','#ffffdb'],
  water:['#2440a1','#2065ce','#229aec','#42d9fa','#99f9ff','#f3ffff'],
  wind:['#166460','#19906b','#36ca85','#88ed96','#dcffae','#faffea'],
  earth:['#66364a','#9c4936','#d47a38','#ffa83c','#ffda78','#fff9c5'],
 }[key];
 const [D,S,M,L,H,W]=inks,grand=tier===3;
 for(const flip of [false,true]){
  const X=x=>flip?47-x:x;
  const dot=(x,y,c)=>b.p(X(x),y,c);
  const line=(c,x,y,u,v)=>b.line(X(x),y,X(u),v,c);
  const poly=(c,...a)=>b.poly(c,...a.map((v,i)=>i%2?v:X(v)));
  const stamp=(x,y,data)=>{
   const rows=data.split('/');
   if(flip)b.stamp(X(x+rows[0].length-1),y,rows.map(r=>[...r].reverse().join('')).join('/'),inks);
   else b.stamp(x,y,data,inks);
  };
  // Each vertex carries the radius of the stroke. Keep the cores continuous
  // while tapering the tips of each wave and gust.
  function ribbon(path,colors){
   colors.forEach((c,i)=>{
    for(let j=1;j<path.length;j++){
     const [x,y,r]=path[j-1],[u,v,s]=path[j],n=Math.max(Math.abs(x-u),Math.abs(y-v));
     for(let k=0;k<=n;k++){
      const t=k/n,cx=Math.round(x+(u-x)*t),cy=Math.round(y+(v-y)*t),w=Math.round(r+(s-r)*t)-i;
      for(let h=-w;h<=w;h++){
       const m=Math.round(Math.sqrt(w*w-h*h));
       b.r(X(cx)-m,cy+h,2*m+1,1,c);
      }
     }
    }
   });
  }
  b.layer('base');
  const drift=flip?3:0;
  if(key==='fire'){
   if(tier>1){
    // Outer tongue, red border, orange body, yellow fork, hot core.
    poly(D,12,62,4,59,-2,53,-5,45,-4,35,0,42,0,34,-3,27,-2,20,2,14,1,21,5,28,8,24,8,38,12,48,18,57);
    poly(S,13,61,5,58,-1,52,-4,45,-4,39,2,45,1,34,-2,27,-1,21,1,18,1,23,5,30,8,27,7,38,12,49);
    poly(M,14,60,5,57,-1,51,-3,43,3,48,3,34,0,27,0,23,6,33,7,30,7,43,14,54);
    poly(L,14,60,5,56,0,51,-1,47,4,51,5,43,3,36,7,42,9,49);
    poly(H,14,59,5,55,2,51,6,53,7,46,10,52);
    b.layer('flicker');
    poly(W,13,58,7,55,8,51);
    line(H,1,27,3,31);
    if(grand){
     b.layer('base');
     poly(D,3,35,-2,30,-6,19,-5,7,-2,12,0,6,8,-4,6,4,10,12,5,20,8,30);
     poly(S,2,33,-2,27,-5,18,-5,10,-2,15,1,6,7,-2,5,5,9,12,4,20,6,29);
     poly(M,1,31,-3,23,-4,15,-1,18,2,7,5,3,4,8,7,12,3,20,5,29);
     poly(L,2,30,-2,22,0,23,2,11,5,9,4,15,2,19);
     poly(H,1,26,0,21,3,14);
     b.layer('flicker');
     line(W,1,22,2,18);
     stamp(9,-5,'....1./...12./..1231/.12321/12332./1322../12..../1.....');
    }
   }
   b.layer('float');
   const flame='.....1.../....12.../...123.../...1232../..123321./..123321./1.123421./121234321/122345321/123453321/.1345431./.1234321./..12221../...111...';
   stamp(tier===1?0:-5,(tier===1?32:grand?27:9)+drift,flame);
   if(tier===1)stamp(1,15+drift,'..2./.23./.342/1341/121./.1..');
   b.layer('spark');
   for(const [x,y] of [[1,29],[5,11],[6,50],[-2,38],[-3,7],[-4,56],[10,2],[15,-2]].slice(0,2+tier*2)){
    dot(x,y-drift,M);dot(x,y+1-drift,H);
   }
  }
  if(key==='water'){
   const wave=(x,y)=>stamp(x,y,'....34555..../..345555543../.34543345553./.45322223553./3542211123543/453211.135543/54211..15543./5321....343../4321........./33221......../233221......./1233221....../.123332211.../..11223333211/....112222211');
   if(grand){
    ribbon([[9,36,1],[1,30,3],[-3,24,3],[-4,18,2],[-1,12,1],[6,8,0]],[D,S,M,L]);
    wave(-4,5);
    ribbon([[2,26,0],[0,23,1],[-1,20,1],[0,15,0]],[L,H]);
    ribbon([[1,7,0],[5,3,1],[10,1,1],[16,0,0]],[M,H]);
   }
   if(tier>=2){
    ribbon([[21,62,0],[10,60,2],[3,57,3],[-2,51,4],[-3,43,3],[-2,39,2],[3,35,1]],[D,S,M,L,H]);
    ribbon([[19,63,0],[10,63,1],[3,61,1],[-3,57,0]],[M,H]);
    ribbon([[0,46,0],[1,51,1],[6,56,1],[12,58,0]],[H,W]);
    wave(-5,30+drift);
    b.layer('flicker');
    stamp(-5,48,'..55.../45543../.34354./...3455/....345');
   }else wave(-2,29+drift);
   b.layer('float');
   for(const [x,y] of [[1,17],[4,48],[-5,22],[6,25],[-4,5],[9,-4]].slice(0,2*tier)){
    stamp(x,y+drift,'..3../.452./45231/43241/.321.');
   }
   b.layer('spark');
   for(const [x,y] of [[4,12],[-2,26],[8,53],[-2,14],[-5,34],[4,5],[15,-1]].slice(0,1+tier*2)){
    dot(x,y,H);dot(x+1,y-1,W);
   }
  }
  if(key==='wind'){
   const gust=(x,y)=>stamp(x,y,'....12344..../..12345554.../.13453..354../.2453....35../1345...2435../1453...3543../1453....23.../1354........./12354......../.123544....../..1234555432./....122333321');
   const y=flip?21:32;
   if(grand){
    // Three feathered blades lift away from the vortex.
    poly(D,10,36,0,25,-5,13,-6,1,0,10,6,14,2,5,2,-5,7,2,15,7);
    poly(S,9,33,0,23,-4,12,-5,4,0,11,8,17,3,5,3,-2,8,5,14,8);
    poly(M,9,30,0,20,-4,8,1,14,7,17,4,8,4,2,8,8,13,11);
    poly(L,9,28,0,18,-3,10,0,15,6,19);
    poly(H,10,24,2,17,-2,10,2,15,7,18);
    line(W,-2,10,1,15);
    ribbon([[4,1,0],[8,8,1],[14,12,0]],[H,W]);
    ribbon([[-6,15,0],[-3,23,1],[7,33,2],[13,35,0]],[S,L,W]);
   }
   if(tier>=2){
    const d=flip?-7:3;
    ribbon([[21,57+d,0],[10,52+d,1],[-1,43+d,2],[-4,37+d,2],[-3,32+d,1],[4,27+d,0]],[D,S,M]);
    ribbon([[-6,35+d,0],[-3,44+d,1],[5,51+d,2],[15,55+d,0]],[M,H,W]);
    ribbon([[-6,47+d,0],[0,53+d,1],[10,57+d,0]],[L,W]);
    gust(-5,27+d);
    ribbon([[1,58,0],[8,60,1],[19,59,0]],[M,H]);
   }else gust(-2,y);
   b.layer('float');
   for(const [x,h] of [[0,y-11],[1,y+14],[-5,15],[2,3],[11,-5],[-6,25]].slice(0,2*tier)){
    stamp(x,h,'....12/.12342/23543./1531../11....');
   }
   b.layer('spark');
   for(const [x,h] of [[-3,24],[5,51],[5,15],[-4,32],[2,-2],[7,59]].slice(0,tier*2)){
    dot(x,h,H);dot(x+1,h-1,W);
   }
  }
  if(key==='earth'){
   const shard=(x,y,w,h)=>{
    const a=x+w,z=x-w,m=y+Math.floor(h*.4),v=y+h;
    poly(D,x,y,a,m,a-1,v-4,x,v,z+1,v-4,z,m);
    poly(S,x,y+2,a-1,m,a-2,v-5,x,v-2,z+2,v-5,z+1,m);
    poly(M,z+1,m,x,y+2,x,v-2,z+2,v-5);
    poly(L,x,y+2,a-1,m,x,m+2,z+1,m);
    poly(H,x,y+2,x,m+2,z+1,m);
    line(L,x,m+2,x,v-4);
    line(W,z+1,m,x,m+2);
    if(w>4)line(H,x+2,m+4,x+2,m+7);
   };
   if(tier>=2){
    shard(3,grand?19:32,6,grand?43:30);
    shard(-3,41,4,17);
    shard(9,44,4,19);
    if(grand){
     shard(-3,15,4,23);
     shard(5,1,5,19);
     shard(15,54,4,10);
    }
   }else shard(3,33+drift,4,17);
   b.layer('float');
   for(const [x,y] of [[1,20],[6,52],[-4,30],[4,11],[-5,5],[12,-4]].slice(0,2*tier)){
    stamp(x,y,'..34./.3542/24321/1321./.11..');
   }
   b.layer('spark');
   for(const [x,y] of [[2,31],[3,14],[0,53],[-5,24],[3,3],[10,20]].slice(0,tier*2)){
    stamp(x,y,'.4./454/.4.');
   }
  }
 }
 b.layer('base');
}

// Behind the silhouette, mirrored on the half pixel between x23 and x24.
function drawForceAura(b,key,tier){
 const ramps={
  ice:['#203e83','#2965ae','#459fea','#66dbff','#bcf6ff','#f8ffff'],
  light:['#874324','#bb6625','#efa62f','#ffdb58','#fff2a4','#fffff1'],
  dark:['#190f37','#321958','#582992','#873ac7','#d470ff','#ffe0ff'],
  blast:['#812536','#c43822','#ff6b1b','#ffae1d','#fff168','#ffffee'],
  lava:['#271a32','#49303c','#842b21','#f34317','#ff9b20','#fff198']
 };
 const c=ramps[key];
 if(!c)return false;
 const hi=tier===3,mid=tier>=2;
 const layer=name=>b.layer(name);
 function star(x,y,size=2){
  b.line(x-size,y,x+size,y,c[3]);b.line(x,y-size-1,x,y+size+1,c[3]);
  b.line(x,y-1,x,y+1,c[4]);b.p(x,y,c[5]);
 }
 for(let right=0;right<2;right++){
  const X=x=>right?47-x:x;
  const P=(i,...v)=>b.poly(c[i],...v.map((x,k)=>k%2?x:X(x)));
  const L=(i,x,y,u,v)=>b.line(X(x),y,X(u),v,c[i]);
  const dot=(i,x,y)=>b.p(X(x),y,c[i]);
  const flash=(x,y,d)=>star(X(x),y,d);
  layer('base');
  if(key==='light'){
   // Each flight feather has a warm lower vane and a bright central shaft.
   function feather(x,y,tx,ty,w){
    P(0,x,y,x+1,y+w,tx,ty+4,tx+3,ty-2,x+w,y+4);
    P(2,x+1,y+2,x+2,y+w,tx,ty+3,tx+2,ty-2,x+w,y+5);
    P(3,x+1,y+2,x+2,y+w-2,tx,ty+1,tx+1,ty-2,x+w,y+5);
    P(4,x+1,y+2,x+w,y+5,tx+1,ty-2,tx,ty);
    L(5,x+2,y+4,tx,ty);
   }
   if(hi){
    feather(-6,0,12,32,7);feather(-7,9,10,34,7);
    feather(-7,18,9,37,7);feather(-6,27,10,39,6);
    feather(-5,36,11,41,5);
    P(1,1,19,6,27,13,30,12,39,5,35,1,28);
    feather(0,16,10,31,5);feather(0,24,11,35,5);feather(1,31,11,38,4);
    P(0,-6,58,0,50,10,44,9,51,1,57);
    P(2,-5,57,1,50,9,45,8,50,0,56);
    P(4,-4,56,2,50,8,47,4,52);L(5,-3,55,6,49);
    P(1,-3,52,0,46,13,38,9,46,3,50);
    P(3,-2,51,1,46,12,39,7,46);L(5,0,49,8,42);
    P(2,2,56,4,51,12,44,8,52);L(4,3,54,10,47);
   }else if(mid){
    feather(-4,14,11,35,6);feather(-5,22,12,38,6);
    feather(-4,30,12,40,6);feather(-2,38,12,42,5);
    feather(2,25,12,35,5);feather(1,32,10,38,4);
   }else{
    feather(0,25,11,37,5);feather(-1,32,11,40,5);feather(1,39,10,43,4);
   }
   layer('flicker');
   if(mid){
    const h=hi?19:15;
    for(let dx=0;dx<=h;dx++){
     const dy=Math.round(3*Math.sqrt(1-dx*dx/(h*h)));
     const x=23-dx;
     L(2,x,-2-dy,x,-1-dy);dot(5,x,-2-dy);dot(3,x,-2+dy);
    }
    L(4,23-h,-3,23-h,-1);
   }
   layer('spark');flash(4,mid?13:19,2);flash(-2,hi?61:52,1);
   if(hi){flash(9,1,2);flash(1,28,1);flash(6,57,1)}
  }else if(key==='dark'){
   // Forked black horns and scalloped, purple wing membranes.
   const sy=hi?5:mid?15:25,dx=hi?-6:mid?-4:0;
   const wing=(i,...p)=>P(i,...p.map((q,k)=>k%2?sy+Math.round(q*(hi?1:mid ? .78 : .55)):dx+Math.round(q*(hi?1:mid ? .88 : .7))));
   wing(0,20,31,11,17,7,10,6,0,3,4,1,12,0,25,2,36,0,46,6,38,10,37,13,42,17,36,22,37);
   wing(1,18,31,8,14,5,6,2,14,1,25,3,36,2,42,6,37,11,36,13,40);
   wing(2,5,12,3,19,2,25,4,36,3,40,7,35,12,34,11,25);
   wing(3,4,21,3,27,5,35,8,32,8,27);
   wing(4,4,23,4,30,5,33,6,29);
   wing(0,5,11,6,24,12,37,10,26,15,30,19,31,12,24);
   wing(3,6,15,8,24,15,33,14,29);
   wing(4,4,8,6,3,5,12,3,19);
   wing(3,1,18,2,13,4,9,3,19,1,25);
   wing(2,6,11,11,18,18,26,16,29,9,21);
   wing(4,7,14,10,19,16,26,10,21);
   if(hi){
    P(0,10,12,4,4,3,-5,8,1,19,5,17,11);
    P(2,11,11,5,4,4,-3,8,3,16,6);L(4,5,0,9,5);
    P(0,10,46,5,51,-2,57,2,58,6,56,7,62,12,54);
    P(2,9,49,1,56,6,54,8,59);L(4,3,55,9,49);L(3,8,54,8,57);
   }
   layer('flicker');wing(5,4,10,5,7,5,10);
   layer('spark');flash(hi?1:2,hi?22:mid?10:17,1);
   if(mid){flash(-4,hi?55:48,1);flash(5,60,2)}
  }else if(key==='ice'){
   const spike=(x,y,u,v,w)=>{
    const j=y+Math.round((v-y)*.32),k=x+Math.round((u-x)*.32);
    P(0,x,y,k-w,j,u-w,v-4,u,v,u+w,v-5,k+w,j);
    P(2,x,y+2,k-w+1,j,u-w+1,v-5,u,v-1,u+w-1,v-5,k+w-1,j);
    P(3,x,y+2,k-w+1,j,u-w+1,v-5,u,v-2,k,j);
    P(4,x,y+2,k-w+1,j,k,j+2,k+w-1,j);
    L(5,x,y+2,k,j+2);L(4,k,j+2,u,v-4);
   };
   if(hi){spike(5,14,9,56,4);spike(-7,25,4,60,4)}
   else if(mid)spike(-4,30,6,58,4);
   spike(mid?1:2,mid?33:41,7,61,4);
   if(mid)spike(-6,45,3,60,3);
   spike(mid?-1:0,51,7,60,3);
   layer('float');
   function snow(x,y,r){
    for(const [i,w] of [[1,1],[4,0]]){
     for(let a=0;a<6;a++){
      const rad=a*Math.PI/3,dx=Math.sin(rad),dy=Math.cos(rad);
      const limb=(u,v,q,s)=>{
       for(let j=-w;j<=w;j++){
        L(i,u+j,v,q+j,s);if(w)L(i,u,v+j,q,s+j);
       }
      };
      const u=x+Math.round(dx*r*.55),v=y+Math.round(dy*r*.55);
      limb(x,y,x+Math.round(dx*r),y+Math.round(dy*r));
      for(const sign of [-1,1]){
       const l=rad+sign*1.06;
       limb(u,v,u+Math.round(Math.sin(l)*r*.38),v+Math.round(Math.cos(l)*r*.38));
      }
     }
    }
    P(3,x,y-2,x-2,y,x,y+2,x+2,y);dot(5,x,y);
   }
   snow(hi?1:mid?2:3,hi?10:mid?14:23,hi?8:mid?6:4);
   if(hi)snow(12,0,4);
   layer('spark');flash(-3,mid?26:35,1);flash(1,50,1);
   if(hi)flash(0,37,2);
  }else if(key==='lava'){
   function basalt(x,y,r){
    P(0,x-r,y-1,x-r+2,y-r,x+1,y-r,x+r,y-2,x+r-1,y+r-1,x,y+r,x-r,y+2);
    P(1,x-r+1,y-1,x-r+2,y-r+1,x+1,y-r+1,x+r-1,y-2,x,y+1);
    P(2,x-r+1,y,x-1,y+1,x+1,y+r-1,x-2,y+r-2);
    L(2,x-r+2,y-r+1,x,y-r+1);
    L(3,x-r+1,y,x,y+1);L(3,x,y+1,x+1,y-2);
    L(3,x+1,y-2,x+r-1,y-1);L(3,x,y+1,x+2,y+r-2);
    L(4,x-1,y+1,x+1,y-1);dot(5,x,y);
    if(r>4){L(3,x-r+1,y-1,x-r+2,y-r+2);L(4,x+1,y+2,x+2,y+r-2);L(4,x+1,y-2,x+3,y-2)}
   }
   if(mid){
    P(2,-4,59,1,47,-2,35,3,41,5,35,10,59);
    P(3,-3,58,2,48,0,40,6,48,9,59);
    P(4,0,57,3,49,7,58);
   }
   if(hi){
    P(2,0,48,-6,26,-3,29,-6,17,4,31,7,23,11,44);
    P(3,0,42,-3,28,2,34,5,29,8,43);
    P(4,3,42,0,31,6,39);
    L(4,0,30,1,35);L(3,-5,36,0,48);L(4,-3,41,0,48);
    basalt(4,36,5);
   }
   basalt(5,55,hi?7:6);if(mid)basalt(-2,59,5);
   layer('float');basalt(right?3:1,hi?20:mid?31:39,mid?5:4);
   if(hi)basalt(right?7:4,right?2:5,4);
   layer('flicker');L(4,0,55,4,56);dot(5,4,56);
   layer('spark');
   for(let i=0;i<tier*3;i++){
    const x=-5+(i*7+right*2)%12,y=45-(i*5+right*2);
    L(3,x,y,x+1,y+2);dot(5,x,y+1);
   }
  }else{
   // Radiating, tapered impact rays. Offset their timing and direction.
   const x=right?4:3,y=right?36:31;
   const rays=hi?[[-6,0],[3,10],[15,2],[9,25],[17,34],[12,54],[2,62],[-6,54],[-1,41],[-7,38],[-4,31],[-7,17]]:
    mid?[[-5,10],[4,19],[12,14],[10,27],[15,36],[7,51],[-3,55],[0,39],[-6,42],[-3,33],[-6,21]]:
    [[-3,20],[5,25],[12,20],[8,32],[11,40],[4,46],[-3,43],[0,36],[-5,32]];
   for(const [i,k] of [[0,1],[1,.87],[2,.74],[3,.62],[4,.45]]){
    const pts=[];
    for(let n=0;n<rays.length;n++){
     const [u,v]=rays[n], [a,d]=rays[(n+1)%rays.length];
     const ty=right?Math.round(4-v*.05):0;
     pts.push(Math.round(x+(u-x)*k),Math.round(y+(v+ty-y)*k),
      Math.round(x+((a+u)*.5-x)*k*.32),Math.round(y+((d+v)*.5-y)*k*.32));
    }
    P(i,...pts);
   }
   layer('flicker');P(5,x-3,y-5,x,y-1,x+3,y-6,x+2,y,x+5,y+1,x+1,y+2,x-1,y+7,x-1,y+2,x-5,y+1,x-2,y);
   layer('spark');flash(-3,hi?11:mid?15:17,1);flash(-2,hi?61:mid?58:49,1);
   if(hi){flash(9,-2,2);L(2,5,7,10,-3);L(4,5,7,8,0);L(2,-6,62,0,49)}
   if(mid){
    layer('float');
    for(const [u,v,z] of (hi?[[2,4,2],[-5,15,1],[-4,46,2],[6,60,2],[7,14,1]]:[[-3,20,1],[1,12,1],[4,52,2]])){
     P(1,u,v-z,u-z,v+1,u,v+z,u+z,v-1);
     L(3,u-1,v+1,u+1,v-1);dot(4,u,v);
    }
   }
  }
 }
 layer('base');
 return true;
}

// Each side is drawn from the outside in, with independent accents and timing.
function drawNatureAura(b,key,tier){
 const full=tier===3,mid=tier>=2,white='#fffdea';
 for(const right of [false,true]){
  const X=x=>right?47-x:x,layer=b.layer;
  const plot=(x,y,c)=>b.p(X(x),y,c);
  const shape=(c,...pts)=>b.poly(c,...pts.map((n,i)=>i%2?n:X(n)));
  function trace(c,...pts){
   for(let i=2;i<pts.length;i+=2)b.line(X(pts[i-2]),pts[i-1],X(pts[i]),pts[i+1],c);
  }
  function mark(x,y,pattern,pal){
   const rows=pattern.split('/'),width=Math.max(...rows.map(r=>r.length));
   const mirrored=rows.map(r=>[...r.padEnd(width,'.')].reverse().join('')).join('/');
   b.stamp(right?48-x-width:x,y,right?mirrored:pattern,pal);
  }
  function glitter(x,y,color){
   layer('spark');
   mark(x-2,y-2,'..a../..b../abWba/..b../..a..',{a:color,b:'#fff3c9',W:'#ffffff'});
  }
  layer('base');
  if(key==='plant'){
   const g={d:'#164839',s:'#25804a',m:'#57bb4c',a:'#a7eb58',b:'#eeffab',r:'#bd4660',p:'#ff8391',w:'#fff3d5',y:'#ffc646'};
   const leaf=(x,y,flip=false)=>{
    const pic='aaamms./.babmms/.mabams/..smasd/...ssam/.....sd';
    mark(x,y,flip?pic.split('/').map(l=>[...l].reverse().join('')).join('/'):pic,g);
   };
   const flower=(x,y)=>mark(x,y,'...rpr.../.r.pwp.r./pwpwwwpwp/rpwyyywpr/.rwybywr./.pwyaywp./pwppwppwp/.rr.w.rr./....p....',g);
   const stem=(c,n)=>trace(c,15+n,61,9+n,58,2+n,51,1+n,47,5+n,39,6+n,35,2+n,31,
     ...(mid?[-1+n,25,0+n,19,4+n,16,7+n,16,8+n,19,5+n,21,4+n,19]:[]));
   stem(g.d,1);stem(g.s,0);stem(g.a,-1);
   leaf(-5,43);leaf(3,47,true);leaf(-1,31);leaf(2,53);
   if(mid){leaf(-6,19);leaf(1,21,true);flower(-2,right?39:33);}
   if(full){
    trace(g.s,0,22,-3,15,0,9,7,4,14,2,19,-2,22,-2);
    trace(g.a,-1,22,-4,15,-1,9,6,4,13,2,18,-2,21,-3);
    leaf(-5,4);leaf(6,-4,true);leaf(3,6,true);
    flower(-4,9);flower(5,53);leaf(9,56);
   }
   layer('float');
   mark(-5,right?29:35,'....aa/..aabm/.mabs./.ssd../d.....',g);
   if(mid)mark(1,right?3:1,'aaa./.bam/..ms/...s',g);
   glitter(0,right?53:39,g.a);if(mid)glitter(-2,right?10:29,g.b);
  }
  if(key==='poison'){
   const v={d:'#46245c',s:'#6d3985',m:'#ac59ba',a:'#657c2c',b:'#a6da31',c:'#deff69',w:'#ffffdf',g:'#406431'};
   const bubble=(x,y,size)=>mark(x,y,[
     '.c./cwg/.g.',
     '.abb./bwcag/bcams/baasg/.ggg.',
     '..abbba../.bcwwcba./bcwwcaasg/bwwcaassg/bcbaassmg/bbaassmmg/gaassmmbg/.gabbcbg./..ggggg..',
     '...abbbbba.../..bcwwwwcba../.bcwwccbbcba./bcwwcbbaaggbg/bwwcbassssggg/bccaassssmmsg/bbaassssmmmsg/baassmmmmmmag/gassmmsssmabg/gassmaaaabccg/.gaabcbcccag./..gabbbbagg../...ggggggg...'
   ][size],v);
   const cloud=(x,y)=>mark(x,y,'....ddd...../...dmsdd..../..dms..d..../..dssdd...../...dsmsdd.../....dsmmsd../..ddssmmssd./.dmsmmmsdsd./dsmmsddsssdd/dssmsdssmsdd/.dsssmmmsdd./..ddsssdd.../....ddd.....',v);
   if(mid){cloud(-4,41);cloud(1,49);cloud(-5,right?14:18);}
   if(full){cloud(-5,27);cloud(-4,6);cloud(6,-3);cloud(7,51);}
   layer('flicker');
   if(mid)trace(v.b,-4,48,-4,43,0,40,0,35,-3,32,-3,26,1,23);
   if(full)trace(v.c,-3,47,-2,44,3,41,4,35,0,31,0,27,5,23);
   layer('float');
   bubble(-1,right?34:41,2);bubble(4,right?47:28,1);bubble(-3,right?27:22,0);
   bubble(5,right?19:53,0);
   if(mid){bubble(-4,right?14:19,2);bubble(-4,53,1);bubble(5,9,1);bubble(-6,31,0);}
   if(full){bubble(-6,right?39:27,3);bubble(-3,right?1:5,2);bubble(9,-5,1);bubble(2,57,2);}
   layer('spark');bubble(-4,36,0);if(mid)bubble(0,11,0);
  }
  if(key==='crystal'){
   const ink='#572e85',violet='#9247c1',pink='#ed78e6',rose='#ffa9eb',ice='#f6e3ff';
   function prism(x,y,r,h,lean){
    const tx=x+lean,m=y+Math.round(h*.35),bot=y+h,lo=bot-Math.ceil(h*.22);
    shape(ink,tx,y-1,x+r+1,m,x+r,lo,x,bot+1,x-r,lo,x-r-1,m);
    shape(violet,tx,y,x+r,m,x+r-1,lo,x,bot,x-r+1,lo,x-r,m);
    shape(pink,tx,y,x,m+2,x,bot-1,x-r+1,lo,x-r,m);
    shape(ice,tx,y,x-r,m,x,m+1);shape(rose,tx,y,x,m+1,x+r,m);
    shape('#bd62e4',x,m+2,x+r,m,x+1,lo+2);
    trace(white,tx,y,x,m+1,x-r,m);trace(rose,x-r,m+1,x-r+1,lo,x,bot-1);
    trace('#fbcafa',x,m+1,x,lo);
    plot(x,m,white);
   }
   if(mid){prism(6,31,5,25,2);prism(5,45,4,14,3);}
   if(full){prism(0,25,5,24,-5);prism(5,10,5,23,0);prism(11,47,4,14,3);}
   layer('float');prism(1,right?28:33,3,15,-2);prism(5,right?48:23,2,8,0);
   if(mid){prism(-1,right?16:13,3,12,-1);prism(-3,45,2,10,0);}
   if(full){prism(4,-3,4,15,3);prism(-3,4,2,8,-1);prism(14,-5,2,8,2);}
   glitter(0,right?34:38,'#ffb4ed');if(mid)glitter(1,17,'#fbacee');if(full)glitter(5,3,ice);
  }
  if(key==='magnet'){
   const m=right?{d:'#283376',s:'#4362d8',m:'#32aaff',a:'#7be9ff',w:'#e6ffff'}:
     {d:'#7d284e',s:'#cd3056',m:'#ff5761',a:'#ffa085',w:'#fffae6'};
   const pole=(x,y)=>mark(x,y,
    '..ddddd../.dammmsd./dammmmmsd/dammmmmmd/dwwwwwwwd/dmmmmmsmd/dmmsmsssd/.dsssssd./..ddddd..',m);
   const field=(c,n)=>trace(c,11,60+n,5,55+n,1-n,47,-1-n,38,-1-n,24,2-n,16,8,8-n,16,5-n);
   if(mid){field(m.s,2);field(m.a,1);}
   if(full){field(m.m,5);field(m.w,4);trace(m.m,11,65,20,65,23,64);trace(m.w,11,64,18,64,23,63);trace(m.m,-6,20,-5,10,0,4,7,0,14,-3,23,-5);}
   layer('flicker');
   trace(m.m,6,47,2,40,0,31,2,23,6,18);
   trace(m.a,7,44,4,39,2,31,4,24,7,20);
   if(mid)trace(m.w,8,51,4,43,3,40,5,34,1,31,5,27,4,23,8,18);
   if(full){trace(m.w,1,4,5,2,12,0,19,-3,23,-3);trace(m.a,4,53,12,60,20,63,23,63);}
   layer('float');
   pole(-3,27);
   if(!right){b.r(1,28,1,7,m.w);}
   if(full){
    mark(-3,8,'...dd.../..damd../.dawmsd./dawmmsmd/.dmmssd./..dssd../...dd...',m);
    mark(0,48,'...dd.../..damd../.dawmsd./dawmmsmd/.dmmssd./..dssd../...dd...',m);
   }
   layer('spark');mark(-2,21,'...a../..awa./.awwwa/..awa./...a..',m);
   if(mid)glitter(-2,43,m.a);if(full)glitter(0,4,m.w);
  }
  if(key==='sound'){
   const t={d:'#293673',s:'#205c93',m:'#28c2cb',a:'#78f0ed',w:'#f1fffd'};
   // Preserve the direction of each flag on both sides of the wearer.
   const note=(x,y)=>b.stamp(right?39-x:x,y,'...dd...../...dwa..../...dwwa.../...damaa../...damamd./...dam.smd/...dam..md/...dam..s./.dddam.d../dawwams.../dammmmd.../dmmmssd.../.ssssd....',t);
   function staff(y,n){
    for(let i=0;i<n;i++){
     let last;
     for(let x=-6;x<=15;x++){
      const v=Math.round(y+i*2+(right?-1:1)*4*Math.sin((x+5)/5));
      if(last!=null)trace(i===2?t.a:i%2?t.s:t.m,x-1,last,x,v);
      last=v;
     }
    }
   }
   if(mid)staff(right?42:36,5);
   if(full){
    staff(right?12:6,5);
    for(let i=0;i<7;i++){
     const x=-5+2*i,h=[2,5,8,11,6,8,4][i];
     for(let j=0;j<h;j++)plot(x,55-j,j===h-1?t.w:j>5?t.a:j>2?t.m:t.s);
    }
   }
   layer('float');note(-2,right?21:29);
   if(mid)note(0,right?37:11);
   if(full){
    mark(-5,right?3:18,'......ddddd/...dddwwaad/.ddwwaaammd/.daammsddmd/.dmddd..dmd/.dm.....dmd/.dm.....dmd/.dm...dddmd/.dm..daawmd/.dm..dammmd/ddm...dssd./awmd......./mmmd......./ssd........',t);
    note(7,-5);
   }
   glitter(0,right?40:24,t.a);if(mid)glitter(-3,right?15:47,t.m);if(full)glitter(2,3,t.a);
  }
 }
 b.layer('base');
}

function drawCosmosAura(b,key,tier){
 const inks={
  gravity:['#34185c','#6326a9','#9b48ed','#cd87ff','#edc0ff','#fff5ff'],
  time:['#763451','#ba5a39','#f39b32','#ffce50','#ffed95','#fffde3','#53ebe0'],
  space:['#212573','#403fc1','#327df0','#25ccff','#89fbff','#f5ffff','#ce80ff'],
  life:['#0c594b','#079664','#2bd78a','#87f99c','#ddff9d','#faffec','#ffac90','#fff8bb','#53ffed','#00b7af'],
  void:['#080719','#271535','#602060','#b93394','#ff69bc','#ffdcf6']
 }[key];
 const [D,S,M,L,H,W]=inks, high=tier>1, grand=tier===3;
 // The long arcs are sampled on the sprite grid, including their terminal highlights.
 function arc(c,x,y,rx,ry,slope=0,from=0,to=1){
  let old;
  const n=Math.ceil(Math.max(rx,ry)*7*(to-from));
  for(let i=0;i<=n;i++){
   const a=(from+(to-from)*i/n)*Math.PI*2,dx=rx*Math.cos(a);
   const pos=[Math.round(x+dx),Math.round(y+ry*Math.sin(a)+dx*slope)];
   if(old)b.line(...old,...pos,c);
   old=pos;
  }
 }
 function spark(x,y,large){
  b.stamp(x-(large?2:1),y-(large?3:1),large?'..2../..3../.343./24542/.343./..3../..2..':'.3./353/.3.',inks);
 }
 b.layer('base');
 if(key==='gravity'){
  // Two intersecting currents and, at full strength, a polar orbit.
  if(grand){
   arc(S,23.5,29,24,33,.25);
   arc(L,23.5,29,24,32,.25,.38,.84);
   arc(H,23.5,29,24,32,.25,-.13,.24);
   arc(M,23.5,29,27,34,.25,.02,.27);
  }
  function orbit(y,w,h,s){
   for(let d=2;d>=-1;d--)arc([S,L,M,D][d+1],23.5,y+d,w,h,s);
   for(const a of [.0,.51])arc(W,23.5,y,w,h,s,a,a+.105);
   arc(H,23.5,y-3,w-2,h,s,.42,.65);
   arc(M,23.5,y+4,w,h,s,-.09,.18);
  }
  if(high)orbit(28,grand?29:26,9,.59);
  orbit(high?33:43,grand?29:high?28:23,high?12:7,-.45);
  b.layer('float');
  const rock='..000../.04210./0432210/0322110/022110./.0100../..0....';
  if(high){
   b.stamp(-6,13,rock,inks);
   b.stamp(45,44,rock,inks);
   b.stamp(6,54,'.00./0420/0210/.00.',inks);
  }
  for(const [x,y] of [[1,high?36:44],[42,high?20:24]]){
   b.stamp(x,y,'.00./0420/0210/.00.',inks);
   b.stamp(x+1,y+8,'30/21',inks);
  }
  if(grand){
   for(const [x,y] of [[3,49],[44,8]]){
    b.stamp(x-5,y-5,'...33333.../..3454423../.344321123./.343100012./34100000012/32000000012/32000000123/.210001123./.322112243./..3322443../...33333...',inks);
    b.line(x-7,y+4,x+7,y-4,D);b.line(x-7,y+3,x+7,y-5,H);b.line(x-3,y+1,x+2,y-2,W);
   }
  }
  b.layer('spark');
  spark(6,high?24:32,high);spark(43,high?36:44,high);
  if(grand){spark(5,6,true);spark(42,56,true)}
 }else if(key==='time'){
  if(high){
   for(const [radius,color] of [[29,D],[28,M],[27,H],[26,S],[22,M],[21,S]])
    arc(color,23.5,29,radius,radius);
   for(let i=0;i<60;i++){
    const a=i*Math.PI/30;
    const xy=r=>[Math.round(23.5+r*Math.cos(a)),Math.round(29+r*Math.sin(a))];
    b.line(...xy(i%5?25:22),...xy(26),i%5?M:H);
    if(i%5===0)b.line(...xy(26),...xy(28),W);
    if(grand&&i%5===0){
     const [x,y]=xy(28);
     b.stamp(x-2,y-2,'..1../.131./13631/.131./..1..',inks);
    }
   }
   if(grand){
    b.stamp(13,-7,'2.........33.........2/13...2...3443...2...31/.13..13.346643.31..31./.243.133466664331.342./..243223465564322342../...2443234664323442.../....12342344324321..../.....111234432111.....',inks);
   }
  }
  function gear(x,y){
   b.stamp(x-6,y-6,'.....111...../.11..143..11./.14323432341./..344111443../..241.3.142../1431..3..1341/1433335333341/1321..3..1231/..231.3.132../..342111243../.13223432231./.11..122..11./.....111.....',inks);
   b.stamp(x-2,y-2,'.111./13631/16561/13631/.111.',inks);
  }
  if(grand){gear(1,13);gear(46,46)}
  b.layer('float');
  for(const [x,y] of [[3,high?44:38],[44,high?14:25]]){
   b.stamp(x-4,y-6,'111111111/344555443/.1.....1./.1366631./.1233321./..13331../...141.../..13631../.16.3.61./.1634361./.1334331./344555443/111111111',inks);
  }
  b.layer('spark');
  spark(5,high?31:25,high);spark(42,high?29:40,high);
  if(grand){spark(10,56,true);spark(37,2,true)}
 }else if(key==='space'){
  if(high){
   // A celestial gate with bevelled corners. The two halves point into the sky.
   for(const [d,c] of [[0,D],[1,M],[2,L],[3,S],[6,M]]){
    const x=-4+d,u=51-d,y=-5+d,v=63-d;
    const pts=[[x,y+19],[23,y],[24,y],[u,y+19],[u,v-19],[24,v],[23,v],[x,v-19],[x,y+19]];
    for(let i=1;i<pts.length;i++)b.line(...pts[i-1],...pts[i],c);
   }
   if(grand){
    arc(M,23.5,29,30,29);arc(L,23.5,29,29,30);
    arc(S,23.5,29,27,33);
    b.stamp(15,-7,"........5......../.......353......./......33533....../6....3235323....6/.66.322353223.66./..6633355533366../....424555424..../.....3245423...../......32423....../.......353......./........3........",inks);
   }
  }
  for(const flip of [false,true]){
   const X=x=>flip?47-x:x;
   const gem=(x,y,w,h,c)=>b.poly(c,X(x),y-h,X(x+w),y,X(x),y+h,X(x-w),y);
   const x=high?1:5,y=flip?high?23:29:high?36:43;
   const w=grand?8:high?6:4,h=grand?19:high?13:9;
   gem(x,y,w,h,D);gem(x,y,w-1,h-1,L);gem(x,y,w-2,h-3,D);
   if(high){
    gem(x,y,w-3,h-5,S);
    gem(x,y,w-4,h-7,D);
    b.line(X(x-w+1),y,X(x),y-h+1,H);
    b.line(X(x+w-1),y,X(x),y+h-1,H);
   }
   b.layer('flicker');
   b.line(X(x),y-h+4,X(x),y+h-4,M);
   spark(X(x),y,true);
   if(grand){
    const z=flip?50:10;
    gem(1,z,4,8,S);gem(1,z,3,7,L);gem(1,z,2,5,D);
    gem(1,z,1,3,W);gem(10,z,2,6,inks[6]);
   }
   b.layer('float');
   if(high){
    const z=flip?37:21;
    b.line(X(-5),z+5,X(8),z-8,S);
    b.line(X(-5),z+4,X(6),z-7,inks[6]);
    b.line(X(-4),z+3,X(1),z-2,W);
    spark(X(-4),z+3,true);
   }
   b.layer('spark');spark(X(6),flip?42:22,false);
   if(grand){spark(X(9),flip?57:3,true);spark(X(-4),flip?11:47,false)}
   b.layer('base');
  }
 }else if(key==='life'){
  for(const flip of [false,true]){
   const X=x=>flip?47-x:x;
   const stamp=(x,y,s)=>s.split('/').forEach((r,j)=>{for(let i=0;i<r.length;i++)if(r[i]!=='.')b.p(X(x+i),y+j,inks[r[i]])});
   const leaf=(x,y)=>stamp(x,y,'111../14311/13421/.1231/...11');
   const bud=(x,y)=>stamp(x-3,y-3,'..676../.67576./6777776/7754577/6777776/.67576./..676..');
   const butterfly=(x,y)=>stamp(x-6,y-5,'00.........00/0890.....0980/05890...09850/085890.098580/0985801085890/.09906060990./..008090800../.09860906890./.0860.0.0680./.090.....090./.0.........0.');
   const top=grand?8:high?21:34;
   b.layer('base');
   const pts=[[16,60],[9,58],[4,53],[2,46],[3,40],[6,33],[6,top]];
   if(high)pts.splice(6,1,[5,28],[1,21],[0,top+1],[4,top-3]);
   for(let i=1;i<pts.length;i++){
    const [x,y]=pts[i-1],[u,v]=pts[i];
    for(const [d,c] of [[-1,D],[0,M],[1,H]])b.line(X(x+d),y,X(u+d),v,c);
   }
   leaf(1,51);leaf(-2,40);
   stamp(4,44,'...11/..141/.1431/1231./111..');
   if(high){leaf(-2,27);stamp(4,33,'...11/..141/.1431/1231./111..')}
   if(grand){
    leaf(-5,14);leaf(0,5);leaf(6,0);
    b.line(X(4),6,X(16),-2,M);
    b.line(X(5),7,X(16),-1,H);
    bud(5,6);bud(15,-2);bud(4,47);
    stamp(-6,28,'1........./121......./13211...../143321..../1544431.../.1345431../.12334531./..1112341./.144310310/..132311../...12331../....1111..');
   }
   b.layer('float');
   if(high){butterfly(0,flip?49:18);bud(5,flip?22:54)}
   if(grand)butterfly(3,flip?12:41);
   else butterfly(2,flip?32:39);
   b.layer('spark');
   spark(X(2),flip?40:29,false);spark(X(8),flip?55:48,false);
   if(grand)spark(X(-3),flip?29:11,true);
  }
 }else if(key==='void'){
  for(const flip of [false,true]){
   const X=x=>flip?47-x:x;
   const Y=y=>flip?60-y:y;
   const blade=(c,...q)=>b.poly(c,...q.map((v,i)=>i%2?Y(v):X(v)));
   b.layer('base');
   if(grand){
    blade(M,-6,35,-4,6,0,13,11,-4,8,13,14,4,6,31,1,26);
    blade(D,-5,31,-4,9,0,16,10,-1,5,22,11,12,5,30,1,25);
    blade(H,-4,9,-2,19,6,7,-2,23);
    blade(S,-4,13,-2,21,-1,25,-4,29);
    blade(L,-6,53,-3,38,6,31,10,51,19,65,4,57,4,52,-1,44);
    blade(D,-5,48,-2,38,5,32,9,51,16,63,5,56,4,51,-1,42);
   }
   if(high){
    blade(L,7,3,5,23,12,17,4,47,-3,57,0,37,-5,41,-2,24);
    blade(D,6,7,4,26,10,21,3,46,-2,54,1,35,-4,39,-1,24);
    blade(S,5,11,3,23,-2,33,0,23);
    blade(H,6,6,0,22,-2,25);
    blade(M,-1,50,0,43,6,35);
   }
   b.layer('flicker');
   blade(H,9,22,7,36,11,32,4,50,4,39,0,44,2,32);
   blade(D,8,25,6,38,10,35,5,46,5,37,1,42,3,33);
   blade(M,4,32,7,28,5,34,2,39);
   blade(W,6,31,5,35,2,38);
   if(grand){
    blade(L,-7,32,0,27,11,28,5,33,-1,34);
    blade(D,-6,32,0,28,8,29,4,32,-1,33);
    blade(H,0,28,3,29,2,32,0,33,-1,31);
    b.line(X(1),Y(29),X(1),Y(31),D);
   }
   b.layer('float');
   for(const [x,y] of (grand?[[-4,1],[3,0],[-5,45],[7,56]]:high?[[-3,16],[0,10],[-4,44],[6,50]]:[[2,27],[8,45],[4,54]])){
    b.r(X(x)-1,Y(y)-1,3,3,M);b.r(X(x)-1,Y(y)-1,2,2,D);b.p(X(x+1),Y(y+1),H);
   }
   b.layer('spark');spark(X(2),Y(35),false);
   if(high)spark(X(4),Y(20),false);
  }
 }
 b.layer('base');
}

// The tower lights match the stones set into the corresponding helmets.
function drawRewardAura(b,id,m){
 const {p,stamp,line,layer}=b;
 const gold={d:'#673e40',s:'#b86734',m:'#e89d3e',l:'#ffd86d',w:'#fff6bd',x:'#fffef2',c:'#90edff',a:'#4775ab'};
 function star(x,y,large=false,C=gold){
  stamp(x-(large?4:2),y-(large?5:3),large?
   '....m..../....l..../....w..../...lwl.../..mwxml../mlwxxxwlm/..slxws../...mwl.../....l..../....m..../....s....':
   '..m../..l../.lwl./mwxwl/.mwl./..l../..s..',C);
 }
 function wink(x,y,C=gold){
  stamp(x-1,y-1,'.l./lxl/.m.',C);
 }
 if(id===24){
  layer('float');star(2,17);star(44,41);star(41,4);star(5,53);
  layer('spark');
  for(const [x,y] of [[-3,35],[48,22],[11,2],[12,42],[38,56]])wink(x,y);
  layer('flicker');
  for(const [x,y] of [[-1,25],[45,11],[41,32],[3,45],[1,10],[49,49]])p(x,y,gold.l);
 }else if(id===100){
  // A rising star, with a double broken arc of light.
  for(const side of [-1,1]){
   const X=x=>side===1?x:47-x;
   for(const [x,y,u,v] of [[1,46,-3,41],[-3,41,-5,33],[-5,33,-4,24],[-4,24,0,15],[0,15,7,8],[7,8,17,2],[17,2,23,0]]){
    line(X(x),y,X(u),v,gold.m);
    line(X(x+1),y,X(u+1),v,gold.w);
    if(y===41||y===24||y===8)line(X(x-2),y+1,X(u-2),v+1,gold.a);
   }
   for(let i=0;i<4;i++){
    const x=X(i*3+1),y=57-i*3;
    line(x,y,x,y-(i%2?10:5),gold.m);
    line(x,y,x,y-3,gold.w);
   }
   layer('float');
   star(X(2),14,true);star(X(0),45);
   layer('flicker');
   for(const [x,y] of [[-3,30],[8,55],[11,5]])stamp(X(x)-1,y-2,'.a./.c./cxc/.c./.a.',gold);
   layer('spark');wink(X(6),34);wink(X(4),4);wink(X(14),0);wink(X(11),62);
   layer('base');
  }
  star(24,-2,true);
 }else if(id===pioneerID){
  // Lanterns with warm glass, a wrought handle and trailing embers.
  const C={...gold,h:'#9c3b27',r:'#f06324',o:'#ffac38',v:'#fdffd9'};
  layer('float');
  for(const [x,y] of [[1,16],[45,31]]){
   stamp(x-5,y-9,'....sss..../...m...d.../...l...s.../....sms..../....mls..../...mlwms.../..mlwmmsd../.slwwllmms./..srrrrhd../..mlrrohs../..mloolrs../..mllwwos../..mlwvwls../..mlwlwos../.dlwwwlmms./..dsmlmsd../....smd..../.....m.....',C);
   layer('flicker');
   stamp(x-1,y,'..l/.wl/llw/wvw/lvl',C);
   layer('float');
  }
  layer('spark');
  for(const [x,y] of [[2,42],[43,8],[-3,4],[48,50],[11,3],[5,55],[40,58]])wink(x,y);
  layer('flicker');
  for(const [x,y] of [[-3,51],[50,16],[5,32],[46,55],[40,14],[6,49],[-2,37],[46,1]])stamp(x,y,'.o/lo/r.',C);
 }else if(m.mode){
  const {tier}=m,solo=m.mode==='solo';
  const C=solo?
   {d:'#392945',s:'#80503a',m:'#c68542',l:'#ffdc80',w:'#fff2bc',x:'#fffff6',b:'#25579b',j:'#2ea6d4',k:'#97f5ff'}:
   {d:'#342944',s:'#685580',m:'#a2a3c4',l:'#dde2fd',w:'#fff9ed',x:'#ffffff',b:'#6e3cae',j:'#c876f4',k:'#ffceff'};
  for(const side of [-1,1]){
   const X=x=>side===1?x:47-x;
   const mark=(x,y,s)=>stamp(side===1?x:48-x-s.indexOf('/'),y,side===1?s:s.split('/').map(row=>[...row].reverse().join('')).join('/'),C);
   layer('base');
   if(tier>=2){
    // Pointed arches, stepped battlements and windows.
    const y=tier===2?27:16;
    mark(-4,y,'...l.../...w.../..lwm../..wms../.lmjms./.wmjms./llkjjbw/dwllmmd/.wsdsm./.lmjsm./.lmksm./.lmjsm./.lmbsm./.lsdsm./wlllmms/.mslsd./..mms../...m.../...s...');
    mark(-6,y+13,'l..l..l/wllmmlm/.lmmms./.lkbms./.ljbms./.lmsms./..lms../..ms.../...s...');
    line(X(1),y+17,X(12),53,C.s);line(X(0),y+17,X(11),53,C.l);
   }
   if(tier===3){
    for(let i=0;i<3;i++){
     const x=-6+2*i,y=3+4*i;
     mark(x,y,'l......./wl....../mwl...../.lwm..../.mwwl.../..lmwml./...mlwls/....smm./......s.');
    }
    for(let i=0;i<3;i++)mark(-6+i*3,42+5*i,'l......../wl......./mwl....../.lwl...../.mlwm..../..mwwll../...smlmms/.....ss..');
    mark(3,0,'......lllwwwwwl/...llwwmmmmms../..lwmss......../.wms.........../lm.............');
   }
   layer('float');
   const gem=(x,y)=>stamp(X(x)-3,y-5,'...m.../..lwl../..wks../.lkxjm./.wkkjms/lkjjjbl/.mjjbs./..mbm../..sms../...m.../...l...',C);
   gem(tier===3?3:2,tier===3?9:16);gem(tier===3?6:4,tier===2?55:47);
   if(!solo)for(const [x,y] of [[7,20],[0,52]])stamp(X(x)-1,y-2,'.j./.k./kxj/.j./.b.',C);
   layer('spark');wink(X(-3),8,C);wink(X(7),37,C);wink(X(11),58,C);
   if(tier>=2){wink(X(12),-1,C);wink(X(4),27,C);wink(X(-4),51,C)}
   layer('flicker');
   for(const [x,y] of [[-2,21],[0,32],[10,7],[2,42],[7,54]])stamp(X(x)-1,y-1,'.k./jxk/.j.',C);
  }
  if(tier===3){
   layer('base');
   stamp(16,-7,'........l......../...l...lwl...l.../l..wl.lwkwl.lw..l/wl.mmlwkxkwlmm.lw/.wl.smwjkjwms.lw./..wmmlmjbjmlmmw../...smmmlwlmmms.../.....sssmsss.....',C);
  }
 }
}
 return {render,draw};
})();
