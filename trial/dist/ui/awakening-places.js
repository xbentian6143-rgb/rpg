// Static backplates for the cave ward and the drowned temple. Generated once per setting.
// All lighting and masonry share the stage's 320 x 200 logical pixel grid.
function giftaleAwakePlace(canvas,temple){
 canvas.width=320;canvas.height=200;
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 let seed=4571;
 const roll=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
 function block(x,y,w,h,color){c.fillStyle=color;c.fillRect(x|0,y|0,w|0,h|0)}
 function haze(x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 }
 block(0,0,320,200,temple?'#102738':'#121632');
 haze(154,55,170,temple?'#248a9bcf':'#57548fca');
 for(let y=0;y<136;y++){
  const x=165-y*.24;
  block(x-15-y*.3,y,18+y*.45,1,temple?'#7cf3fa1d':'#adc5ff1b');
  block(x+15,y,5+y*.26,1,'#b8fcff0f');
 }
 if(temple){
  for(let i=0;i<7;i++){
   const x=i*54;
   for(let d=0;d<6;d++)for(let j=0;j<52;j+=2){
    const dy=18-Math.sqrt(676-(j-26)**2)*.77;
    block(x+j,35+dy+d,2,3,d===5?'#43888f':'#164455');
   }
   block(x-4,53,9,85,'#184154');block(x-5,55,2,85,'#386c79');
   block(x-8,52,16,4,'#2f6471');
  }
 }else{
  for(let i=0;i<88;i++){
   let x=roll(320),h=10+roll(50)+Math.abs(x-160)*.21;
   for(let y=0;y<h;y+=2)block(x+y*.06,y,Math.ceil((h-y)*.28),2,'#1d2445');
  }
  for(let i=0;i<93;i++){
   let x=roll(320),h=8+roll(26);
   for(let y=0;y<h;y+=2)block(x+y*.06,139-y,Math.ceil((h-y)*.42),2,'#18203b');
  }
 }
 for(let y=131;y<200;y++){
  block(0,y,320,1,temple?'#0f3547':'#121b34');
  for(let i=0;i<21;i++)block(roll(323),y,2+roll(12),1,roll(3)?'#447a9d2d':'#010e2444');
  block(114+roll(76),y,roll(23),1,'#8ccdf755');
 }
 for(const side of [-1,1]){
  const rect=(x,y,w,h,color)=>block(side<0?x:320-x-w,y,w,h,color);
  // Successively darker shelves frame the actor.
  for(let z=0;z<3;z++){
   let width=92-z*34;
   for(let y=-5;y<185;){
    let h=7+roll(14),w=width+Math.max(0,44-y)*1.36+Math.max(0,y-120)*.52+roll(14);
    rect(0,y,w,h,['#192544','#101b35','#081027'][z]);
    rect(w-12,y,12,h,['#304164','#1a2846','#121c39'][z]);
    rect(w-4,y+2,4,h-2,['#516080','#374668','#202a47'][z]);
    rect(w-22,y,22,2,['#637194','#35466e','#172744'][z]);
    if(!temple&&roll(3)===1)rect(w-2,y,2,h+roll(20),'#202c49');
    y+=h;
   }
  }
  const x=temple?70:57;
  if(temple){
   const offset=side===1?0:42;
   for(let y=offset;y<146;y+=15){
    rect(x-12,y,24,14,'#183448');rect(x-8,y,4,14,'#254c5a');rect(x+5,y,6,14,'#275567');rect(x+10,y,2,14,'#54919b');
    rect(x-12,y,24,1,'#356477');
   }
   for(let i=0;i<3;i++)rect(x-14-i*3,137+i*5,28+i*6,5,i===1?'#305264':'#1b3447');
   rect(x-18,offset,36,5,'#457280');rect(x-16,offset+5,32,3,'#bea870');
   for(let k=0;k<9;k++)rect(x+roll(22)-12,offset+6,1,roll(43),'#76c7c337');
  }
  rect(x-8,129,16,16,'#17213b');rect(x-12,126,24,4,'#66546a');
  rect(x-12,125,24,2,'#b99264');rect(x-8,129,16,2,'#956e52');
  for(let y=0;y<12;y++){
   const w=Math.round((12-y)*.56),dx=Math.sin(y*.51)*2;
   rect(x-w+dx,124-y,w*2+1,1,temple?'#53d9d2':'#ff8d3d');
   if(y<7)rect(x-w*.55,124-y,w,1,'#fff4a6');
  }
  haze(side===1?320-x:x,119,41,temple?'#59efdc99':'#ff91409e');
  for(let k=0;k<16;k++)rect(x+roll(20)-10,128+roll(43),2+roll(9),1,temple?'#75fded66':'#ffbd6177');
 }
 for(let i=0;i<72;i++)block(roll(319),roll(133),1,1,temple?'#9cffe37f':'#ffe7a67f');
}
