// Giftale original synthesized score and effects. No external recordings or assets.
const giftaleAudio=(()=>{
 // Only the stand-alone sound room opts in. Never read/write player settings there.
 const audition=document.currentScript?.hasAttribute?.('data-audition')===true;
 let meter=null;
 const inGallery=!!document.body?.classList?.contains('aw-theatre');
 const key=inGallery?'giftale-gallery-audio-v1':'giftale-audio-v1',defaults={bgm:30,se:50,mute:false};
 const clamp=v=>Math.max(0,Math.min(100,Number.isFinite(+v)?+v:0));
 let settings={...defaults};if(!audition)try{let x=JSON.parse(localStorage.getItem(key)||'null');if(x)settings={bgm:clamp(x.bgm??30),se:clamp(x.se??50),mute:x.mute===true}}catch(e){}
 // Eight bars each; melody pairs are MIDI pitch and duration in beats. 0 is a rest.
 const tracks={
 lab:{bpm:72,chords:[[57,60,64],[53,57,64],[55,59,62],[52,56,59],[57,60,67],[53,57,60],[50,53,57],[52,56,59]],melody:[[76,2,72,1,74,1],[77,1,81,2,76,1],[79,2,74,2],[71,1,76,2,0,1],[81,2,79,1,76,1],[77,2,72,2],[74,1,77,2,74,1],[76,2,71,1,0,1]]},
 title:{bpm:76,chords:[[57,60,64],[53,57,60],[60,64,67],[55,59,62],[57,60,64],[53,57,60],[50,53,57],[52,56,59]],melody:[[76,1,72,1,74,1,76,1],[77,2,76,1,72,1],[79,1,76,1,74,1,72,1],[71,2,74,2],[76,1,81,1,79,1,76,1],[77,2,72,2],[74,1,77,1,76,1,74,1],[71,2,72,1,0,1]]},
 home:{bpm:96,chords:[[60,64,67],[55,59,62],[57,60,64],[53,57,60],[60,64,67],[52,55,59],[53,57,60],[55,59,62]],melody:[[72,1,76,1,79,1,76,1],[74,1,71,1,67,2],[69,1,72,1,76,1,79,1],[77,2,76,1,72,1],[72,1,76,1,84,1,79,1],[76,1,74,1,71,2],[72,1,74,1,77,1,76,1],[74,2,71,1,0,1]]},
 explore:{bpm:94,chords:[[57,60,64],[55,59,62],[53,57,60],[52,55,59],[57,60,64],[60,64,67],[50,53,57],[52,56,59]],melody:[[69,1,72,1,76,2],[74,1,71,1,67,2],[69,1,72,1,77,2],[76,2,71,2],[72,1,76,1,81,1,79,1],[76,2,74,1,72,1],[74,1,77,1,74,2],[71,1,76,1,68,1,0,1]]},
 battle:{bpm:132,chords:[[57,60,64],[57,60,64],[53,57,60],[55,59,62],[57,60,64],[53,57,60],[50,53,57],[52,56,59]],melody:[[69,.5,69,.5,72,1,76,.5,74,.5,72,1],[69,1,76,.5,79,.5,76,1,72,1],[77,1,76,.5,74,.5,72,1,69,1],[71,.5,74,.5,79,1,74,1,71,1],[81,1,76,.5,72,.5,76,1,79,1],[77,.5,76,.5,72,1,69,1,72,1],[74,.5,77,.5,81,1,77,1,74,1],[76,1,71,1,68,1,0,1]]},
 boss:{bpm:144,chords:[[50,53,57],[46,50,53],[48,52,55],[45,49,52],[50,53,57],[46,50,53],[43,46,50],[45,49,52]],melody:[[74,.5,74,.5,77,1,81,.5,80,.5,77,1],[70,.5,74,.5,77,1,82,1,81,1],[72,.5,76,.5,79,1,76,1,72,1],[73,.5,76,.5,81,1,76,.5,73,.5,69,1],[86,1,81,.5,77,.5,74,1,77,1],[82,1,81,.5,77,.5,74,1,70,1],[79,.5,77,.5,74,1,70,1,67,1],[69,.5,73,.5,76,1,81,1,0,1]]},
 story:{bpm:82,chords:[[60,64,67],[57,60,64],[53,57,60],[55,59,62],[52,55,59],[57,60,64],[53,57,60],[55,59,62]],melody:[[76,2,74,1,72,1],[69,2,72,2],[77,2,76,1,72,1],[74,3,0,1],[71,1,76,1,79,2],[81,2,76,2],[77,1,76,1,72,2],[74,2,71,1,0,1]]},
 ending:{bpm:88,chords:[[60,64,67],[55,59,62],[57,60,64],[53,57,60],[60,64,67],[55,59,62],[53,57,60],[55,59,62]],melody:[[72,1,76,1,79,2],[74,1,79,1,83,2],[81,2,76,1,72,1],[77,3,0,1],[84,2,79,1,76,1],[83,2,79,2],[81,1,77,1,76,1,72,1],[74,2,79,1,0,1]]}
 };
 const labels={lab:'魔法陣研究所',title:'旅のはじまり',home:'帰る場所',explore:'未知なる道',battle:'魔法の戦い',boss:'立ちはだかる者',story:'出会い',ending:'新たな旅立ち'};
 let ctx=null,master=null,bgm=null,se=null,musicBus=null,timer=null,desired=audition?null:'title',override=null,playing=null,next=0,bar=0,duckUntil=0,fxRef=null,fxCells=0,fxImpact='',lastBattle=null,lastStep='',lastSE={},visible=document.visibilityState!=='hidden',activated=false;
 const freq=m=>440*Math.pow(2,(m-69)/12);
 const now=()=>ctx.currentTime;
 function apply(){if(!ctx)return;let t=now();master.gain.setTargetAtTime(settings.mute?0:.7,t,.025);bgm.gain.setTargetAtTime(settings.bgm/100,t,.04);se.gain.setTargetAtTime(settings.se/100,t,.025)}
 function init(){if(ctx&&ctx.state!=='closed')return true;let C=window.AudioContext||window.webkitAudioContext;if(!C)return false;try{ctx=new C();master=ctx.createGain();bgm=ctx.createGain();se=ctx.createGain();let limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=4;bgm.connect(master);se.connect(master);master.connect(limiter);if(audition){meter=ctx.createAnalyser();meter.fftSize=1024;meter.smoothingTimeConstant=.67;limiter.connect(meter);meter.connect(ctx.destination)}else limiter.connect(ctx.destination);ctx.onstatechange=()=>{sync();updateButton()};apply();return true}catch(e){ctx=null;return false}}
 function voice(bus,m,t,len,amp,type='triangle',end=m){if(!m||!ctx||!bus)return;let o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq(m),t);if(end!==m)o.frequency.exponentialRampToValueAtTime(freq(end),t+len);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0001,amp),t+Math.min(.025,len*.25));g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(bus);o.start(t);o.stop(t+len+.025);o.onended=()=>{o.disconnect();g.disconnect()}}
 function noise(bus,t,len,amp,hz=1000,filter='lowpass'){if(!ctx||!bus)return;let n=Math.ceil(ctx.sampleRate*len),buf=ctx.createBuffer(1,n,ctx.sampleRate),data=buf.getChannelData(0);for(let i=0;i<n;i++)data[i]=Math.random()*2-1;let src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=buf;f.type=filter;f.frequency.value=hz;g.gain.setValueAtTime(amp,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);src.connect(f);f.connect(g);g.connect(bus);src.start(t);src.stop(t+len);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()}}
 function stopMusic(){if(timer!==null){clearInterval(timer);timer=null}if(musicBus&&ctx){let old=musicBus;old.gain.setTargetAtTime(0,now(),.035);setTimeout(()=>{try{old.disconnect()}catch(e){}},180)}musicBus=null;playing=null}
 function scheduleBar(track,index,t){let beat=60/track.bpm,c=track.chords[index],m=track.melody[index],fast=track.bpm>=120,bus=musicBus,offset=0;
  for(let i=0;i<m.length;i+=2){let p=m[i],d=m[i+1];if(p){voice(bus,p,t+offset*beat,d*beat*.91,fast?.085:.105,fast?'triangle':'triangle');if(!fast)voice(bus,p+12,t+offset*beat+.012,d*beat*.58,.017,'sine')}offset+=d}
  for(let i=0;i<8;i++){let at=t+i*beat/2;voice(bus,c[i%3],at,beat*.43,fast?.038:.05,'triangle');if(fast&&i%2===0)voice(bus,c[0]-12,at,beat*.37,.07,'triangle');if(fast&&i%2===1)noise(bus,at,.045,.024,1800)}
  if(!fast){for(let n of c)voice(bus,n-12,t,beat*3.85,.03,'sine');voice(bus,c[0]-12,t,beat*1.8,.055,'triangle');voice(bus,c[0]-12,t+2*beat,beat*1.8,.05,'triangle')}
  if(fast)for(let i of [0,2])voice(bus,c[0]-24,t+i*beat,.12,.07,'sine',c[0]-30);
 }
 function tick(){if(!ctx||ctx.state!=='running'||!musicBus||!playing)return;let t=now(),track=tracks[playing],length=240/track.bpm;if(next<t-.15)next=t+.04;while(next<t+.18){scheduleBar(track,bar,next);next+=length;bar=(bar+1)%track.chords.length}}
 // The awakening uses its own cancellable SE bus. Its wall-clock start
 // also lets a first touch halfway through a silent preview join in sync.
 let awakening=null,windBuffer=null;
 const clock=()=>performance.now()/1000;
 function releaseAwakeningSound(){
  const a=awakening;
  if(!a?.bus)return;
  const bus=a.bus,t=bus.context.currentTime;
  bus.gain.setTargetAtTime(0,t,.006);
  for(const src of a.sources){try{src.stop(t+.032)}catch(e){}}
  a.sources.clear();
  setTimeout(()=>bus.disconnect(),48);
  a.bus=null;
 }
 function endAwakening(){
  if(!awakening)return;
  clearTimeout(awakening.timer);
  releaseAwakeningSound();
  awakening=null;
  sync();
 }
 function awaken(core,elapsedSeconds=0){
  if(awakening){
   clearTimeout(awakening.timer);
   releaseAwakeningSound();
  }
  const offset=Math.min(6.15,Math.max(0,Number(elapsedSeconds)||0));
  const a=awakening={core,start:clock()-offset,bus:null,sources:new Set()};
  a.timer=setTimeout(()=>{if(awakening===a)endAwakening()},(6.15-offset)*1000);
  sync();
  if(activated&&ctx?.state!=='running')unlock();
 }
 function playAwakeningSound(){
  const a=awakening;
  if(!a||a.bus||!visible||ctx?.state!=='running'||settings.mute||!settings.se)return;
  const elapsed=clock()-a.start,start=now()+.01-elapsed;
  const bus=a.bus=ctx.createGain();
  bus.connect(se);
  // Both the attack and decay are shaped so that rapid preview changes
  // do not click. Stereo accents collapse naturally on a phone speaker.
  function layer(at,len,amp,rise,pan,note,end,type,hz){
   if(at<elapsed-.025)return;
   const t=Math.max(now()+.003,start+at),g=ctx.createGain();
   let src,tail;
   if(note){
    src=tail=ctx.createOscillator();
    src.type=type;
    src.frequency.setValueAtTime(freq(note),t);
    if(end!==note)src.frequency.exponentialRampToValueAtTime(freq(end),t+len);
   }else{
    if(!windBuffer||windBuffer.sampleRate!==ctx.sampleRate){
     windBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
     const out=windBuffer.getChannelData(0);
     let seed=1039;
     for(let i=0;i<out.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      out[i]=seed/2147483648-1;
     }
    }
    src=ctx.createBufferSource();
    src.buffer=windBuffer;
    src.loop=true;
    tail=ctx.createBiquadFilter();
    tail.type='bandpass';
    tail.frequency.setValueAtTime(hz,t);
    tail.frequency.exponentialRampToValueAtTime(end,t+len);
    tail.Q.value=.9;
    src.connect(tail);
   }
   const peak=t+Math.min(rise,len*.84);
   g.gain.setValueAtTime(.0001,t);
   g.gain.linearRampToValueAtTime(amp,peak);
   g.gain.exponentialRampToValueAtTime(.0001,t+len);
   tail.connect(g);
   if(pan&&ctx.createStereoPanner){
    const stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;
    g.connect(stereo);
    stereo.connect(bus);
   }else g.connect(bus);
   a.sources.add(src);
   src.onended=()=>{src.disconnect();g.disconnect();a.sources.delete(src)};
   src.start(t);
   src.stop(t+len+.01);
  }
  const play=(m,at,len,amp=.09,to=m,rise=.012,pan=0,type='sine')=>layer(at,len,amp,rise,pan,m,to,type);
  const air=(at,len,amp,hz,to=hz,rise=.009,pan=0)=>layer(at,len,amp,rise,pan,0,to,null,hz);
  const bell=(m,at,amp=.09,pan=0)=>{
   play(m,at,.85,amp,m,.005,pan);
   play(m+12.06,at,.36,amp*.24,m+12,.003,-pan);
   play(m,at+.21,.54,amp*.17,m,.04,-pan);
  };
  const run=(notes,at,step,amp=.09)=>notes.forEach((m,i)=>bell(m,at+i*step,amp,(i%3-1)*.48));
  const pad=(notes,at,len,amp=.035,rise=.33)=>notes.forEach((m,i)=>play(m,at+.025*i,len,amp,m,rise,i%2?.39:-.39,'triangle'));
  const boom=(at,amp=1)=>{
   play(56,at,.75,.19*amp,27,.008,0,'triangle');
   air(at,.9,.28*amp,880,120);
   air(at,.24,.09*amp,5300,1200);
  };
  // A two-part pulse, with enough midrange to survive a phone's low cut.
  for(const at of [.27,1.19]){
   play(49,at,.37,.26,32,.018,0,'triangle');
   play(60,at,.17,.12,50);
   play(50,at+.16,.27,.16,39,.018,0,'triangle');
   air(at,.23,.19,470,125);
  }
  air(1.48,1.6,.12,240,2300,.87);
  play(45,1.57,1.58,.07,57,.71);
  const hit=4.2;
  switch(a.core){
   case 'crystal':
    run([76,83,88,95],2.04,.32);
    run([76,81,88,93,100],3.47,.119,.074);
    air(hit,.24,.11,6400,2300);
    run([84,91,96,100,103],hit,.075,.085);
    run([96,91,88,84],4.81,.136,.064);
    break;
   case 'ice':
    air(1.98,2.17,.092,850,4800,1.63);
    for(let i=0;i<8;i++){
     const t=2.21+i*.228;
     air(t,.102,.115,6000,2600,.003,i%2?.65:-.65);
     play(99-i,t,.32,.043,94-i);
    }
    air(hit,.85,.16,5800,550);
    run([101,96,89,84],hit,.171,.08);
    break;
   case 'plant':
    for(let i=0;i<11;i++){
     const t=2.12+i*.172;
     air(t,.23,.106,1000+i*163,3300,.054,Math.sin(i)*.65);
     play([64,67,72,76,79][i%5],t,.21,.068,67+i);
    }
    run([72,76,79,84,91,84,88],hit,.147);
    break;
   case 'lava':
    air(1.98,2.16,.28,145,680,1.72);
    for(let i=0;i<12;i++){
     const t=2.18+i*.15;
     play(42+i%3*4,t,.29,.105,33,.04,(i%3-1)*.42,'triangle');
     air(t,.12,.092,660,1750);
    }
    boom(hit,1.19);
    for(let i=0;i<7;i++)air(4.37+i*.15,.18,.12-i*.01,1700,3300,.02,Math.sin(i)*.71);
    break;
   case 'poison':
    for(let i=0;i<16;i++){
     const t=2.01+i*.18+.07*Math.sin(i*1.6);
     play(47+i%4*4,t,.19,.11,69+i%3*6,.063,Math.cos(3*i)*.59);
    }
    air(4.02,1.51,.135,950,4300,.27);
    pad([57,64,72,83],hit,1.3,.049);
    break;
   case 'blast':
    for(let i=0;i<4;i++){
     const t=2.17+i*.432;
     play(44+i*5,t,.42,.11,64+i*5,.19,0,'triangle');
     air(t,.32,.11,470,3100,.13);
    }
    boom(hit,1.33);boom(hit+.217,.64);boom(hit+.458,.38);
    break;
   case 'light':
    pad([60,67,72,76,83],2.02,2.4,.039,1.53);
    run([79,84,88,91,96],2.35,.337,.076);
    pad([60,72,76,79,84],hit,1.78,.048,.09);
    bell(96,hit,.099);bell(91,4.64,.064);
    break;
   case 'dark':
    for(let i=0;i<4;i++){
     air(2.08+i*.45,.55,.178,1100,240,.21,i%2?.66:-.66);
     play(65,2.09+i*.45,.63,.096,39-i,.18);
    }
    pad([40,47,55,59],4.06,1.65,.058,.14);
    air(hit,1.34,.21,1800,155);
    break;
   case 'magnet':
    for(let i=0;i<5;i++){
     const t=2.08+i*.386;
     play(47+i*2,t,.38,.074,65,.11,-.68,'triangle');
     play(80-i*2,t,.38,.059,65,.11,.68,'triangle');
    }
    for(let i=0;i<6;i++)play(68+i*3,hit+i*.084,.22,.074,62,.007,i%2?.48:-.48,'triangle');
    bell(79,hit+.53);
    break;
   case 'sound':
    run([60,67,72,76,74,79,83,79],2.03,.251,.108);
    run([84,88,91,88,84,79,84],hit,.166,.097);
    pad([60,64,67],hit,1.72,.04,.09);
    break;
   case 'gravity':
    for(let i=0;i<6;i++){
     play(35+i*4,2+i*.246,.86,.088,51+i*4,.51,Math.sin(i)*.66,'triangle');
     air(2.07+i*.246,.39,.125,250,1070,.14);
    }
    play(78,3.79,.44,.13,29,.112);
    boom(hit,1.15);play(46,hit,1.53,.21,24,.018);
    break;
   case 'time':
    for(let i=0;i<9;i++){
     const t=2.01+i*.361-i*i*.016;
     play(i%2?91:83,t,.074,.121,undefined,.003,i%2?.4:-.4,'triangle');
     air(t,.074,.14,3500,1400);
    }
    bell(67,hit,.165);bell(79,hit+.06,.116);
    for(let i=0;i<4;i++)play(84-i*5,4.44+i*.218,.225,.101,84-i*5,.175);
    break;
   case 'space':
    for(let i=0;i<3;i++){
     play(48,2.01+i*.62,.84,.079,91,.328,-.75);
     play(91,2.15+i*.62,.84,.079,48,.328,.75);
    }
    air(hit,1.31,.126,3800,520);
    run([88,76,79,91,84],hit,.167);
    break;
   case 'life':
    pad([53,60,69],2.04,2.17,.059,1.29);
    run([65,72,76,81],2.46,.335);
    pad([60,67,72,76],hit,1.8,.05,.12);
    run([79,84,88,91],4.45,.2,.086);
    break;
   case 'void':
    air(2,1.89,.19,2400,150,1.4);
    for(const m of [85,73,61])play(m,2.09,1.82,.083,29,1.39);
    // Three tenths of absolute silence before the pressure releases.
    play(42,hit,1.69,.21,27,.01,0,'triangle');
    air(hit,.27,.19,4900,190);
    bell(88,hit+.29,.072);
    break;
  }
  // Shared three-note cadence gives every awakening the same weight.
  play(48,hit,1.55,.105,48,.042,0,'triangle');
  pad([55,60,64],hit+.02,1.62,.046,.19);
  run([67,72,76],4.79,.184,.085);
 }
 function sync(){if(awakening){stopMusic();playAwakeningSound();return}if(inGallery||!ctx||ctx.state!=='running'||!visible||settings.mute||!settings.bgm){stopMusic();return}let wanted=override||desired;if(playing===wanted)return;stopMusic();if(!wanted)return;playing=wanted;musicBus=ctx.createGain();musicBus.gain.value=1;musicBus.connect(bgm);next=now()+.035;bar=0;tick();timer=setInterval(tick,90)}
 function unlock(gesture=false){if(gesture)activated=true;if(!activated||!visible||settings.mute||!settings.bgm&&!settings.se)return Promise.resolve(false);if(!init())return Promise.resolve(false);if(ctx.state==='running'){sync();updateButton();return Promise.resolve(true)}try{let promise=ctx.resume();Promise.resolve(promise).then(()=>{sync();updateButton()},()=>updateButton());return Promise.race([Promise.resolve(promise).then(()=>ctx.state==='running',()=>false),new Promise(resolve=>setTimeout(()=>resolve(false),700))])}catch(e){updateButton();return Promise.resolve(false)}}
 function updateButton(){let el=document.getElementById('giftale-audio-button');if(el){el.textContent=settings.mute||!settings.bgm&&!settings.se?'♪ OFF':ctx?.state==='running'?'♪ 音量':'♪ 再生';el.setAttribute('aria-label','音量設定');el.title='音量設定'}}
 function set(k,v){if(k==='mute')settings.mute=!!v;else if(k==='bgm'||k==='se')settings[k]=clamp(v);if(!audition)try{localStorage.setItem(key,JSON.stringify(settings))}catch(e){}apply();sync();updateButton();if(!settings.mute)unlock()}
 function scene(name){override=name&&tracks[name]?name:null;sync()}
 function screen(name,battle){desired=name==='intro'?'title':name==='battle'?(battle?.enemies?.some(e=>e.boss)?'boss':'battle'):name==='dungeon'||name==='friendParty'?'explore':name==='story'?'story':'home';sync();if(activated&&ctx?.state!=='running')unlock();updateButton()}
 function toneSeq(notes,t,amp=.17,type='triangle'){let dt=0;for(let [m,len,end] of notes){voice(se,m,t+dt,len,amp,type,end??m);dt+=len*.8}}
 function runeSound(core,impact,t,level=1,shape='point'){
 const gain=[.68,.94,1.18][level]||.94,sharp=shape==='point'||shape==='line';
 const v=(m,delay,len,amp,type='sine',end=m)=>voice(se,m,t+delay,len,amp*gain,type,end);
 const n=(delay,len,amp,hz,filter='lowpass')=>noise(se,t+delay,len,amp*gain,hz,filter);
 const ch=(notes,delay,len,amp,type='sine')=>notes.forEach((m,i)=>v(m,delay+i*.055,len,amp,type));
 switch(core){
 case 'fire':if(!impact){n(0,.62,.29,1450);v(53,0,.4,.18,'triangle',34);for(let i=0;i<5;i++)n(i*.08,.06,.13,4200,'highpass')}else{n(0,.32,.26,1150);n(.04,.23,.15,3600,'bandpass');v(42,0,.3,.19,'triangle',27)}break;
 case 'water':if(!impact){n(0,.55,.20,2200,'bandpass');for(let i=0;i<7;i++)v(83+(i%3)*5,i*.065,.16,.14,'sine',64+i)}else{n(0,.35,.26,3100,'bandpass');for(let i=0;i<5;i++)v(84+i*2,i*.043,.14,.10,'sine',62+i)}break;
 case 'wind':if(!impact){n(0,.68,.27,2900,'bandpass');v(56,0,.6,.09,'sine',92)}else{n(0,.38,.26,5200,'bandpass');v(89,0,.24,.1,'sine',57)}break;
 case 'earth':if(!impact){n(0,.48,.28,380);v(37,0,.55,.24,'triangle',26);for(let i=0;i<3;i++)n(i*.12,.09,.15,950)}else{n(0,.52,.28,260);v(31,0,.65,.24,'triangle',20);n(.1,.27,.15,1000)}break;
 case 'thunder':if(!impact){n(0,.09,.32,7000,'highpass');n(.08,.7,.25,190);n(.17,.14,.19,3500);v(38,0,.75,.22,'triangle',24)}else{n(0,.08,.34,5500,'highpass');n(.025,.65,.28,150);n(.14,.18,.2,2700);v(30,0,.66,.22,'sine',19)}break;
 case 'blast':if(!impact){v(43,0,.36,.2,'sawtooth',62);n(.02,.32,.22,1300);n(.24,.25,.16,3000)}else{n(0,.12,.35,5000);n(0,.72,.32,240);v(32,0,.68,.25,'triangle',17);n(.15,.32,.13,1400)}break;
 case 'ice':if(!impact){v(94,0,.38,.15,'sine',78);v(101,.02,.23,.10,'triangle',89);n(.02,.25,.18,6200,'highpass')}else{for(let i=0;i<5;i++){n(i*.035,.075,.17,5500,'highpass');v(90+i*3,i*.035,.21,.10,'triangle',83+i)}break}break;
 case 'lava':if(!impact){v(32,0,.72,.23,'sawtooth',27);n(0,.65,.26,430);for(let i=0;i<4;i++)v(47+i*2,i*.12,.17,.12,'sine',33+i)}else{n(0,.65,.28,430);v(27,0,.65,.23,'triangle',21);for(let i=0;i<4;i++)n(i*.12,.13,.12,1800,'bandpass')}break;
 case 'plant':if(!impact){for(let i=0;i<5;i++)n(i*.085,.115,.18,1750+i*240,'bandpass');v(58,0,.48,.15,'triangle',82)}else{n(0,.35,.23,1450,'bandpass');for(let i=0;i<4;i++)n(i*.08,.06,.13,3800,'highpass');v(45,0,.25,.14,'triangle',34)}break;
 case 'light':if(!impact){ch([72,79,84,91,96],0,.48,.11);v(60,0,.6,.16,'sine',84)}else{ch([84,88,91,96,100],0,.65,.10);v(48,0,.5,.16,'sine',60)}break;
 case 'dark':if(!impact){n(0,.72,.20,510,'bandpass');v(43,0,.66,.20,'triangle',29);v(54,0,.65,.12,'sine',35);n(.12,.46,.12,1800,'bandpass')}else{n(0,.52,.21,500,'bandpass');v(36,0,.62,.18,'triangle',22);v(51,.05,.38,.07,'sine',31)}break;
 case 'poison':if(!impact){for(let i=0;i<6;i++)v(51+i%3*5,i*.075,.18,.15,'sine',33+i);n(0,.52,.15,1200,'bandpass')}else{for(let i=0;i<6;i++)v(49+i*3,i*.07,.13,.14,'sine',72+i);n(0,.38,.16,2300,'bandpass')}break;
 case 'crystal':if(!impact){ch([79,88,95,100],0,.57,.11,'triangle');v(67,0,.55,.1,'sine',79)}else{ch([88,95,88,100],0,.75,.11,'triangle');n(0,.12,.13,6200,'highpass')}break;
 case 'magnet':if(!impact){v(48,0,.5,.15,'square',62);v(75,.04,.45,.13,'triangle',46);n(.07,.36,.14,2200,'bandpass')}else{v(56,0,.17,.18,'square',42);v(78,.09,.33,.15,'triangle',60);n(.12,.21,.18,3400,'bandpass')}break;
 case 'sound':if(!impact){for(let i=0;i<4;i++){v(53,i*.12,.14,.18,'triangle',67);v(65,i*.12,.12,.1,'sine',77)}}else{for(let i=0;i<4;i++)v(48+i*3,i*.12,.28,.17-i*.025,'triangle',57+i*3);v(36,0,.5,.17,'sine')}break;
 case 'gravity':if(!impact){v(39,0,.75,.28,'sine',18);v(60,0,.62,.13,'sine',27);n(0,.6,.20,180)}else{v(33,0,.75,.3,'sine',14);n(0,.55,.24,140);v(46,.06,.55,.13,'triangle',18)}break;
 case 'time':if(!impact){for(let i=0;i<7;i++){v(i%2?81:89,i*.085,.045,.18,'triangle');n(i*.085,.027,.11,3300,'bandpass')}v(55,0,.6,.13,'sine',67)}else{for(let i=0;i<4;i++)v(92-i*5,i*.1,.16,.14,'triangle');v(69,.3,.42,.15,'sine',57)}break;
 case 'space':if(!impact){v(57,0,.38,.19,'sine',96);v(92,.2,.39,.13,'sine',52);n(.05,.47,.16,2450,'bandpass')}else{v(96,0,.42,.16,'sine',48);v(50,.12,.45,.18,'sine',88);n(0,.38,.18,3700,'bandpass')}break;
 case 'life':if(!impact){ch([60,64,67,72,76],0,.48,.12);v(48,0,.55,.14,'sine')}else{ch([67,71,74,79,83],0,.65,.12);v(55,0,.52,.13,'sine')}break;
 case 'void':if(!impact){v(94,0,.22,.12,'sawtooth',38);n(0,.12,.24,4600,'highpass');v(41,.14,.46,.20,'square',25);n(.19,.31,.18,920,'bandpass')}else{n(0,.13,.29,6600,'highpass');v(77,0,.2,.18,'sawtooth',30);v(29,.10,.52,.23,'sine',15);n(.32,.12,.16,1900,'bandpass')}break;
 default:v(60,0,.3,.16,'triangle',48);
 }
 // Keep each element's signature, layering a shape-specific accent at higher potency.
 if(level>0){
  const ethereal=['light','life','crystal','ice','time','space'].includes(core),heavy=['earth','gravity','lava','dark','void','blast'].includes(core);
  if(impact){
   if(ethereal){ch(level===2?[72,79,84,91]:[79,84],.04,level===2?.55:.32,.075,'sine')}
   else if(heavy){v(31,0,level===2?.48:.28,.12,'sine',19);n(.03,.28,.09,260)}
   else {n(0,level===2?.25:.14,.09,1800,'bandpass');v(45,0,.22,.09,'triangle',33)}
   if(shape==='area'||shape==='fan')for(let i=0;i<(level===2?4:2);i++)n(.045+i*.065,.07,.055,ethereal?5000:heavy?550:1700,'bandpass');
  }else if(sharp){v(ethereal?90:heavy?45:72,0,level===2?.16:.26,.10,ethereal?'sine':'triangle',ethereal?107:heavy?29:92);n(0,level===2?.12:.22,.09,ethereal?5000:heavy?900:3200,'bandpass')}
  else if(shape==='fan'){for(let i=0;i<(level===2?4:2);i++){v((ethereal?76:heavy?43:62)+i*3,i*.065,.16,.065,'triangle');n(i*.065,.09,.055,1800,'bandpass')}}
  else {for(let i=0;i<(level===2?5:3);i++)v((ethereal?72:heavy?44:64)+i*4,i*.11,.28,.065,'sine');n(.18,.37,.07,1800,'bandpass')}
 }
 }
 function effect(kind,core='',level=1,shape='point'){if(!ctx||ctx.state!=='running'||!visible||settings.mute||!settings.se)return;let t=now()+.008;if(t-(lastSE[kind]??-99)<.055)return;lastSE[kind]=t;
  if(kind==='tap')voice(se,84,t,.055,.045,'sine',79);
  else if(kind==='move')voice(se,57,t,.08,.065,'triangle',50);
  else if(kind==='charge')toneSeq([[60,.09],[67,.09],[72,.16]],t,.09,'sine');
  else if(kind==='lab-charge'){toneSeq([[48,.23,55],[60,.22,67],[72,.25,84]],t,[.07,.1,.13][level]||.1,'sine');noise(se,t,.68,.065,2400);if(level===2){voice(se,36,t,.78,.10,'sine',48);voice(se,84,t+.35,.44,.075,'triangle',96)}}
  else if(kind==='lab-cast'||kind==='lab-impact')runeSound(core,kind==='lab-impact',t,level,shape);
  else if(kind==='lab-podium'||kind==='lab-prize'){const rank=Number(core),podium=kind==='lab-podium',notes=podium?[[60,.1],[67,.1],[72,.13],[76,.13],[84,.2],[rank===1?91:88,.45]]:[[67,.13],[72,.13],[79,.3]];toneSeq(notes,t,.17,'triangle');voice(se,48,t,.7,.17,'sine');if(podium){voice(se,84,t+.34,.55,.11,'sine');noise(se,t+.33,.24,.07,5200,'highpass')}if(musicBus){musicBus.gain.cancelScheduledValues(t);musicBus.gain.setTargetAtTime(.35,t,.04);musicBus.gain.setTargetAtTime(1,t+(podium?1.35:.8),.18)}}
  else if(kind==='lab-failure'){noise(se,t,.08,.25,6500);noise(se,t+.05,.65,.23,400);voice(se,38,t,.65,.22,'triangle',19);toneSeq([[72,.11,57],[54,.18,41],[40,.28,28]],t,.09)}
  else if(kind==='lab-advanced'||kind==='lab-rare'){let notes=kind==='lab-rare'?[[60,.16],[67,.16],[72,.16],[79,.16],[84,.22],[88,.38],[96,.58]]:[[67,.14],[72,.14],[76,.18],[84,.45]];toneSeq(notes,t,.13,'sine');voice(se,48,t,.95,.12,'sine');if(kind==='lab-rare')voice(se,55,t,.95,.08,'triangle');if(musicBus){musicBus.gain.cancelScheduledValues(t);musicBus.gain.setTargetAtTime(.28,t,.05);musicBus.gain.setTargetAtTime(1,t+1.65,.18)}}
  else if(kind==='cast'){if(['fire','blast','lava'].includes(core)){noise(se,t,.24,.15,950);voice(se,57,t,.18,.12,'triangle',42)}else if(['water','ice'].includes(core))toneSeq([[84,.1],[79,.12],[88,.16]],t,.13,'sine');else if(['wind','sound'].includes(core)){noise(se,t,.22,.09,2300);voice(se,76,t,.22,.11,'sine',91)}else if(['earth','crystal','gravity'].includes(core)){voice(se,45,t,.25,.18,'triangle',32);noise(se,t,.2,.1,650)}else if(['thunder','magnet'].includes(core)){noise(se,t,.17,.15,4200);toneSeq([[81,.055],[69,.065],[88,.08]],t,.09,'square')}else if(['light','life','plant'].includes(core)||core.startsWith('@'))toneSeq([[72,.1],[76,.1],[79,.2]],t,.12,'sine');else toneSeq([[60,.1,48],[67,.14,55]],t,.14,'triangle')}
  else if(kind==='hit'||kind==='hurt'){noise(se,t,.12,kind==='hurt'?.14:.11,kind==='hurt'?700:1600);voice(se,kind==='hurt'?48:60,t,.11,.13,'triangle',kind==='hurt'?35:43)}
  else if(kind==='enemy')voice(se,45,t,.16,.12,'triangle',55);
  else if(kind==='heal')toneSeq([[72,.1],[76,.1],[84,.2]],t,.12,'sine');
  else if(kind==='kill')toneSeq([[76,.08],[60,.13,48]],t,.11,'triangle');
  else if(kind==='stairs')toneSeq([[67,.12],[72,.12],[76,.2]],t,.13);
  else if(kind==='win'||kind==='level'||kind==='reward'||kind==='lose'){let seq=kind==='win'?[[72,.12],[76,.12],[79,.12],[84,.35]]:kind==='level'?[[67,.1],[72,.1],[76,.1],[79,.25]]:kind==='reward'?[[79,.1],[84,.1],[88,.25]]:[[67,.16],[63,.18],[60,.3]];toneSeq(seq,t,.16);if(musicBus){let bus=musicBus;bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(.3,t,.04);bus.gain.setTargetAtTime(1,t+.75,.13)}}
 }
 function observe(b){if(!b||b.done){lastBattle=null;fxRef=null;lastStep='';return}if(b!==lastBattle){lastBattle=b;fxRef=null;fxCells=0;fxImpact='';lastStep=b.phase}if(b.phase==='stairs'&&lastStep!=='stairs')effect('stairs');lastStep=b.phase;let f=b.fx;if(!f){fxRef=null;return}let cells=f.cells?.length||0,imp=JSON.stringify(f.impacts||[]);if(f!==fxRef){let carry=f.kind==='magic'&&fxRef?.kind==='magic'&&fxRef.core===f.core&&fxCells>0&&cells>0;fxRef=f;if(!carry)fxCells=0;fxImpact='';if(f.kind==='magic'&&!cells)effect('charge');if(f.kind==='enemy'&&!f.impacts?.length)effect('enemy')}if(f.kind==='magic'&&cells&&!fxCells)effect('cast',f.core||'');if(f.impacts?.length&&imp!==fxImpact)effect(f.kind==='enemy-heal'?'heal':f.kind==='enemy'?'hurt':'hit');fxCells=cells;fxImpact=imp}
 function guide(title){if(/レベルアップ/.test(title))effect('level');else if(/ダンジョンクリア/.test(title))effect('win');else if(/探索終了/.test(title))effect('lose');else if(/攻略報酬|新しい二つ名|新しいオーラ|受け取り/.test(title))effect('reward')}
 function open(){unlock(true);let d=document.createElement('dialog');d.className='guide-dialog giftale-audio-dialog';d.innerHTML='<h2>音量設定</h2><p class="muted">BGMと効果音を別々に設定できます。設定はこの端末に保存されます。</p><label class="giftale-audio-row"><span>BGM <output data-bgm></output></span><input type="range" min="0" max="100" step="5" data-volume="bgm"></label><label class="giftale-audio-row"><span>効果音 <output data-se></output></span><input type="range" min="0" max="100" step="5" data-volume="se"></label><label><input type="checkbox" data-mute> すべて消音</label><p class="muted" data-track></p><div class="giftale-audio-actions"><button data-play>BGMを再開</button><button data-test>効果音を試聴</button><button data-reset>初期設定に戻す</button></div><button class="primary" data-close>閉じる</button>';function draw(){for(let k of ['bgm','se']){d.querySelector('[data-volume="'+k+'"]').value=settings[k];d.querySelector('[data-'+k+']').textContent=settings[k]+'%'}d.querySelector('[data-mute]').checked=settings.mute;d.querySelector('[data-track]').textContent='現在のBGM：'+labels[override||desired]+(ctx?.state==='running'?'':'（画面をタップすると再生）')}for(let el of d.querySelectorAll('[data-volume]'))el.oninput=()=>{set(el.dataset.volume,el.value);draw()};d.querySelector('[data-mute]').onchange=e=>{set('mute',e.target.checked);draw()};d.querySelector('[data-reset]').onclick=()=>{for(let k of Object.keys(defaults))set(k,defaults[k]);draw()};d.querySelector('[data-play]').onclick=async()=>{await unlock(true);draw()};d.querySelector('[data-test]').onclick=async()=>{await unlock(true);effect('heal');draw()};d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());document.body.append(d);draw();d.showModal()}
 function visibility(){visible=document.visibilityState!=='hidden';if(!visible){releaseAwakeningSound();stopMusic();if(ctx?.state==='running')ctx.suspend().catch(()=>{})}else unlock()}
 // Auditions start only from the player's controls, without the game's tap SE.
 if(!audition){
 document.addEventListener('pointerdown',()=>{unlock(true)},{passive:true});document.addEventListener('pointerup',()=>{unlock(true)},{passive:true});document.addEventListener('touchend',()=>{unlock(true)},{passive:true});document.addEventListener('keydown',()=>{unlock(true)});document.addEventListener('click',e=>{unlock(true);let el=e.target?.closest?.('button');if(el&&!el.disabled&&!el.closest('.battle-board,.giftale-audio-dialog'))effect('tap')},true);
 }
 document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',()=>{visible=false;releaseAwakeningSound();stopMusic();if(ctx)ctx.suspend().catch(()=>{})});window.addEventListener('pageshow',()=>{visible=document.visibilityState!=='hidden';unlock()});
 function stopAudition(){
  activated=false;desired=override=null;
  endAwakening();stopMusic();observe(null);lastSE={};
  // Previously scheduled notes belong to the old bus, including delayed impacts.
  if(ctx&&se){
   const old=se;
   old.gain.setTargetAtTime(0,now(),.004);
   setTimeout(()=>old.disconnect(),35);
   se=ctx.createGain();se.gain.value=settings.se/100;se.connect(master);
  }
 }
 const api={screen,scene,observe,guide,effect,open,updateButton,awaken,endAwakening,setMuted:value=>set('mute',value),settings:()=>({...settings}),tracks};
 if(audition)api.preview={start:()=>unlock(true),stop:stopAudition,set,labels,meter:()=>meter,playing:()=>playing};
 return api;
})();

