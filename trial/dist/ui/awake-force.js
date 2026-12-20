// Awakening effects for the little 320 x 200 stage. The two layers share a
// clock, so every shard, wave and spark follows the same path on replay.
function giftaleAwakeForce(ctx,core,p,t,front) {
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos, round=Math.round;
  const mod=x=>x-Math.floor(x);
  const seed=i=>mod(sin(613*i+32.5)*14868.74);
  function fade(a,b,x=p){
    const r=Math.min(1,Math.max(0,(x-a)/(b-a)));
    return r*r*(3-2*r);
  }
  const rise=fade(0,.27), awake=fade(.22,.59);
  const flash=fade(.36,.51)*(1-fade(.56,.84));
  const peak=fade(.22,.55)*(1-fade(.62,1));
  const breathe=sin(t*2.2);
  const white='#fff8d7';
  if(p<=0)return;
  function box(x,y,w,h,c) {
    if(w<=0||h<=0)return;
    ctx.fillStyle=c;
    ctx.fillRect(round(x),round(y),round(w),round(h));
  }
  function soft(x,y,r,c,a,stretch=1){
    if(a<=0||r<1)return;
    ctx.save();
    ctx.globalAlpha*=Math.min(a,1);
    ctx.translate(round(x),round(y));ctx.scale(1,stretch);
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,c);g.addColorStop(1,c+'00');
    ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
  }
  function gleam(x,y,r,c){
    r=round(r);if(r<1)return;
    box(x-r,y,2*r+1,1,c);box(x,y-r,1,2*r+1,c);
    if(r>2){box(x-1,y-1,3,3,c);box(x,y,1,1,white)}
  }
  function ray(x,y,u,v,c,s=1){
    const dx=u-x,dy=v-y,n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)));
    ctx.fillStyle=c;
    for(let i=0;i<=n;i++)ctx.fillRect(round(x+dx*i/(n||1)),round(y+dy*i/(n||1)),s,s);
  }
  function disc(x,y,r,c,h=r){
    h=round(h);
    if(h<=0)return;
    ctx.fillStyle=c;
    for(let i=-h;i<=h;i++){
      const w=round(Math.sqrt(1-(i/(h+.25))**2)*r);
      ctx.fillRect(round(x)-w,round(y)+i,2*w+1,1);
    }
  }
  function orbit(x,y,r,h,c,a=0,b=tau){
    const n=Math.ceil(Math.max(r,h)*1.1*(b-a));
    ctx.fillStyle=c;
    for(let i=0;i<=n;i++){
      const q=a+(b-a)*i/(n||1);
      ctx.fillRect(round(x+r*cos(q)),round(y+h*sin(q)),1,1);
    }
  }
  ctx.save();
  const alpha=ctx.globalAlpha*rise;
  const opacity=a=>ctx.globalAlpha=alpha*Math.min(1,Math.max(0,a));
  opacity(1);
  if(core==='blast'){
    // One collapsing ignition point, hot outward shock and rising lobes
    // of gas. A cooler, scalloped edge gives each fire cloud its volume.
    const ignition=fade(.18,.36), blast=fade(.34,.56);
    const hot='#fff290', fuel='#ff8728', red='#ff4b24';
    if(!front){
      soft(160,104,164,'#f83218',.48+.28*flash);
      const windup=rise*(1-fade(.33,.44));
      if(windup>0){
        opacity(windup);
        for(let i=0;i<60;i++){
          const a=tau*seed(i), r=(165-100*ignition)*mod(seed(i+92)-t*.8)+10;
          ray(160+cos(a)*r,114+sin(a)*r,160+cos(a)*(r+7),114+sin(a)*(r+7),i%3?fuel:hot);
        }
        soft(160,104,74,hot,windup);
      }
      opacity(fade(.26,.4));
      for(let i=0;i<31;i++){
        const a=Math.PI*(1+(i+.2)/31), l=(91+seed(i)*118)*(.2+.8*blast);
        const x=160+cos(a)*l, y=131+sin(a)*l*.86;
        const n=Math.max(1,round(Math.max(Math.abs(x-160),Math.abs(y-131))));
        for(let k=0;k<=n;k++){
          const u=k/n,xx=160+u*(x-160),yy=131+u*(y-131);
          if(xx<0||xx>319||yy<0)break;
          const w=round(4*(1-u));
          if(w>0)box(xx-w,yy-w,w*2+1,w*2+1,i%2?fuel:red);
          if(i%2===0||w===0)box(xx,yy,1,1,hot);
        }
      }
      // Offset explosions leave silhouettes of hot fragments in the gaps.
      for(let i=0;i<18;i++){
        const a=Math.PI*(1+(i+.3)/18), d=seed(i+64);
        const phase=fade(.29+d*.11,.48+d*.1), rr=phase*(.68+.32*peak);
        const x=160+cos(a)*rr*(107+30*d);
        const y=136+sin(a)*rr*(82+18*d)+4*sin(5*t+i);
        const r=rr*(18+16*seed(i+43)+3*sin(6*t-i));
        disc(x,y,r+2,'#a62c37');disc(x,y,r,'#ff5224');
        disc(x-3*cos(a),y+3,r*.84,fuel);disc(x-7*cos(a),y+8,r*.63,hot);
        disc(x+sin(i)*r*.7,y-5,r*.18,hot);
      }
      for(let layer=0;layer<3;layer++){
        const c=[red,'#ffaf31','#fff5a2'][layer];
        for(let j=-48;j<=48;j++){
          const x=j*3;
          const edge=1-Math.abs(x)/157;
          const h=blast*(27+edge*(65+18*flash)-layer*18+14*sin(x*.08-t*6)+9*sin(x*.24+t*7));
          box(160+x,148-h,3,h,c);
        }
      }
      soft(160,110,146,white,flash*.84);
    }else{
      // The leading rim leaves the frame as the embers fall back.
      const shock=fade(.34,.7);
      opacity(Math.sin(shock*Math.PI));
      orbit(160,148,193*shock,36*shock,hot);
      orbit(160,149,186*shock,33*shock,white);
      opacity(awake);
      soft(160,154,119,fuel,.72,.14);
      for(let i=0;i<74;i++){
        const a=seed(i+82)*3.1, u=mod(seed(i+18)+.61*t);
        const x=160+cos(a)*(25+u*(80+85*seed(i)));
        const y=148-u*(120+190*sin(a))+171*u*u;
        if(Math.abs(x-160)<21&&y>75)continue;
        const c=i%3===0?'#ffcf50':i%3===1?red:white;
        ray(x,y,x-6*cos(a),y+5-10*u,c,i%7===0?2:1);
        if(i%8===0)gleam(x,y,3,c);
      }
    }
  }else if(core==='light'){
    // Pierced tracery and three illuminated lancets open over the water.
    const gold='#ffd266', rim='#fff5bc', bronze='#d3913e';
    const cy=74+(1-awake)*35;
    if(!front){
      soft(160,76,167,'#ffaf22',.72);
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const x=160+side*(75+j*38), top=41+j*22, down=152-top;
          opacity(fade(.08+j*.05,.45+j*.05));
          box(x-16,top+27,33,down-27,'#9b6a3d7a');
          for(let k=-1;k<2;k++){
            const xx=x+k*10;
            const y=top+17+Math.abs(k)*7;
            box(xx-3,y,7,152-y,'#ffd47370');
            box(xx,y,1,152-y,rim);
          }
          for(const dir of [-1,1]){
            const xx=x+dir*17;
            box(xx,top+25,2,152-top-25,gold);
            box(xx-2,top+25,6,3,rim);
            ray(xx,top+25,x+dir*11,top+10,gold,2);
            ray(x+dir*11,top+10,x,top,rim,2);
            box(xx-3,146,8,7,gold);
          }
          gleam(x,top,4,gold);
        }
      }
      opacity(1);
      const r=23+39*awake+6*peak;
      disc(160,cy,r+3,'#70482f99');
      disc(160,cy,r-3,'#ffb83475');
      for(let i=0;i<16;i++){
        const a=i*tau/16, k=tau/32;
        const x=160+cos(a)*r*.9,y=cy+sin(a)*r*.9;
        for(const side of [-1,1]){
          const u=160+cos(a+k*side)*r*.61,v=cy+sin(a+k*side)*r*.61;
          ray(x,y,u,v,gold,2);ray(u,v,160,cy,rim);
        }
        gleam(x,y,2+sin(t*2+i),rim);
        if(i%2===0)ray(x,y,160+cos(a)*r*1.25,cy+sin(a)*r*1.25,gold);
      }
      for(const k of [.32,.63,.96,1,1.05])orbit(160,cy,r*k,r*k,k===1?rim:gold);
      soft(160,cy,99,'#fff6c2',.9);
      // Slanted window shafts and a bright central vertical column.
      for(let j=-4;j<=4;j++){
        const x=160+j*26+7*sin(.8*t+j),w=6+9*flash;
        opacity(.12+.19*peak+.06*sin(t+2*j));
        ctx.fillStyle=white;
        ctx.beginPath();ctx.moveTo(x-w,0);ctx.lineTo(x+w,0);
        ctx.lineTo(x+14*j+2*w,158);ctx.lineTo(x+14*j-2*w,158);ctx.fill();
        opacity(.35);ray(x,0,x+14*j,158,rim);
      }
      opacity(1);gleam(160,cy-23,13+4*breathe,white);
      soft(160,71,115,white,.64*flash);
    }else{
      opacity(awake);
      soft(160,155,129,gold,.85,.17);
      orbit(160,155,72+breathe*5,9,rim);
      orbit(160,155,82+breathe*5,11,bronze);
      for(let i=0;i<46;i++){
        const u=mod(seed(i)+.17*t),x=18+seed(i+39)*284;
        const y=169-u*166;
        if(Math.abs(x-160)<20&&y>75)continue;
        gleam(x,y,(2.5+2*sin(i*5+t*3))*sin(u*Math.PI),i%3?rim:gold);
      }
    }
  }else if(core==='dark'){
    // The shadow rises from the floor. Starlight and the crescent are
    // revealed through moving banks of night, behind the character.
    const dusk=fade(.01,.43), reveal=fade(.18,.54), violet='#a891ff';
    const black='#08071c', moonX=157, moonY=36+51*(1-reveal)+1.4*sin(t*1.5);
    if(!front){
      const edge=149-182*dusk;
      opacity(.96);
      for(let x=0;x<320;x+=2){
        const y=edge+13*sin(x*.045+2*t)+8*cos(x*.091-t)+.2*(120-Math.abs(x-160));
        box(x,y,2,146-y,black);
        if(dusk<1)box(x,y-2,2,2,'#8a63ce');
      }
      opacity(dusk);
      soft(162,106,208,'#5730a4',.8,.49);
      soft(160,106,119,'#ae6ce3',.5,.37);
      // Distant star belt, mostly pinpricks with a few bright guide stars.
      for(let i=0;i<192;i++){
        const x=320*mod(seed(i+95)+.006*t);
        const y=i<86?seed(i+41)*118:91-.27*x+13*sin(.04*x)+(seed(i+43)-.5)*41;
        if(y<1||y>119||(x-moonX)**2+(y-moonY)**2<650)continue;
        const glint=.5+.5*sin(t*(1.1+seed(i+8))+i*4);
        opacity(dusk*(.28+.7*glint));
        if(i%14===0)gleam(x,y,1+glint*1.5,i%4?'#fff4d0':'#d6caff');
        else box(x,y,1,1,i%3?'#b29efa':'#fff7ee');
      }
      opacity(reveal);
      const r=round(14+9*reveal+3*peak);
      soft(moonX,moonY,88,'#865aff',.77);
      soft(moonX-7,moonY+7,45,'#d4b6ff',.66);
      // Carve the waxing edge by scanline: leave the upper right dark.
      for(let y=-r;y<=r;y++){
        const w=round(Math.sqrt(r*r-y*y));
        const bite=r*r-(y+9)*(y+9);
        const last=bite<0?w:Math.min(w,round(10-Math.sqrt(bite)));
        if(last< -w)continue;
        const len=last+w+1;
        box(moonX-w,moonY+y,len,1,'#9979f9');
        box(moonX-w,moonY+y,Math.max(1,len*.77),1,'#ddceff');
        box(moonX-w,moonY+y,Math.min(2,len),1,'#fff9dc');
      }
      const sx=moonX+12,sy=moonY-3;
      soft(sx,sy,15,'#ffd578',.72);
      gleam(sx,sy,4+1.1*breathe,'#ffe69a');
      box(sx,sy-7,1,15,white);
      // Uneven, parallax bands of cloud and distant ridgelines.
      for(let k=0;k<3;k++){
        opacity(dusk*(.47+.2*k));
        for(let j=0;j<9;j++){
          const x=mod(seed(k*21+j)+t*(.006+k*.004))*400-40;
          const y=58+k*19+round(8*sin(j*1.3+k));
          const l=10+32*seed(j+k*7);
          box(x-l,y,l*2,2,k?'#9676cf':'#7f68c3');
          box(x-l*.53,y-2,l,3,'#5d4eaa');
          box(x-l*1.3,y+4,l*.76,1,'#bca8e8');
        }
      }
      for(let k=0;k<3;k++){
        opacity(dusk);
        for(let x=0;x<320;x+=2){
          const y=110+10*k+13*sin(x*.032+k*2)+6*cos(x*.088-k*3)+2*seed(x)-.17*Math.abs(x-160);
          box(x,y,2,145-y,['#362368','#1d1747','#0e0c2c'][k]);
        }
      }
      // Conifers with a narrow violet rim, framing the moonlit clearing.
      for(let i=0;i<28;i++){
        const x=i*12+seed(i+3)*5,h=round(8+Math.abs(x-160)*.4*seed(i+1));
        for(let j=0;j<h;j+=2){
          const w=round((.09+(j%10)*.016)*j+seed(j+i)*2);
          box(x-w,141-h+j,w*2+1,3,'#0a0a21');
          if(j%10===8)box(x+Math.sign(160-x)*w,141-h+j,2,1,'#51427b');
        }
      }
      soft(160,137,97,'#8a56f4',.5,.35);
    }else{
      // Foot-level shadow curls upward at the two edges, never over the face.
      const swell=fade(.04,.39);
      opacity(swell);
      soft(160,164,152,'#140d31',.97,.22);
      for(const s of [-1,1]){
        for(let k=0;k<3;k++){
          const span=57+k*37, phase=t*1.65+k*2+s;
          for(let j=-60;j<77;j++){
            const u=j/76;
            const x=160+s*(span+u*21+sin(phase+u*6)*13+17*cos(4*u+k));
            const y=174-u*(38+28*k+17*peak)*(u<0?1:swell);
            if(y>200)continue;
            const w=(24+7*cos(phase+u*9))*(1-u)**1.3;
            box(x-w,y,w*2+2,2,'#593999');
            box(x-w+1,y,2*w,2,black);
          }
        }
        for(let i=0;i<24;i++){
          const u=mod(seed(i+88)+t*(.1+.08*seed(i+91)));
          const x=160+s*(48+100*seed(i+19)+9*sin(i+t*2+u*6));
          opacity(swell*sin(Math.PI*u));
          box(x,170-u*100,1+i%2,2+i%3,i%4?violet:'#e9dcff');
        }
        opacity(swell);
      }
      opacity(reveal);
      orbit(160,153,43+3*breathe,8,'#ac8dff',0,Math.PI);
    }
  }else if(core==='magnet'){
    // Two currents fold inwards. The flux collects in narrow cusps, then
    // spills over the arch above the mage as a pair of luminous filaments.
    const pull=fade(.04,.52), join=fade(.28,.55);
    const dx=127-51*pull+4*breathe-11*peak;
    const cy=98+3*sin(t*2), crest=44+4*sin(t*3.1)-7*peak;
    const wave=fade(.1,.44), reach=fade(.16,.53);
    for(const side of [-1,1]){
      const cx=160+side*dx, hot=side<0?'#ff254c':'#237eff';
      const tip=side<0?'#ff8984':'#49dfff',coreLight=side<0?'#ffebc7':'#deffff';
      const tilt=side*4;
      const y0=cy+tilt;
      if(!front){
        opacity(.84);
        soft(cx,y0,82,hot,.68+.26*flash);
        soft(cx,y0,26,tip,.76);
        // Nested flux loops carry the highlights toward the pinch.
        for(let k=0;k<5;k++){
          const spread=25+9*k+3*sin(2*t+k*.8),ht=24+k*11+3*breathe;
          const at=u=>{
            const a=u*tau, s=sin(a), w=1-cos(a);
            return [cx+side*(spread*w*.5-23*s*s+8*s),y0-ht*s+tilt*w*1.3];
          };
          let [x,y]=at(0);
          const flow=mod(t*(.6-.055*k)+.25*k+.12*side);
          for(let i=1;i<=58;i++){
            const u=i/58,[nx,ny]=at(u);
            const pulse=1-mod(flow-u);
            opacity(.5+.45*pulse);
            ray(x,y,nx,ny,k%2?tip:hot,pulse>.78?2:1);
            if(pulse>.9)ray(x,y,nx,ny,coreLight);
            x=nx;y=ny;
          }
        }
        for(let k=0;k<5;k++){
          const ht=[84,71,33,-29,-78][k]+5*sin(2*t+k), bow=(k===2||k===3)?-11:15;
          let x=cx,y=y0;
          for(let i=1;i<=34;i++){
            const u=i/34,q=u*Math.PI*.5;
            const nx=160+side*(dx*cos(q)+bow*sin(2*q)),ny=cy+tilt*cos(q)-ht*sin(q);
            opacity(wave*(.49+.26*sin(u*4-t*4+k)));
            ray(x,y,nx,ny,tip);
            x=nx;y=ny;
          }
        }
        // Draw the branches first; keep the bright central strand unbroken.
        if(reach>0)for(const k of [1,-1,0]){
          const trail=[[cx,y0]];
          for(let i=1;i<=38;i++){
            const u=i/38*reach,a=u*Math.PI*.5;
            const x=cx-side*dx*(1-cos(a));
            const y=y0+(crest-y0)*sin(a)+sin(u*Math.PI)*(
              6*sin(u*9-t*5+side+k*1.8)+3.5*sin(u*22-t*7+k)+1.5*sin(u*42+t*8)+11*k);
            trail.push([x,y]);
          }
          function stroke(w,c,strength){
            opacity(strength);
            for(let i=1;i<trail.length;i++){
              const [x,y]=trail[i-1],[nx,ny]=trail[i];
              ray(x-w,y-w,nx-w,ny-w,c,w*2+1);
            }
          }
          if(k===0){
            stroke(3,hot,.83);stroke(2,tip,.66);stroke(0,coreLight,1);
          }else{
            stroke(1,hot,.6);stroke(0,tip,.89);
          }
        }
        soft(cx,y0,15,tip,.74);
      }else{
        opacity(awake);
        soft(160+side*34,154,61,hot,.68,.14);
        for(let k=1;k>=0;k--){
          let x=cx,y=y0;
          for(let i=1;i<=44;i++){
            const u=i/44*reach,a=u*Math.PI*.5;
            const nx=cx-side*dx*(1-cos(a));
            const ny=y0+(164-y0)*sin(a)+sin(u*Math.PI)*(3*sin(u*18-t*4+side)+sin(u*29-t*6));
            ray(x-k,y-k,nx-k,ny-k,k?hot:tip,2*k+1);
            x=nx;y=ny;
          }
        }
      }
    }
    if(!front){
      // The waves join just above the head. A fan of charged streaks
      // escapes the pinch at the same beat as the flash in the score.
      opacity(join);
      soft(160,crest,48,'#b87aff',.58,.56);
      soft(160,crest,36+30*peak,'#f6cdff',.85,.075);
      soft(160,crest,15,'#fff5ff',.85);
      for(let i=0;i<16;i++){
        const u=mod(t*(.75+seed(i)*.58)+seed(18+i));
        const a=tau*seed(i+4),dist=8+u*(22+32*peak);
        const vx=cos(a),vy=sin(a)*.8;
        opacity(join*(1-u));
        ray(160+vx*dist,crest+vy*dist,160+vx*(dist+5),crest+vy*(dist+5),vx<0?'#ffbdc3':'#aefbff');
      }
    }
  }else if(core==='sound'){
    // One pulse radiates from the caster on each half-beat. The wavefront
    // lifts the dust just as it passes, with a quieter echo on the way out.
    const coral='#ff4e93', shell='#ffb2d7', light='#fff0be', rose='#dd328e';
    const emit=fade(.02,.23), strength=fade(.13,.5);
    const rate=t/.502;
    const center=108-6*peak;
    const overtone=sin(t*tau/.502);
    if(!front){
      soft(160,center,176,'#ae157c',.64+.19*flash,.69);
      soft(160,center,105,'#ffb77f',.45+.28*flash,.6);
      // A ring sweeping toward the ceiling and across the platform.
      for(let i=0;i<3;i++){
        const q=(mod((rate-i)/3));
        if(rate<i)continue;
        const radius=12+q*189;
        opacity(emit*(1-q)*.52);
        orbit(160,center,radius,radius*.85,shell);
        orbit(160,center,radius-3,radius*.85-3,coral);
      }
      for(const side of [-1,1]){
        // Offset the bright ridge and the trough one pixel at a time.
        // Leave dark gaps so wavefronts read at phone size too.
        for(let k=0;k<3;k++){
          const u=mod((rate-k)/3);
          if(rate<k)continue;
          const r=23+u*140, amp=(1-fade(.71,1,u))*emit;
          const tip=1+.27*strength;
          const x=160+side*r;
          opacity(amp);
          soft(x,center,19,coral,.61,2.9);
          for(let j=-54;j<=54;j++){
            const a=j/54*tip, d=cos(a), xx=160+side*r*d;
            const y=center+sin(a)*(19+r*.48);
            const w=fade(0,.29,1-Math.abs(j)/54);
            opacity(amp*w);
            box(xx-4,y,9,2,'#ffa7bc27');
            box(xx-1,y,3,2,coral);
            box(xx,y,1,2,j%6?shell:white);
            box(xx-side*5,y,1,1,'#ff9add');
            if(j%9===0)box(xx+side*5,y,2,1,light);
          }
        }
        // Two layers of pressure oscillate in phase and out of phase.
        // Their brightest strand follows the moving antinodes.
        for(let layer=2;layer>=0;layer--){
          let y0=center;
          for(let i=0;i<=160;i++){
            const x=160+i*side;
            const edge=fade(0,22,i)*(1-fade(121,169,i));
            const phase=i*.114-t*12.5+layer*.62;
            const a=(13+17*strength+10*peak)*edge*(.69+.31*cos(i*.075-t*6.26));
            const y=center+(sin(phase)+sin(phase*2.03)*.17)*a*(1-layer*.17)+layer*2;
            opacity(emit*(.38+.62*edge)*(layer===0?1:.63));
            const top=Math.min(y,y0),dy=Math.abs(y-y0)+1;
            if(layer===0){
              box(x,top-4,1,dy+8,'#ff4d844b');
              box(x,top-1,1,dy+2,coral);
              box(x,top,1,dy,light);
              if(i%8===0)box(x,y-1,1,3,white);
            }else box(x,top,1,dy,layer===1?shell:'#ff5ed5');
            y0=y;
          }
        }
        // Concentric bands of fine grit: displacement falls off behind
        // each front. No random sampling, so pausing and replaying match.
        for(let i=0;i<62;i++){
          const r=28+seed(i+5)*128,u=mod(r/46.67-rate);
          const d=seed(i+9)-.5,x=160+side*(r+4*cos(t*9+d)),y=center+d*(60+r*.69);
          opacity(emit*(.24+.76*u));
          box(x,y,u>.84?3:1,1,i%2?shell:light);
        }
      }
    }else{
      opacity(emit);
      soft(160,155,102,coral,.74,.16);
      for(let j=0;j<3;j++){
        const u=mod((rate-j)/3);
        if(rate<j)continue;
        const r=20+135*u;
        opacity(emit*(1-u)*.94);
        orbit(160,152,r,5+r*.19,coral,0,Math.PI);
        orbit(160,152,r-1,4+r*.19,light,0,Math.PI);
      }
      // Snap a narrow pulse through the stone when the resonance peaks.
      const hit=fade(.53,.7);
      if(hit>0&&hit<1){
        opacity(sin(hit*Math.PI));
        orbit(160,center,40+140*hit,33+104*hit,white);
      }
      for(let i=0;i<36;i++){
        const dist=31+seed(i+20)*115, side=i%2?1:-1;
        const u=mod(rate-(dist-23)/46.67), lift=sin(u*Math.PI);
        const x=160+side*(dist+lift*4),y=156+seed(i+17)*8-lift*(7+22*seed(i))*(1+.42*peak);
        opacity(strength*(.45+.54*lift));
        box(x-1,y,3,3,'#5b244c');box(x-1,y,3,1,i%3?coral:shell);
        if(i%6===0)gleam(x,y-3,1+lift,light);
      }
      opacity(emit);
      soft(160,center+9,11+overtone*3,'#ffd4c4',.68);
      gleam(160,center+9,3+1.4*overtone,white);
    }
  }
  ctx.restore();
}
