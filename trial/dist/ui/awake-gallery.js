// This entry point never loads the account, save or progression scripts.
(()=>{
 const get=id=>document.getElementById('ag-'+id);
 const secondary=['crystal','ice','plant','gravity','time','lava','blast','magnet','poison','sound','light','dark','life','void','space'];
 const {icon,name,color}=giftaleIcons;
 const stage=giftaleAwakeStage,first=giftaleFirstLightMount;
 const primary=Object.keys(first.sense);
 const requested=location.hash.slice(1);
 let basic=requested==='basic'||primary.includes(requested),duration,ids,clock;
 const films=get('films'),examples=get('examples'),list=get('list'),play=get('play'),seek=get('time'),compare=get('compare'),mute=get('mute');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const initialBasic=primary.includes(requested)?requested:'fire';
 const featured=secondary.includes(requested)?requested:'crystal';
 const sets=[[featured,featured==='gravity'?'crystal':'gravity'],[initialBasic,initialBasic==='water'?'fire':'water']];
 let pair=false,focus=0,selection,lanes=[],last=-1;
 const audible=()=>selection[focus];
 // Primary awakenings are shorter and use the same discrete cues as the prologue.
 function firstClock(){
  let pos=0,raf=0,previous=0,running=false;
  function tick(now){
   const from=pos;
   if(!document.hidden)pos+=Math.min((now-previous)/1000,.10);
   previous=now;
   first.sound(audible(),from,pos);
   show(pos);
   if(pos>=duration){stop();play.textContent='もう一度';return}
   raf=requestAnimationFrame(tick);
  }
  function stop(){cancelAnimationFrame(raf);running=false}
  function start(at=0){
   stop();pos=at;previous=performance.now();running=true;
   if(!pos)first.sound(audible(),-1,0);
   show(at);raf=requestAnimationFrame(tick);
  }
  return {start,stop,close:stop,seek(at){stop();pos=at;show(at)},get position(){return pos},get running(){return running}};
 }
 function show(seconds){
  const phase=basic?Number(seconds>=.94):seconds<2?0:seconds<4.18?1:2;
  for(const lane of lanes){
   lane.draw(seconds);
   if(phase!==last)lane.line.textContent=basic?(phase?first.sense[lane.id]:'……とくん。'):['胸の奥で、もうひとつの力が脈打つ。',stage.lines[lane.id],stage.lines[lane.id]][phase];
  }
  last=phase;
  seek.value=Math.min(seconds,duration);
  seek.style.setProperty('--at',Math.min(100,seconds*100/duration)+'%');
  seek.setAttribute('aria-valuetext',Math.min(duration,seconds).toFixed(1)+'秒');
 }
 function soundText(){
  const silent=giftaleAudio.settings().mute;
  mute.textContent=silent?'音を出す':'消音';
  mute.setAttribute('aria-pressed',String(silent));
  document.body.classList.toggle('ag-muted',silent);
 }
 function highlight(){
  lanes.forEach((lane,i)=>{
   lane.button.setAttribute('aria-pressed',String(focus===i));
   lane.button.querySelector('small').textContent=focus===i?'選択中':'切替';
  });
  for(const btn of list.querySelectorAll('button')){
   const i=selection.indexOf(btn.dataset.id);
   btn.setAttribute('aria-pressed',String(i===focus));
   btn.classList.toggle('ag-other',pair&&i>=0&&i!==focus);
  }
  document.querySelector('.ag-pick h2').textContent=pair?(focus?'B':'A')+' の属性を選ぶ':'属性を選ぶ';
 }
 function activate(i){
  focus=i;highlight();
  if(!basic&&clock.running&&clock.position<duration)giftaleAudio.awaken(audible(),clock.position);
 }
 function build(){
  last=-1;lanes=[];films.replaceChildren();examples.replaceChildren();
  document.body.classList.toggle('ag-pair',pair);
  compare.setAttribute('aria-pressed',String(pair));compare.textContent=pair?'1つに戻す':'2つ並べる';
  selection.slice(0,pair?2:1).forEach((id,i)=>{
   const figure=document.createElement('figure');figure.style.setProperty('--aw-tint',color(id));
   figure.innerHTML='<button class="ag-side" type="button"><b>'+(i?'B':'A')+'</b>'+icon(id)+name(id)+'<small></small></button>'+
    '<div class="aw-stage" aria-hidden="true"></div><figcaption><h2 class="aw-name">'+icon(id)+name(id)+'属性</h2><p></p></figcaption>';
   films.append(figure);
   const button=figure.querySelector('button');button.hidden=!pair;
   button.setAttribute('aria-label',(i?'B':'A')+' '+name(id)+'を選択して音を聞く');
   button.onclick=()=>activate(i);
   const stageHost=figure.querySelector('.aw-stage');
   let draw;
   if(basic){
    stageHost.innerHTML='<canvas width="320" height="180"></canvas><div class="aw-actor fl-actor">'+avatarSVG()+'</div><canvas width="320" height="180"></canvas>';
    const paint=first.theatre(stageHost,id);
    draw=t=>t>=duration?paint(t-duration,'result'):paint(t,'play');
   }else draw=stage.create(stageHost,id,avatarSVG(),'cave');
   lanes.push({draw,id,line:figure.querySelector('p'),button});
   if(basic)return;
   const sample=awExamples[id],card=document.createElement('article');
   card.className='aw-spell';card.style.setProperty('--aw-tint',color(id));
   if(sample)giftaleAwakeSpellPanel(card,{...sample.ch,avatarAppearance:{}},sample.spell,sample.name);
   else card.innerHTML='<h3>'+icon(id)+'空間属性</h3><p class="aw-note">覚醒演出のみの参考展示です。</p>';
   examples.append(card);
  });
  highlight();
 }
 function start(at=0){play.textContent='一時停止';clock.start(at)}
 function runNew(){
  clock.stop();build();
  if(reduced){clock.seek(duration);play.textContent='再生する'}else start();
 }
 function choose(id){
  const other=1-focus;
  if(selection[other]===id)selection[other]=selection[focus];
  selection[focus]=id;runNew();
  if(!pair)history.replaceState(null,'','#'+id);
  if(films.getBoundingClientRect().top<0)films.scrollIntoView({block:'start'});
 }
 function switchMode(isBasic,initial=false){
  clock?.close();
  basic=isBasic;duration=basic?first.duration:6;seek.max=duration;
  selection=sets[Number(basic)];ids=basic?primary:secondary;
  clock=basic?firstClock():stage.clock(show,audible,()=>{play.textContent='もう一度'});
  document.body.classList.toggle('ag-primary',basic);
  document.querySelector('.ag-study').hidden=basic;
  get('basic').setAttribute('aria-pressed',String(basic));
  get('second').setAttribute('aria-pressed',String(!basic));
  get('info').textContent=basic?'街の外へ出る前に訪れる、最初の覚醒です。鑑賞しても冒険の記録は変わりません。':'空間は演出のみ。第二属性の習得対象には含まれません。';
  list.innerHTML=ids.map(id=>'<button type="button" style="--aw-tint:'+color(id)+'" data-id="'+id+'" aria-label="'+name(id)+(id==='space'?'（参考）':'')+'">'+icon(id)+'<span>'+name(id)+'</span></button>').join('');
  if(initial){build();soundText();clock.seek(duration)}
  else{
   history.replaceState(null,'','#'+selection[0]);
   runNew();
  }
 }
 get('basic').onclick=()=>switchMode(true);
 get('second').onclick=()=>switchMode(false);
 list.addEventListener('click',e=>{const btn=e.target.closest('button');if(btn)choose(btn.dataset.id)});
 play.onclick=()=>{
  if(clock.running&&clock.position<duration){clock.seek(clock.position);play.textContent='続きから'}
  else start(clock.position>=duration-.03?0:clock.position);
 };
 seek.oninput=()=>{clock.seek(+seek.value);play.textContent=+seek.value>=duration-.03?'もう一度':'続きから'};
 get('reset').onclick=()=>start();
 get('next').onclick=()=>{
  let i=(ids.indexOf(audible())+1)%ids.length;
  if(pair&&ids[i]===selection[1-focus])i=(i+1)%ids.length;
  choose(ids[i]);
 };
 mute.onclick=()=>{giftaleAudio.setMuted(!giftaleAudio.settings().mute);soundText()};
 compare.onclick=()=>{
  if(pair&&focus===1)selection.reverse();
  pair=!pair;focus=pair?1:0;runNew();
  if(!pair)history.replaceState(null,'','#'+selection[0]);
 };
 window.addEventListener('hashchange',()=>{
  const id=location.hash.slice(1),isBasic=primary.includes(id);
  if(!isBasic&&!secondary.includes(id))return;
  const target=sets[Number(isBasic)];
  if(target[1]===id)target[1]=target[0];
  target[0]=id;pair=false;focus=0;
  switchMode(isBasic,true);play.textContent='再生する';
 });
 window.addEventListener('pagehide',()=>clock.stop());
 window.addEventListener('pageshow',e=>{if(e.persisted){clock.seek(duration);play.textContent='再生する';soundText()}});
 switchMode(basic,true);
})();
