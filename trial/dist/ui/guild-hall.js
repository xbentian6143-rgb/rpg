// A lamplit counterpart to the gate outside. The three actual candidates stand
// in front of the lower rail, with the red seal above the middle traveller.
function giftaleGuildHall(canvas){
  canvas.width=320;canvas.height=116;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  if(giftaleGuildHall.frame){ctx.putImageData(giftaleGuildHall.frame,0,0);return}
  let seed=817;
  const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>16)%n;
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const ink='#101527',shadow='#231e30',oak='#653c38',amber='#af6740',light='#df9e59';
  function glow(x,y,r,c){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,c+'e0');g.addColorStop(.4,c+'4a');g.addColorStop(1,c+'00');
    box(x-r,y-r,r*2,r*2,g);
  }
  function plank(x,y,w,h,color,edge){
    box(x,y,w,h,shadow);box(x+1,y,w-2,h-1,color);box(x+1,y,w-2,1,edge);
    for(let n=0;n<w/4;n++)box(x+rand(w-9)+1,y+rand(h-2)+1,rand(8)+1,1,rand(2)?'#28183240':'#ffcb6f1f');
  }
  // Blue stone at the far edges, oak panelling inside the arch.
  box(0,0,320,116,ink);
  for(let y=0;y<88;y+=9)for(let x=-rand(17);x<320;x+=19){
    box(x,y,18,8,['#25253c','#303048','#2c2c44'][rand(3)]);
    box(x+1,y,12,1,'#484259');
  }
  for(let x=58;x<262;x+=12){
    box(x,0,11,84,rand(2)?'#492d32':'#392437');
    box(x,0,1,84,'#694039');
  }
  plank(49,68,222,6,oak,amber);plank(49,80,222,6,'#352534',oak);
  // Recessed windows overlooking the city.
  for(const x of [22,298]){
    for(let i=-13;i<=13;i++){
      const top=26-Math.round(Math.sqrt(169-i*i));
      box(x+i,top,1,58-top,ink);
      if(Math.abs(i)>10||Math.abs(i)<1)continue;
      const sky=ctx.createLinearGradient(0,16,0,56);
      sky.addColorStop(0,'#1d3264');sky.addColorStop(.55,'#5966a1');sky.addColorStop(1,'#dc8076');
      box(x+i,top+3,1,52-top,sky);
      if(rand(4)===0)box(x+i,top+6+rand(10),1,1,'#bdd7ea');
      box(x+i,51-Math.round(Math.abs(i)*.45),1,9,ink);
    }
    box(x-12,34,25,2,ink);box(x-16,57,33,3,shadow);box(x-16,57,33,1,'#70637a');
    glow(x,37,23,'#6f89c7');
  }
  // The notice board rests on the two cross-beams.
  box(83,4,154,69,ink);
  for(let y=10;y<63;y+=9)plank(88,y,144,9,rand(2)?'#794033':'#6e3932','#995438');
  for(const x of [84,228]){
    box(x,5,8,64,oak);box(x,7,1,58,amber);
    box(x+6,7,2,58,'#412431');
  }
  for(const y of [4,64]){
    plank(80,y,160,6,'#824432',light);
    box(82,y+6,156,2,'#190f1e9e');
    for(const x of [86,231]){
      box(x,y+1,3,3,shadow);box(x,y+1,2,2,light);box(x,y+1,1,1,'#ffe7a7');
    }
  }
  function sheet(x,y,w,h,tilt,main=false){
    const offset=i=>Math.floor(i*tilt/h);
    for(let j=0;j<h;j++){
      const u=x+offset(j), v=y+j;
      box(u+2,v+2,w,1,'#311d29');
      box(u,v,w,1,main?'#fae5ad':'#d5ab72');
      box(u+w-2,v,2,1,main?'#dbad65':'#ae744c');
      if(j>0&&j<h-1&&rand(3)===0)box(u+rand(w-3),v,2,1,'#c981533b');
    }
    box(x,y,w,1,main?'#fff7d4':'#f8d693');
    box(x+offset(h-1),y+h-1,w,1,'#ad724a');
    const cx=x+(w>>1);
    box(cx-1,y,3,3,shadow);box(cx-1,y,2,2,'#cc904a');box(cx-1,y,1,1,'#ffefba');
    // Faded brush strokes and torn hems, no readable lettering at battle scale.
    box(x+offset(5)+4,y+5,w-8,main?2:1,main?'#964333':'#995941');
    for(let j=9;j<h-3;j+=3)box(x+offset(j)+3,y+j,w-6-rand(w>>2),1,main?'#b37f56':'#a57250');
    if(main){
      const a=cx+6,b=y+h-5;
      box(a-3,b+2,2,6,'#922338');box(a+1,b+1,2,6,'#b62c36');
      box(a-2,b-3,5,7,'#842231');box(a-3,b-2,7,5,'#ad2830');
      box(a-2,b-2,5,4,'#da3b28');box(a-1,b-2,2,1,'#ff9161');
      box(a,b,1,1,'#ffcc75');
    }
  }
  sheet(99,17,18,24,2);sheet(102,44,21,15,-2);
  sheet(122,15,16,18,-1);sheet(127,36,20,21,2);
  sheet(180,17,23,29,-3);sheet(206,14,15,18,2);sheet(202,35,19,22,3);
  sheet(146,14,27,31,0,true);
  // Bracket lanterns and iron-bound posts.
  for(const x of [62,258]){
    box(x-10,0,21,88,ink);box(x-8,0,17,84,oak);
    box(x-7,0,2,84,amber);box(x+5,0,3,84,'#3e2531');
    for(const y of [5,65,78])plank(x-12,y,25,6,'#583033','#a96343');
    glow(x,37,58,'#e66e26');
    box(x-1,12,3,12,ink);box(x-4,19,9,4,ink);
    box(x-8,22,17,22,ink);box(x-10,24,21,3,ink);box(x-10,43,21,3,ink);
    box(x-9,24,19,1,light);box(x-8,43,17,1,amber);
    box(x-6,27,13,15,'#ff943a');box(x-3,27,7,15,'#ffdf79');
    for(const dx of [-4,4])box(x+dx,27,1,15,'#974327');
    box(x-4,46,9,3,ink);box(x-1,49,3,4,ink);
    glow(x,34,25,'#ffb53d');box(x-2,30,5,10,'#fff4b2');box(x-1,32,3,6,'#fffde3');
  }
  // Floorboards in perspective. Keep the actor silhouettes on a quiet plane.
  for(const [y,h] of [[86,5],[91,6],[97,8],[105,11]]){
    for(let x=-rand(55);x<320;x+=75)plank(x,y,75,h,'#372537','#614042');
  }
  for(const x of [60,260]){
    for(let j=88;j<109;j++)box(x-14+rand(20),j,4+rand(18),1,'#ffab4538');
  }
  for(let j=0;j<46;j++)box(rand(320),rand(77),1,1,'#ffdb978c');
  const wash=ctx.createLinearGradient(0,34,0,116);
  wash.addColorStop(0,'#09183200');wash.addColorStop(.52,'#06112a48');wash.addColorStop(1,'#06132be3');
  box(0,34,320,82,wash);
  const vignette=ctx.createLinearGradient(0,0,320,0);
  for(const t of [0,1]){
    vignette.addColorStop(t,'#06122ae6');vignette.addColorStop(t ? .82 : .18,'#0c10243a');
  }
  vignette.addColorStop(.5,'#0c102400');box(0,0,320,116,vignette);
  giftaleGuildHall.frame=ctx.getImageData(0,0,320,116);
}
