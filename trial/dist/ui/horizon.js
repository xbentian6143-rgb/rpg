// A still landscape shared by the opening and character portrait.
// The miniature gets its own composition. No calls to the game RNG.
function giftaleHorizon(canvas, compact=false) {
  const W=compact?160:320, H=compact?100:180, shore=compact?65:114;
  canvas.width=W;
  canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const image=ctx.createImageData(W,H), data=image.data;
  let seed=4731;
  function rand(n) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(n*(seed/4294967296));
  }
  const blend=(a,b,k)=>{
    const t=Math.max(0,Math.min(1,k)),s=1-t;
    return ((s*(a>>16)+t*(b>>16))<<16)|((s*((a>>8)&255)+t*((b>>8)&255))<<8)|(s*(a&255)+t*(b&255));
  };
  const get=(i)=>data[i]<<16|data[i+1]<<8|data[i+2];
  function dot(x,y,c,alpha=1) {
    if(x<0||x>=W||y<0||y>=H)return;
    const i=(x+y*W)*4;
    if(alpha<1)c=blend(get(i),c,alpha);
    data[i]=c>>16;
    data[i+1]=(c>>8)&255;
    data[i+2]=c&255;
    data[i+3]=255;
  }
  function block(x,y,w,h,c,a=1) {
    for(let i=0;i<w;i++)for(let j=0;j<h;j++)dot(x+i,y+j,c,a);
  }
  function halo(x,y,r,c,power) {
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++) {
      const d=Math.hypot(i,j)/r;
      if(d<1)dot(x+i,y+j,c,power*(1-d)**2);
    }
  }
  const moonX=Math.round(W*.775),moonY=Math.round(H*.22),radius=compact?6:10;
  const sky=[0x091328,0x112649,0x213e69,0x3e5e8a,0x815f89,0xd08880];
  for(let y=0;y<shore;y++)for(let x=0;x<W;x++) {
    const h=Math.min(4.99,(y/shore)**1.16*5.28+rand(9)/160);
    const band=Math.floor(h);
    let c=blend(sky[band],sky[band+1],Math.floor((h-band)*8)/8);
    const glow=Math.max(0,1-Math.hypot((x-moonX)/(W*.38),(shore-y)/(H*.37)));
    c=blend(c,0xffb485,glow*.78);
    dot(x,y,c);
  }
  for(let i=0;i<W*.65;i++) {
    const x=rand(W), y=rand(Math.floor(H*.46));
    const glint=i%21===0, tint=i%5?0xd5efff:0xffdea0;
    if(glint) {
      halo(x,y,5,tint,.26);
      block(x-1,y,3,1,tint,.52);
      block(x,y-1,1,3,tint,.52);
    }
    dot(x,y,tint,glint?1:.18+rand(7)*.09);
  }
  halo(moonX,moonY,radius*4,0xb9d8ff,.38);
  halo(moonX,moonY,radius*2,0xf9e9b1,.32);
  for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
    if(i*i+j*j<=radius*radius)
      dot(moonX+i,moonY+j,Math.hypot(i+radius*.45,j+radius*.30)<radius*.98?0xffedbd:0xfff8d8);
  }
  // Long, stepped banks of cloud catch a warm rim underneath.
  for(let n=0;n<(compact?10:19);n++){
    const x=rand(W),y=Math.floor(H*.33)+rand(Math.floor(H*.25));
    const len=rand(W>>3)+7;
    for(let j=0;j<9;j++){
      const bx=x+rand(len)-Math.floor(len/2),by=y+rand(4)-1;
      block(bx,by,rand(len)+4,1,0xf7c6bc,.16);
      block(bx,by-1,rand(len)+4,1,0x383960,.28);
    }
  }
  function ridge(points,x){
    const t=x*(points.length-1)/W,i=Math.floor(t);
    return Math.round(H*(points[i]+(points[i+1]-points[i])*(t-i)));
  }
  const ranges=[
    [[.37,.45,.38,.48,.45,.53,.44,.4,.46,.51,.43,.31,.39,.36,.44],0x46557e,0x847598],
    [[.45,.41,.50,.46,.52,.48,.55,.49,.55,.5,.42,.5,.4],0x2c456c,0x50608b],
    [[.47,.48,.54,.51,.59,.56,.605,.57,.6,.55,.52,.54,.49],0x1e3658,0x364d74]
  ];
  for(const [points,shade,light] of ranges){
    for(let x=0;x<W;x++){
      const edge=ridge(points,x)+rand(3)-1;
      const lit=ridge(points,x+1<W?x+1:x)>ridge(points,Math.max(0,x-1));
      block(x,edge,1,shore-edge,shade);
      const deep=lit?rand(6)+1:rand(2);
      for(let d=0;d<deep;d++)dot(x,edge+d,light,1-d/deep);
      if(rand(5)===0)dot(x,edge+deep+1,light,.4);
    }
  }
  for(let y=shore;y<H;y++){
    const d=(y-shore)/(H-shore);
    const base=blend(0x3b6383,0x142946,d*2);
    for(let x=0;x<W;x++) {
      const shimmer=Math.max(0,1-Math.abs(x-moonX)/(W*.17));
      dot(x,y,blend(base,0xffb786,shimmer*(1-d)**3*.36));
    }
    for(let i=0;i<W/17;i++) block(rand(W),y,rand(9)+2,1,rand(2)?0x82b6cc:0x0d233e,.14+rand(3)*.08);
    const span=4+Math.floor(d*W*.16);
    if(rand(5))block(moonX+rand(span*2)-span-2,y,rand(span)+1,1,0xfbd494,.55*(1-d));
  }
  function fir(x,b,h,dark,light) {
    const top=b-h;
    block(x,top,1,h,dark);
    for(let i=2;i<h*.9;i++){
      const tier=Math.floor(i/Math.max(3,h*.16)),phase=i/Math.max(3,h*.16)-tier;
      const len=Math.max(1,Math.floor(i*.24*(.58+.55*phase)+rand(3)-1));
      const left=x-len,right=x+len;
      block(left,top+i,right-left+1,1,dark);
      if(h>=11&&rand(4)) {
        const rim=x<W/2?right:left;
        dot(rim,top+i,light);
        if(len>3)dot(rim+(x<W/2?-1:1),top+i-1,light,.7);
      }
      if(len>2&&rand(3)===1)dot(left-1,top+i+1,dark);
    }
  }
  // Distant wooded shore and the headland beneath the keep.
  const keepX=Math.round(W*.205),baseY=shore-(compact?4:9);
  for(let x=0;x<W;x++){
    const rise=Math.max(0,1-Math.abs(x-keepX)/(W*.175));
    const edge=shore-1-Math.floor(rise*(shore-baseY+2))-rand(2);
    block(x,edge,1,shore-edge+1,0x172c4b);
    if(rand(3)===0)fir(x,edge+1,rand(compact?4:8)+2,0x172c4b,0x233c5a);
    if(rise>.12)block(x,shore+1,1,Math.floor(rise*H*.06),0x132641);
  }
  function windowLight(x,y,w,h) {
    halo(x,y,compact?3:6,0xff9b46,.46);
    block(x,y,w,h,0xffaf51);
    block(x,y,w,1,0xffebad);
  }
  function tower(x,base,r,h,spire,flag) {
    const top=base-h,tip=top-spire;
    block(x-r-1,top,r*2+3,h,0x101e37);
    block(x-r,top,r*2,h-1,0x29385a);
    block(x+1,top,r,h-1,0x53516a);
    block(x+r,top,1,h-1,0x877086);
    for(let i=0;i<h;i+=3){
      block(x-r+rand(r),top+i,2,1,0x151d3a,.54);
      if(r>3)dot(x+rand(r),top+i+1,0xb08f90,.37);
    }
    block(x-r-2,top-1,2*r+5,3,0x13233e);
    block(x-r-1,top-1,2*r+3,1,0x967483);
    for(let y=0;y<spire;y++) {
      const p=y/spire,t=Math.round((r+3)*p**1.48);
      block(x-t,tip+y,2*t+1,1,0x102039);
      block(x,tip+y,t,1,0x2c4268);
      if(t>1)dot(x+t,tip+y,0x9f8283);
    }
    if(flag){
      block(x,tip-5,1,6,0x162541);
      block(x+1,tip-5,r+2,2,0xca625e);
      block(x+r+2,tip-4,3,2,0x9c4954);
      dot(x,tip-6,0xffde93);
    }
    for(let i=4;i<h-2;i+=compact?5:8) {
      windowLight(x+Math.floor(r*.5),top+i,r>4?2:1,compact?2:3);
      if(r>3&&i===4)windowLight(x-2,top+i,1,3);
    }
  }
  const u=compact?1:2;
  block(keepX-11*u,baseY-5*u,23*u,6*u,0x18233c);
  tower(keepX+6*u,baseY,2*u,11*u,7*u,false);
  tower(keepX,baseY,3*u,18*u,10*u,true);
  tower(keepX-6*u,baseY+1,2*u,9*u,7*u,false);
  for(let i=0;i<10;i++){
    const x=keepX+rand(29*u)-14*u;
    windowLight(x,baseY+rand(3),1,1);
    block(x,shore+rand(6)+2*u,rand(3)+1,1,0xf9a669,.52);
  }
  for(const side of [0,1]){
    const edge=side?W-1:0,sign=side?-1:1;
    for(let x=0;x<W*.29;x++){
      const y=shore+Math.round((.25+x/W)*H*.21+H*.24*(x/(W*.29))**3);
      block(edge+sign*x,y,1,H-y,0x11243b);
      if(rand(4)===0)fir(edge+sign*x,y+2,Math.round((.31-x/W)*H*(.28+rand(6)*.1))+2,0x11243b,0x1c3852);
    }
  }
  for(const side of [0,1]){
    const at=x=>Math.round((side?1-x:x)*W);
    for(let n=0;n<14;n++){
      const x=rand(177)/1000;
      fir(at(x),Math.round(H*.91),Math.round(H*(.57-x*2.4+rand(9)*.02)),0x0c1c31,0x1b3246);
    }
    fir(at(.026),H-1,Math.round(H*.97),0x081426,0x172939);
    fir(at(.103),H-1,Math.round(H*(side ? .6 : .53)),0x0a192b,0x152c40);
  }
  // Foreground turf and little pools of warm lantern light.
  for(let x=0;x<W;x++){
    const distance=Math.abs(.5-x/W);
    const y=Math.round(H*((compact ? .812 : .87)-distance**2*.45))+rand(2);
    block(x,y,1,H-y,0x0a182a);
    block(x,y,1,rand(4)+2,0x193846);
    block(x,y,1,rand(2)+1,rand(3)?0x376362:0x5b7a68);
    if(!rand(4))block(x,y-rand(4),1,4,0x285052);
    for(let n=0;n<3;n++)block(x,y+rand(11),rand(4)+1,1,0x294b50,.35);
    if(!rand(16))dot(x,y-1,0xf8b974);
  }
  for(let i=0;i<W/15;i++){
    const x=rand(W),y=Math.floor(H*.66)+rand(Math.floor(H*.25));
    if(Math.abs(x-W/2)<W*.21)continue;
    halo(x,y,4,0xffab43,.36);
    dot(x,y,0xffde86);
  }
  for(let x=0;x<W;x++) {
    const dx=Math.abs(x/W-.5);
    const backdrop=compact ? .13 : .57;
    for(let y=0;y<H;y++) {
      const center=backdrop*(Math.min(1,.57+y/H))*Math.max(0,Math.min(1,(.31-dx)*7));
      const vignette=Math.max(0,dx-.32)*1.4+Math.max(0,y/H-.89)*2;
      dot(x,y,0x061329,center+vignette);
    }
  }
  ctx.putImageData(image,0,0);
}
