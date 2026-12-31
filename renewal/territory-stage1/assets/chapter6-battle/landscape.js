// Hand-composed views along the road, in the opening scene's pixel scale.
// Keep the middle of the trail free for the actors and their shadows.
function giftaleRoadLandscape(canvas, chapter) {
  const caravan=chapter===8,restored=chapter===7||caravan,W=320,H=116;
  const ch=restored?4:Math.min(6,Math.max(1,chapter|0)),key=restored?chapter:ch;
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const frames=giftaleRoadLandscape.frames??=[];
  if(frames[key]){ctx.putImageData(frames[key],0,0);return}
  const image=ctx.createImageData(W,H),data=image.data;
  const {min,max,round,floor,abs,sqrt,sin}=Math;
  let seed=27384+ch;
  function r(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return floor(n*seed/4294967296)}
  function mix(c,d,v){
    const t=min(1,max(0,v)),u=1-t;
    return ((u*(c>>16)+t*(d>>16))<<16)|((u*(c>>8&255)+t*(d>>8&255))<<8)|(u*(c&255)+t*(d&255));
  }
  function dot(x,y,c,a=1){
    if(x<0||x>=W||y<0||y>=H)return;
    const i=(y*W+x)<<2;
    if(a<1)c=mix(data[i]<<16|data[i+1]<<8|data[i+2],c,a);
    data[i]=c>>16;data[i+1]=c>>8&255;data[i+2]=c&255;data[i+3]=255;
  }
  function box(x,y,w,h,c,a=1){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(i,j,c,a);
  }
  function glow(x,y,radius,color,strength){
    for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
      const v=1-sqrt(i*i+j*j)/radius;
      if(v>0)dot(x+i,y+j,color,strength*v*v);
    }
  }
  function orb(x,y,radius,c){
    for(let i=-radius;i<=radius;i++){
      const d=round(sqrt(radius*radius-i*i));
      box(x-d,y+i,d*2+1,1,c);
    }
  }
  function spark(x,y,d,c){
    glow(x,y,d*3,c,.35);
    box(x-d,y,2*d+1,1,c,.62);box(x,y-d,1,2*d+1,c,.62);
    dot(x,y,0xfffeec);
  }
  function lamp(x,y,h=2,w=1){
    glow(x,y,4+h,0xff9247,.56);
    box(x,y,w,h,0xffad57);box(x,y,w,1,0xffedb2);
  }
  function profile(path,x){
    const f=(path.length-1)*min(W-1,max(0,x))/W,i=floor(f);
    return round(path[i]+(path[i+1]-path[i])*(f-i));
  }
  const snow=ch===4, high=ch===5, dawn=ch===6, sea=ch===2;
  const [sky,mx,my,rad,sheen]=[
    [[0x0d193c,0x334b7d,0xa86985,0xffaa6d],241,26,7,0xffc677],
    [[0x091a37,0x10406c,0x4781a4,0xeba596],66,20,8,0xffd2aa],
    [[0x0d1535,0x2f4979,0x796891,0xd8988e],206,15,6,0xff9f89],
    [[0x090f2d,0x1b315d,0x3d6d94,0x9bccdd],59,20,9,0x87d6d2],
    [[0x0d2147,0x31788e,0x95c2b5,0xffdda0],248,25,11,0xffe4a1],
    [[0x24234a,0x96557d,0xf88b59,0xffcf7e],67,54,12,0xffc453]
  ][ch-1];
  const horizon=sea?62:high?66:74;
  for(let y=0;y<H;y++){
    const h=min(2.999,3*y/horizon),j=floor(h);
    for(let x=0;x<W;x++){
      const c=mix(sky[j],sky[j+1],floor((h-j)*10+r(3)*.24)/10);
      dot(x,y,mix(c,sheen,max(0,1-abs(x-mx)/117)*y/horizon*.36));
    }
  }
  for(let i=0;i<(dawn?44:148);i++){
    const x=r(W),y=r(41);
    if(!r(20))spark(x,y,1,0xecefff);
    else dot(x,y,r(3)?0xc9eaff:0xffcc9e,.22+r(6)*.09);
  }
  glow(mx,my,rad*4,high||dawn?0xffcc74:0xaddefe,.55);
  glow(mx,my,rad*2,0xffdf9d,.5);
  orb(mx,my,rad,high||dawn?0xfff6cb:0xffe3ae);
  orb(mx+1,my-1,rad-1,0xfff5d7);
  // Broken cloudbanks. In the abandoned city a faint aurora hangs over the snow.
  if(snow)for(let x=3;x<W;x++){
    const y=round(18+sin(x*.021)*14+sin(x*.048)*2);
    const height=14+r(6);
    for(let j=0;j<height;j++)dot(x,y-j,0x62f2ca,(1-j/height)**2*(.17+.1*sin(x*.16)));
  }
  for(let n=0;n<18;n++){
    const x=r(W),y=22+r(35),w=14+r(48);
    for(let i=0;i<12;i++){
      const a=x+r(w)-20,b=y+r(5),len=4+r(20);
      box(a,b,len,1,snow?0xbfdafa:0xffd8ba,.15);
      box(a,b-1,len,1,high?0xd0ecd2:0x504377,.2);
    }
  }
  function hills(points,shade,rim,bottom=100,cap=0){
    for(let x=0;x<W;x++){
      const y=profile(points,x)+r(3)-1;
      const sunward=(profile(points,x+2)-profile(points,x-2))*(x>mx?-1:1)>0;
      box(x,y,1,bottom-y,shade);
      const d=sunward?r(5)+2:r(3);
      for(let j=0;j<d;j++)dot(x,y+j,rim,1-j/d);
      if(cap&&y<cap)box(x,y,1,1+floor((cap-y)*(.2+r(5)*.095)),0xd2eaf8,sunward?.83:.37);
      if(!r(4))dot(x,y+d+1,rim,.5);
    }
  }
  if(!high){
    if(sea){
      hills([49,47,51,56,57,62,64,65,61,56,49,53,49],0x487391,0x7894a8,63);
      hills([47,53,54,61,66,66,65,63,58,53,47],0x2a5176,0x5892a8,63);
    }else if(ch===3){
      hills([41,20,32,40,31,11,26,19,37,33,44,34,17,27,5,26,31],0x45517d,0x9b7e99,101,27);
      hills([36,47,51,56,36,54,63,37,55,46,29,48,33],0x253d64,0x575d86,101,38);
    }else if(snow){
      hills([27,38,30,39,47,26,43,49,40,30,42,28,35,26],0x33517c,0x73a4c2,100,41);
      hills([46,49,56,51,57,65,62,58,45,38],0x23385e,0x527998,100,54);
    }else{
      hills([39,51,49,54,64,53,46,38,48,49,57,59,49,42,51],dawn?0x9f5369:0x76557c,dawn?0xf18b61:0xb88087);
      hills([53,64,68,69,62,67,56,64,60,66,68,59,49],dawn?0x633958:0x44416c,0x945d79);
    }
  }
  function fir(x,y,h,c,lit){
    box(x,y-h,1,h,c);
    for(let j=1;j<h-2;j++){
      const w=max(1,floor(j*.19*(.72+(j%5)*.115)+r(3)-1));
      box(x-w,y-h+j,w*2+1,1,c);
      if(h>11&&r(4))dot(x+(x>160?-w:w),y-h+j,lit,snow?.92:.72);
      if(snow&&j%5===1)box(x-w,y-h+j,w+1,1,lit,.7);
    }
  }
  // Masons use the same slate roofs and ribbons along the length of the road.
  const ink=0x101d35,shade=snow?0x283e62:0x293358,stone=snow?0x547197:0x5c506b,rim=snow?0x9abece:0xb6807d;
  function masonry(x,y,w,h){
    box(x,y,w,h,ink);box(x+1,y+1,w-2,h-2,shade);
    const from=mx<x?x+1:x+floor(w*.58),to=mx<x?x+floor(w*.42):x+w-1;
    box(from,y+1,to-from,h-2,stone);
    box(mx<x?x+1:x+w-2,y+1,1,h-2,rim);
    for(let i=0;i<w*h/18;i++)box(x+1+r(w-3),y+1+r(h-2),2,1,r(3)?ink:rim,.31);
  }
  function spire(x,b,w,h,g,flag=false,lit=true){
    const y=b-h;
    masonry(x-w,y,w*2+1,h);
    box(x-w-1,y-1,2*w+3,3,ink);
    box(x-w,y-1,2*w+1,1,rim);
    for(let i=0;i<g;i++){
      const n=round((w+2)*(i/g)**1.44);
      box(x-n,y-g+i-1,2*n+1,1,ink);
      box(mx<x?x-n:x,y-g+i-1,n,1,0x314568);
      if(n>1)dot(mx<x?x-n:x+n,y-g+i-1,snow?0xdcf5ff:rim);
    }
    if(flag){
      box(x,y-g-8,1,8,ink);dot(x,y-g-8,0xffeb9f);
      box(x+1,y-g-7,w+2,3,0xc44e57);box(x+w+2,y-g-6,4,3,0x953a52);
      box(x+1,y-g-7,w+1,1,0xf48e63);
    }
    for(let j=y+4;j<b-3;j+=7){
      box(x-2,j,2,3,ink);
      if(lit)lamp(x+1,j,3,2);
      else box(x+1,j,1,3,ink);
    }
  }
  function house(x,y,w,lit=true){
    const h=5+r(5);
    masonry(x-w,y-h,2*w+1,h);
    for(let j=0;j<w+2;j++){
      box(x-j,y-h-w-1+j,2*j+1,1,ink);
      if(j>1)box(x-j+1,y-h-w-1+j,j,1,snow?0x6381a8:dawn?0x824352:0x45405f);
      if(snow)dot(x-j,y-h-w-1+j,0xc4dfef);
    }
    if(lit)lamp(x-1,y-4);
  }
  if(ch===1||dawn){
    const x=dawn?254:63;
    for(let i=0;i<45;i++)house(r(W),78+r(9),3+r(4),r(4)>0);
    for(let j=0;j<W;j++){
      box(j,79,1,19,0x18223a);
      if(!r(3))fir(j,84,5+r(7),0x1d2a43,0x4e4459);
    }
    spire(x-27,75,4,28,17);spire(x+30,75,4,24,16);
    masonry(x-58,63,117,23);
    spire(x+(dawn?-56:56),85,4,23,10,false,dawn);
    for(let i=x-58;i<x+56;i+=6)box(i,60,4,5,shade);
    masonry(x-19,43,39,42);
    for(let i=x-18;i<x+19;i+=6)box(i,40,4,4,stone);
    for(let i=-10;i<=10;i++){
      const y=66-round(sqrt(100-i*i));
      box(x+i,y-3,1,87-y,rim);
      box(x+i,y,1,85-y,ink);
      box(x+i,y+3,1,82-y,mix(0x4a3243,0xffbf66,1-abs(i*.095)));
    }
    box(x-7,49,15,1,rim);
    spark(x,48,2,0xffd080);
    spire(x-17,85,6,dawn?50:45,17,true);
    spire(x+17,85,6,dawn?45:49,18,true);
    for(const i of [-9,9])lamp(x+i,68,4,2);
    glow(x,79,24,0xff9636,.76);
    for(let j=0;j<15;j++){
      const cx=x+round((dawn?-1:1)*j*j*.12),len=10+j;
      box(cx-len,84+j,2*len,1,mix(0xe39667,0x4f354c,j/14));
      for(let i=0;i<3;i++)box(cx+r(2*len)-len,84+j,1+r(6),1,0xffdb8c,.35);
    }
  }

  if(sea){
    for(let y=62;y<100;y++){
      const d=y-62;
      box(0,y,W,1,mix(0x49809a,0x142e51,d/37));
      for(let i=0;i<45;i++)box(r(W),y,r(8)+1,1,r(2)?0x8dcfd1:0x072447,.14+r(4)*.06);
      for(const x of [mx,251]){
        const w=3+floor(d*.58);
        box(x+r(w*2)-w,y,r(w)+1,1,0xffd997,.65-d*.011);
      }
    }
    function boat(x,y,s){
      box(x,y-4*s,1,s*4,ink);
      for(let j=2;j<s*4;j++){
        const w=round(j*.67);
        box(x-w-1,y-4*s+j,w,1,0xffddab);
        if(j>s)box(x+2,y-4*s+j,round(w*.78),1,0xc19180);
      }
      for(let i=0;i<s;i++)box(x-3*s+i,y+i,6*s-i*2,1,ink);
      lamp(x,y+1,1);
    }
    boat(110,68,2);boat(55,80,4);
    for(let i=0;i<8;i++)house(245+r(75),68+r(5),4+r(4));
    for(let j=0;j<105;j++)box(220+j,70-round(j*.06)+r(2),1,6,0x17273f);
    for(let i=0;i<37;i++){
      const w=4+floor(i*i/310);
      box(247-w,33+i,w*2+1,1,ink);
      box(248-w,33+i,w*2-1,1,stone);
      box(247-w,33+i,w,1,0xc29b89);
      if(i%9===4)box(247-w,33+i,w*2+1,2,shade);
    }
    for(let j=0;j<12;j++)box(247-floor(j*.68),13+j,2*floor(j*.68)+1,1,ink);
    box(241,24,13,10,shade);box(239,34,17,3,ink);
    box(240,34,15,1,rim);orb(247,29,4,0xffe498);
    glow(247,29,25,0xffcc72,.85);
    for(let i=0;i<142;i++){
      const d=floor(i/28);
      box(247-i,29-d,1,2*d+1,0xffd897,.35*(1-i/142));
    }
    spark(247,29,7,0xfffdd6);
    for(let i=0;i<5;i++){
      const x=94+r(42),y=34+r(14);
      dot(x-1,y-1,ink);dot(x,y,ink);dot(x+1,y-1,ink);
    }
    for(let i=0;i<7;i++){
      const x=5+10*i;
      box(x,88+r(3),3,11,ink);box(x,88,2,1,rim);
    }
  }
  if(ch===3){
    hills([42,54,52,72,84,96,90,83,68,45,46],0x1a2b4a,0x405070);
    for(let i=0;i<165;i++){
      const x=r(W);fir(x,98-floor(abs(x-160)*.24),r(21)+7,0x162642,0x354a64);
    }
    for(let x=0;x<W;x++){
      if(x>91&&x<246)continue;
      const y=(x<91?57:53)+r(4);
      box(x,y,1,100-y,ink);
      box(x,y,1,r(23)+3,r(2)?0x303653:0x212c49);
      box(x,y,1,r(4)+1,0x64526f);
    }
    masonry(24,39,59,21);
    for(let i=0;i<9;i++)box(24+7*i,36,4,4,shade);
    spire(49,58,6,36,13,true);
    spire(31,60,5,24,11);
    spire(75,60,6,27,13,true);
    spire(262,58,5,24,11,true);
    for(let i=0;i<171;i++){
      const x=82+i,t=i/170,y=round(57-3*t+23*sin(t*Math.PI));
      box(x,y,1,4,ink);
      if(i%4!==0)box(x,y,1,1,rim);
      dot(x,y-11,ink);dot(x,y-10,0x997f79);
      if(i%6===0)box(x,y-11,1,12,ink);
      if(i%30===0)lamp(x,y-11,1);
    }
    for(const x of [82,252]){
      box(x-1,42,4,20,ink);lamp(x,41,3,2);box(x-1,40,4,1,ink);
    }
  }
  if(snow){
    for(let x=0;x<W;x++){
      const y=62+round(9*sin(x*.09));
      if(!r(3))fir(x,y,8+r(14),0x22385c,0x799cbc);
    }
    for(let i=0;i<54;i++){const x=r(W),y=73+r(9),w=4+r(5);r(8);house(x,y,w,restored)}
    masonry(206,48,74,30);
    spire(205,75,5,29,17,false,restored);
    spire(278,76,6,36,14,false,restored);
    spire(259,73,4,40,14,false,restored);
    spire(231,74,8,43,19,false,restored);
    spire(219,73,5,33,15,false,restored);
    masonry(217,55,48,21);
    for(let i=0;i<12;i++){
      const w=2*i;
      box(240-w,44+i,w*2+1,1,shade);
      box(240-w,44+i,2,1,0xc8e8f7);
      box(239+w,44+i,2,1,0x94c4e0);
    }
    orb(240,56,6,ink);orb(240,56,4,restored?0xffc65b:0x536781);
    if(restored){glow(240,56,30,0xff9c45,.84);spark(240,56,5,0xfff5cf)}
    for(let i=0;i<2;i++)for(let x=0;x<W;x+=8+r(11)){
      const y=80+13*i+r(7);
      house(x,y,4+r(6),restored);box(x-8,y,16,12,ink);
    }
    for(let j=0;j<194;j++)dot(r(W),r(96),0xe7f4ff,.25+r(5)*.13);
  }
  if(high){
    // Branches divide into gold-veined clusters above the last islands of rock.
    function bank(y,size,dark,mid,light){
      for(let i=0;i<60;i++){
        const x=r(W),radius=size+r(9);
        const py=y+round(sin(.06*x)*3)+r(8);
        orb(x,py,radius,light);orb(x,py+2,radius,mid);
        orb(x+2,py+6,radius-2,dark);
        for(let j=0;j<8;j++)box(x+r(radius*2)-radius,py+r(12)-6,r(9)+2,1,light,.26);
      }
      box(0,y+size,320,18,dark);
    }
    bank(61,9,0x9e9bb0,0xffdca1,0xffedb3);
    bank(76,13,0x586f92,0x9cabc3,0xe3c4b4);
    for(const [x,y,w] of [[216,60,10],[291,61,15],[73,71,49]]){
      for(let i=-w;i<=w;i++){
        const h=round((1-abs(i)/w)*(w*.7+r(7)))+2;
        box(x+i,y,1,h,r(3)===0?ink:0x263955);
        box(x+i,y,1,1+r(4),0x466069);
        box(x+i,y,1,1,0x95b572);
      }
    }
    function branch(x,y,u,v,w){
      const len=max(abs(x-u),abs(y-v));
      for(let i=0;i<=len;i++){
        const t=i/len,a=round(x+t*(u-x)),b=round(y+t*(v-y)),d=round(w*(1-t*.77));
        box(a-d,b-d,2*d+1,2*d+1,0x243453);
        box(a,b-d,d+1,2*d+1,0x7b625a);
        dot(a+d,b,0xf2b65e);
      }
    }
    for(let i=0;i<12;i++)branch(72,62,36+r(77),70,4);
    branch(72,65,66,45,8);branch(66,47,80,24,6);
    for(let i=0;i<14;i++){
      const x=15+r(110),y=23+r(19);
      branch(68,46+r(13),x,y+5,3);
      branch(x,y+5,x+6,y-4,2);
    }
    for(let i=0;i<220;i++){
      const x=71+r(126)-63,y=16+floor((x-71)**2/190)+r(20),w=3+r(7);
      const index=min(4,max(0,round((y-9)/9)+r(3)-1));
      const shades=[0xffdc7e,0xbdd67c,0x67bc86,0x227c71,0x185262];
      orb(x,y,w,shades[index]);orb(x-1,y+2,w-1,shades[min(index+1,4)]);
      for(let j=0;j<12;j++)box(x+r(10)-5,y+r(6)-5,r(5)+1,1,shades[max(0,index-1)],.40);
      for(let j=0;j<6;j++)box(x+r(15)-7,y+r(8)-8,r(4)+1,1,shades[max(0,index-1)],.85);
    }
    for(let n=0;n<290;n++){
      const x=11+r(120),y=14+floor((x-70)**2/200)+r(24);
      box(x,y,1+r(3),1,r(2)?0xf9de6b:0xcfe998,.25+r(5)*.12);
    }
    for(let i=0;i<5;i++){
      const x=28+r(84),y=50+r(9);
      box(x,y-14,1,14,0x618f62);spark(x,y,1,0xffd565);
    }
    for(let n=0;n<25;n++)spark(18+r(108),10+r(48),1,0xffe481);
    branch(74,60,72,50,1);
    spark(72,50,3,0xffecaa);glow(72,50,22,0xffbf59,.45);
    bank(96,8,0x283c60,0x4c6588,0x97a7bc);
  }

  // Foreground and the path under the party.
  for(const sign of [1,-1]){
    const edge=sign>0?0:W-1;
    for(let j=0;j<32;j++){
      const x=r(50),h=round((1-x/55)*(12+r(42)));
      fir(edge+sign*x,101-r(8),h,0x112540,snow?0x6588af:0x345161);
    }
    fir(edge+sign*6,101,sea?53:87,0x0a1b32,snow?0x698dac:0x243e50);
  }
  for(let x=0;x<W;x++){
    const v=abs(160-x)/160,y=96-round(8*v*v)+r(2);
    box(x,y,1,H-y,0x08162b);
    box(x,y,1,r(6)+3,snow?0x37547a:0x1a3343);
    box(x,y,1,r(3)+1,snow?0x739bba:0x35555a);
    if(!r(3))box(x,y-r(5),1,5,snow?0x6790ac:0x224452);
    if(!r(5))dot(x,y-2,snow?0xe1f9fc:0xa9a961);
    for(let j=0;j<3;j++)box(x,y+r(14),r(5)+1,1,0x547074,.22);
    if(v<.6+r(13)*.01){
      const h=round(98+v*v*18)+r(3);
      box(x,h,1,min(8,109-h),snow?0x364e6f:0x383345,.85);
      for(let j=0;j<3;j++)box(x,h+r(min(7,110-h)),r(6)+1,1,j?0x171c33:0x887065,.35);
    }
  }
  for(let i=0;i<18;i++){
    const x=r(W),y=68+r(33);
    if((!snow||restored)&&abs(x-160)>54){glow(x,y,4,0xff9340,.45);dot(x,y,0xffdf8c)}
  }
  for(let x=0;x<W;x++){
    const v=abs(160-x)/160;
    for(let y=0;y<H;y++){
      const middle=max(0,1-v*2.1)*min(.6,y/128);
      dot(x,y,0x051328,middle*.70+max(0,v-.66)*.94+max(0,y-98)*.014);
    }
  }
  if(snow){
    // The vase is still here on their return. It stands clear of all three travelers.
    box(259,102,16,2,ink,.78);
    box(262,95,10,7,ink);box(263,93,8,10,ink);box(263,95,8,6,0x405786);
    box(264,94,5,8,rim);box(264,92,6,3,stone);box(263,92,8,1,0xe3e9ee);
    for(const [dx,y] of [[-4,87],[3,85],[0,83],[1,88]]){
      for(let j=y;j<92;j++)dot(267+round(dx*(92-j)/(92-y)),j,0x78b487);
      const x=267+dx;
      orb(x,y,2,ink);box(x-1,y-1,3,3,dx?0xf09289:0xfff1d4);
      box(x-1,y-1,2,1,0xfff7df);dot(x,y,0xffc55c);
    }
    if(restored){
      glow(267,95,16,0xffb457,.38);
      for(const x of [57,97,152,196,227]){
        glow(x,86,22,0xffb35d,.25);
        glow(x,106,12,0xff9d46,.28);
      }
    }
  }
  if(caravan){
    // Two handcarts follow one another up the last incline to the city.
    function cart(x,y,cloak,pack){
      box(x-17,y-1,50,3,0x081122,.84);
      // Drawbar, tied bundles and the boards at the side.
      box(x-17,y-11,50,4,ink);box(x-15,y-10,46,2,0xc38653);
      for(const [dx,h,w,c] of [[-14,10,9,0x9a5936],[-2,8,13,pack],[-8,15,10,0xb8946a]]){
        const top=y-h-11;
        box(x+dx-1,top-1,w+2,9,ink);box(x+dx,top,w,7,c);
        box(x+dx,top,w,1,mix(c,0xffecb1,.7));box(x+dx+3,top,2,7,ink,.68);
      }
      box(x-18,y-16,35,7,ink);
      for(let i=0;i<3;i++)box(x-17,y-15+i*2,33,1,i?0xa25939:0xd3995b);
      for(const dx of [-15,-9,7,13])box(x+dx,y-17,2,9,0x744335);
      for(const dx of [-10,10]){
        orb(x+dx,y-5,5,ink);orb(x+dx,y-5,4,0xac7547);orb(x+dx,y-5,3,ink);
        box(x+dx-3,y-5,7,1,0x996341);box(x+dx,y-8,1,7,0x996341);
        dot(x+dx,y-5,0xffe2a9);
      }
      // A traveler leaning forward, one foot on the next stone.
      box(x+23,y-7,3,7,ink);box(x+28,y-7,3,6,ink);box(x+29,y-2,5,2,ink);
      box(x+22,y-16,10,11,ink);box(x+23,y-15,8,9,cloak);box(x+24,y-15,2,8,rim,.43);
      box(x+21,y-11,4,3,0xffc58d);
      box(x+26,y-23,8,8,ink);box(x+28,y-21,6,5,0xffcb96);dot(x+32,y-20,ink);
      box(x+25,y-24,9,4,cloak);box(x+23,y-21,13,2,ink);box(x+26,y-24,6,1,0xffdda0);
      lamp(x+16,y-16,3,2);
    }
    cart(108,110,0x556e9c,0x598688);cart(194,105,0xa34d47,0x7666a4);
  }
  frames[key]=image;
  ctx.putImageData(image,0,0);
}


// Reveal only the pixels that change between the two versions of the city.
// Keep the cached landscapes independent of this party and its element colors.
function giftaleCityWaking(canvas,party){
  giftaleRoadLandscape(canvas,4);
  giftaleRoadLandscape(canvas,7);
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const dark=giftaleRoadLandscape.frames[4],lit=giftaleRoadLandscape.frames[7];
  const W=canvas.width,H=canvas.height,frame=ctx.createImageData(W,H);
  const pixels=frame.data,lights=[];
  for(let i=0;i<pixels.length;i+=4){
    if(dark.data[i]===lit.data[i]&&dark.data[i+1]===lit.data[i+1]&&dark.data[i+2]===lit.data[i+2])continue;
    const x=i/4%W,y=Math.floor(i/4/W);
    lights.push([i,Math.hypot(x-240,(y-56)*1.55)]);
  }
  function glow(x,y,color,r,a){
    x=Math.round(x);y=Math.round(y);
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      const d2=dx*dx+dy*dy;
      if(d2>=r*r||x+dx<0||x+dx>=W||y+dy<0||y+dy>=H)continue;
      const t=a*(1-d2/(r*r))**3,i=((y+dy)*W+x+dx)*4;
      for(let k=0;k<3;k++)pixels[i+k]+=(color[k]-pixels[i+k])*t;
    }
  }
  const gold=[255,193,87],white=[255,251,218],threads=[];
  party.forEach((pair,index)=>pair.slice(0,2).forEach((hex,j)=>{
    const color=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const start=160+(index-(party.length-1)/2)*55;
    threads.push({start,color,index,sign:j?1:-1});
  }));
  const clamp=t=>Math.max(0,Math.min(1,t));
  function point({start,index,sign},t,ms){
    const arc=Math.sin(Math.PI*t);
    return [start+(240-start)*t+sign*(1-t)*8,
      57-t-(42-index*11)*arc+sign*(4+1.5*Math.sin(14*t-ms*.004))*arc];
  }
  function paint(ms,still=false){
    const reach=clamp((ms-1240)/1770)*300,front=clamp(ms/1380),tail=clamp((ms-1400)/740);
    pixels.set(dark.data);
    for(const [i,d] of lights){
      const t=still?1:clamp((reach-d)/24);
      for(let k=i;k<i+3;k++)pixels[k]+=(lit.data[k]-pixels[k])*t;
    }
    // Paired ribbons lift from the characters into the circular palace window.
    if(tail<1)for(const thread of threads){
      const {color}=thread;
      for(let step=Math.ceil(150*tail);step<=150*front;step++){
        const t=step/150,[x,y]=point(thread,t,ms);
        const alpha=(still ? .63 : 1)*clamp((t-tail)*10+.35);
        if(step%4===0)glow(x,y,color,6,.33*alpha);
        glow(x,y,color,2,.96*alpha);
        if(step%24===0)glow(x,y,white,1,alpha);
      }
      if(!still&&front<1){
        const [x,y]=point(thread,front,ms);
        glow(x,y,color,9,.8);glow(x,y,white,3,1);
      }
    }
    const bloom=clamp((ms-1110)/360)*clamp((2380-ms)/800);
    if(bloom>0){
      glow(240,56,gold,34,bloom*.8);glow(240,56,white,11,bloom);
      for(let j=0;j<18;j++){
        const d=(ms-1110)*.045*(j%3+2)/4;
        glow(240+d*Math.cos(3.49*j),56+d*Math.sin(3.49*j),white,2,bloom);
      }
    }
    ctx.putImageData(frame,0,0);
  }
  if(typeof requestAnimationFrame!=='function'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    paint(1380,true);return;
  }
  ctx.putImageData(dark,0,0);
  let start,last=-100;
  function next(time){
    if(!canvas.isConnected)return;
    start??=time;
    const ms=time-start;
    if(ms>=3060){ctx.putImageData(lit,0,0);return}
    if(ms-last>=1000/30){paint(ms);last=ms}
    requestAnimationFrame(next);
  }
  requestAnimationFrame(next);
}
