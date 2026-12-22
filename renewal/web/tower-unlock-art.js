// Extend the road's own 320 × 116 scene. Draw on a separate copy of its
// pixels so the tower never leaks into the chapter or the reader's map.
function giftaleTowerUnlockArt(canvas,mode){
 const party=mode==='party',ctx=canvas.getContext('2d');
 if(!ctx)return;
 giftaleRoadLandscape(canvas,party?2:1);
 const frame=ctx.createImageData(320,116),data=frame.data;
 data.set(giftaleRoadLandscape.frames[party?2:1].data);
 const {round,abs}=Math;
 let seed=party?821:252;
 const random=n=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)%n;
 const dark=0x0b192e,shadow=party?0x173859:0x322c4d,stone=party?0x366083:0x69475b,
  rim=party?0x76b7ca:0xd28d65,glint=party?0xffdf98:0xffdc88,
  banner=party?0x27899d:0xb54146,light=party?0x8aefff:0xffb564;
 function dot(x,y,col,alpha=1){
  const i=(y*320+x)*4;
  for(let c=0;c<3;c++)data[i+c]+=((((col>>(16-c*8))&255)-data[i+c])*alpha);
 }
 function box(x,y,w,h,col,a=1){
  for(let i=y;i<y+h;i++)for(let j=x;j<x+w;j++)dot(j,i,col,a);
 }
 function glow(x,y,r,col){
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
   const v=1-(i*i+j*j)/(r*r);
   if(v>0)dot(x+i,y+j,col,v*v*.36);
  }
 }
 // Asymmetric outcrops and a stairway rising to the arched entrance.
 for(let dx=-55;dx<=55;dx++){
  const top=74+Math.floor(abs(dx)*.26)+random(4);
  box(160+dx,top,1,98-top,dark);
  box(160+dx,top,1,random(7)+3,random(3)?shadow:stone);
  box(160+dx,top,1,random(3)+1,rim,.8);
 }
 function lantern(x,y){
  box(x-1,y-1,3,6,dark);
  box(x,y,1,3,light);
  glow(x,y+1,4,light);dot(x,y+1,0xfff7cb);
 }
 function ring(x,y,w){
  box(x-w-1,y,2*w+3,4,dark);
  box(x-w,y+1,2*w+1,1,rim);
  box(x-w+1,y+2,2*w-1,1,shadow);
  for(let i=3;i<2*w;i+=5)box(x-w+i,y+1,1,2,glint,.65);
 }
 function turret(x,base,w,height,roof,flag){
  const top=base-height,left=x-w,right=x+w;
  box(left-1,top,2*w+3,height,dark);
  box(left,top,2*w+1,height-2,shadow);
  box(party?left:x,top,w+1,height-2,stone);
  box(party?left:right,top,1,height-2,rim);
  for(let y=top+4;y<base-3;y+=3){
   box(left+random(2*w-2),y,3,1,dark,.48);
   box(left+random(2*w-2),y+1,2,1,rim,.31);
  }
  for(let h=0;h<roof;h++){
   const n=round((w+2)*(h/roof)**1.4),y=top-roof+h;
   box(x-n,y,2*n+1,1,dark);
   if(n>0)box(party?x-n:x+1,y,n,1,shadow);
   if(n>=2)dot(party?x-n:x+n,y,rim);
  }
  for(let y=top;y<base-9;y+=13){
   ring(x,y,w+1);
   for(let dx=-(w-3);dx<=w-3;dx+=6)lantern(x+dx,y+6);
  }
  if(flag){
   const y=top-roof-6;
   box(x,y,1,7,dark);dot(x,y,glint);
   box(x+1,y+1,7,3,banner);box(x+7,y+2,5,3,banner);
   box(x+1,y+1,6,1,light);box(x+7,y+2,3,1,light);
  }
 }
 turret(141,83,4,26,13,false);turret(179,83,4,26,13,false);
 turret(160,81,9,56,15,true);
 turret(148,80,3,42,14,true);turret(172,80,3,42,14,true);
 box(144,65,33,17,dark);box(145,66,31,14,shadow);
 for(let x=146;x<176;x+=5)box(x,63,3,4,stone);
 ring(160,66,17);
 for(let i=-5;i<=5;i++){
  const top=74-round(Math.sqrt(25-i*i));
  box(160+i,top,1,83-top,rim);box(160+i,top+1,1,82-top,dark);
  if(abs(i)<4)box(160+i,top+3,1,80-top,abs(i)<2?0xffebad:light);
 }
 for(let x of [149,171])lantern(x,73);
 for(let j=0;j<14;j++){
  const w=5+round(j*1.23);
  box(160-w,82+j,2*w+1,1,j%2?shadow:stone);
  box(160-w,82+j,1,1,rim);box(160+w,82+j,1,1,rim);
  box(158-j,82+j,5+2*j,1,glint,.5-j*.034);
 }
 glow(160,78,20,light);glow(160,78,8,glint);
 for(let i=0;i<50;i++){
  const x=119+random(84),y=15+random(60);
  if(abs(x-160)>17)dot(x,y,glint,.82);
 }
 // Travelers are seen from behind. A short staff and different cloaks
 // distinguish the party at a glance, even on a narrow phone.
 function traveler(x,y,cloak,staff){
  box(x-6,y,13,2,dark);
  box(x-2,y-4,2,5,dark);box(x+1,y-4,2,5,dark);
  box(x-3,y-12,7,5,dark);box(x-2,y-13,5,1,dark);
  box(x-2,y-13,5,1,glint,.85);box(x-3,y-12,1,3,rim);
  box(x-4,y-7,9,5,dark);
  for(let i=0;i<6;i++){
   const w=i<3?2:3;
   box(x-w,y-8+i,w*2+1,1,cloak);box(x-w,y-8+i,1,1,rim);
   box(x+1,y-8+i,w,1,shadow,.52);
  }
  box(x-2,y-8,5,1,light);
  if(staff){box(x+5,y-11,1,12,stone);glow(x+5,y-11,4,light);dot(x+5,y-11,0xffebb4)}
 }
 if(party){traveler(144,104,0x36688b,false);traveler(176,104,0x298776,true)}
 traveler(160,108,0xac4850,!party);
 ctx.putImageData(frame,0,0);
}
