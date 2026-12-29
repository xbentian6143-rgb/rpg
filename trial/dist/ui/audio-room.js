// No account or game initialisation. All clocks and volume changes are page-local.
(()=>{
 'use strict';
 const {items,player}=giftaleSoundCues, preview=giftaleAudio.preview;
 const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('[data-tab]')];
 const sprite=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
 const mobile=matchMedia('(max-width:820px)'),quiet=matchMedia('(prefers-reduced-motion:reduce)');
 let selected,collection,running=false,generation=0,raf=0,timeout=0,loop=false,offscreen=false;
 const levels=new Uint8Array(512),bars=Array.from({length:56},()=>$('meter').appendChild(document.createElement('i')));
 const seconds=n=>n.toFixed(2)+'s';
 const nameOf=tab=>tabs.find(b=>b.dataset.tab===tab).textContent;
 const pane=id=>items.find(i=>i.id===id)||items[0];
 giftaleHorizon($('land'));
 $('timing').open=!mobile.matches;
 for(const item of items.filter(x=>x.song&&x.song!=='lab')){
  $('backing').append(new Option(item.title,item.song));
 }
 function rowTail(item,isPlaying){
  const label=item.bpm?item.bpm+' BPM':item.tab==='se'?'':Number(item.seconds.toFixed(1))+'s';
  return '<span class="length">'+label+'</span>'+sprite(isPlaying?'stop':'play');
 }
 function paintList(){
  let group='';
  $('list').replaceChildren();
  for(const item of collection){
   if(item.group!==group){
    const h=document.createElement('h3');h.textContent=group=item.group;$('list').append(h);
   }
   const row=document.createElement('button');row.className='track';row.dataset.id=item.id;
   row.innerHTML='<span class="art">'+giftaleIcons.icon(item.icon)+'</span><span><strong>'+item.title+
    '</strong><small>'+item.detail+'</small></span><span class="tail">'+rowTail(item,false)+'</span>';
   row.onclick=()=>running&&selected===item?stop():play(item);
   $('list').append(row);
  }
 }
 function notice(text=''){$('notice').textContent=text;$('notice').hidden=!text}
 function refreshMini(){
  $('mini').hidden=!(running&&offscreen);
  $('miniLabel').textContent=selected.title+'　'+$('live').textContent;
 }
 function paintButtons(){
  $('toggle').innerHTML=sprite(running?'stop':'play')+(running?'停止':'再生');
  $('toggle').classList.toggle('on',running);
  $('loop').setAttribute('aria-pressed',String(loop));
  for(const row of document.querySelectorAll('.track')){
   const chosen=row.dataset.id===selected.id,on=chosen&&running;
   row.setAttribute('aria-current',String(chosen));
   row.classList.toggle('active',on);
   const item=pane(row.dataset.id);
   row.setAttribute('aria-label',item.title+(on?'を停止':'を再生'));
   row.querySelector('.tail').innerHTML=rowTail(item,on);
  }
  refreshMini();
 }
 function highlight(index){
  const step=selected.steps[index];
  $('live').textContent=step?step.label:'再生待ち';
  if(selected.song&&step)$('live').textContent=selected.bpm+' BPM ・ '+(loop?'ループ再生中':'1周再生');
  $('stepLabel').textContent=step&&selected.steps.length>1?seconds(step.at)+'　'+(index+1)+' / '+selected.steps.length:
   selected.song?'1周 '+seconds(selected.seconds):selected.steps.length>1?selected.steps.length+'か所から再生':'発動条件';
  [...$('steps').children].forEach((button,i)=>button.setAttribute('aria-current',String(i===index)));
  refreshMini();
 }
 function progress(t){
  $('elapsed').textContent=seconds(t);
  $('played').style.width=Math.min(100,100*t/selected.seconds)+'%';
 }
 function choose(item){
  if(selected?.tab!==item.tab){
   collection=items.filter(i=>i.tab===item.tab);
   tabs.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.tab===item.tab)));
   loop=!!item.song;
   paintList();
  }
  selected=item;
  $('type').textContent=nameOf(item.tab);
  $('number').textContent=String(collection.indexOf(item)+1).padStart(2,'0')+' / '+String(collection.length).padStart(2,'0');
  $('title').textContent=item.title;
  $('duration').textContent=seconds(item.seconds);
  $('backingLabel').hidden=item.tab!=='se';
  $('markers').replaceChildren();$('steps').replaceChildren();
  const multi=item.steps.length>1;
  for(const [index,step] of item.steps.entries()){
   if(index){
    const mark=document.createElement('i');mark.style.left=(100*step.at/item.seconds)+'%';$('markers').append(mark);
   }
   const button=document.createElement('button');button.className='step';
   let note=step.track?preview.labels[step.track]:step.awakening?'BGM停止':step.resume?'BGM復帰':step.guide?'BGM小':'';
   if(step.guide&&step.track)note+=' ＋ SE';
   button.innerHTML='<time>'+seconds(step.at)+'</time><span>'+step.label+'</span><span>'+(note||sprite('play'))+'</span>';
   button.onclick=()=>play(item,index);
   $('steps').append(button);
  }
  $('steps').hidden=!multi;
  $('guide').textContent=item.tab==='scene'?'時刻を選ぶとそこから再生します。画面操作の間隔は試聴用に短縮し、戦闘演出は1倍速です。':
   item.tab==='awake'?(item.primary?'タイトル曲と効果音を同時に再生。BGMを0%にすると効果音だけを確認できます。':'6.15秒の覚醒中はBGMが止まります。属性音と覚醒の瞬間からも再生できます。'):
   item.bpm?item.detail+'。 '+item.bpm+' BPM ／ '+giftaleAudio.tracks[item.song].chords.length+'小節。':
   item.detail+'。'+(['win','level','reward','lose'].includes(item.steps[0].se)?'BGMは一時的に30%になり、0.75秒後から元の音量に戻ります。':'');
  if(multi)$('guide').textContent+=' 途中から聴くときはBGMは曲頭から始まり、直前の効果音の余韻は省かれます。';
  highlight(-1);progress(0);paintButtons();
  if(location.hash!=='#'+item.id)history.replaceState(null,'','#'+item.id);
 }
 function paintMeter(){
  const meter=preview.meter();
  if(!meter||quiet.matches)return;
  meter.getByteFrequencyData(levels);
  bars.forEach((el,i)=>{
   const from=Math.floor(Math.pow(i/bars.length,1.8)*166),to=Math.floor(Math.pow((i+1)/bars.length,1.8)*166);
   let peak=levels[from];for(let j=from+1;j<to;j++)peak=Math.max(peak,levels[j]);
   el.style.height=(2+Math.round(90*peak/255))+'%';
  });
 }
 function stop(finished=false){
  generation++;running=false;cancelAnimationFrame(raf);clearTimeout(timeout);preview.stop();
  bars.forEach(el=>el.style.height='2px');
  highlight(-1);progress(finished?selected.seconds:0);
  $('live').textContent=finished?'再生終了':'停止中';
  paintButtons();notice();
 }
 function volumeNote(){
  if(!selected)return;
  const {bgm,se}=giftaleAudio.settings();
  if(!bgm&&!se)notice('BGMと効果音の音量がどちらも0%です。');
  else if(!bgm&&selected.song)notice('BGMの音量を上げてください。');
  else if(!se&&!selected.song)notice('効果音が0%です。目覚めや戦闘音を聴くには音量を上げてください。');
  else notice();
 }
 async function play(item,index=0){
  stop();if(item!==selected)choose(item);
  const token=generation,clock=player();
  running=true;paintButtons();volumeNote();
  const enabled=await preview.start();
  if(token!==generation)return;
  if(!enabled){stop();notice('音量と端末のサウンド設定を確認し、もう一度再生してください。');return}
  const offset=item.steps[index].at,origin=performance.now()-offset*1000;
  clock.seek(item,index,$('backing').value);highlight(index);
  const elapsed=()=>Math.max(0,(performance.now()-origin)/1000);
  let cursor=index+1,lastFrame=0;
  function dispatch(){
   if(token!==generation)return;
   const t=elapsed();
   while(cursor<item.steps.length&&item.steps[cursor].at<=t+.002){
    clock.fire(item.steps[cursor]);highlight(cursor++);
   }
   if(t>=item.seconds-.002){
    if(loop)play(item);else stop(true);
    return;
   }
   const next=item.steps[cursor]?.at??item.seconds;
   timeout=setTimeout(dispatch,Math.max(1,(next-elapsed())*1000));
  }
  function frame(now){
   if(token!==generation)return;
   if(now-lastFrame>40){
    lastFrame=now;
    const t=elapsed();
    if(item.song&&loop)progress(t%item.seconds);
    else progress(Math.min(t,item.seconds));
    paintMeter();
   }
   raf=requestAnimationFrame(frame);
  }
  // Keep the native music scheduler running across loop boundaries.
  if(!item.song||!loop)dispatch();
  raf=requestAnimationFrame(frame);
 }
 tabs.forEach(tab=>tab.onclick=()=>{
  if(tab.dataset.tab===selected.tab)return;
  const scrolled=tab.closest('.tabs').getBoundingClientRect().top<=2;
  stop();choose(items.find(x=>x.tab===tab.dataset.tab));
  if(scrolled)document.querySelector('.library').scrollIntoView({block:'start'});
 });
 $('toggle').onclick=()=>running?stop():play(selected);
 $('mini').onclick=()=>stop();
 $('replay').onclick=()=>play(selected);
 $('loop').onclick=()=>{
  loop=!loop;paintButtons();
  if(running&&selected.song)play(selected);
 };
 const skip=delta=>play(collection[(collection.indexOf(selected)+delta+collection.length)%collection.length]);
 $('prevItem').onclick=()=>skip(-1);$('nextItem').onclick=()=>skip(1);
 for(const key of ['bgm','se']){
  const input=$(key);input.value=giftaleAudio.settings()[key];
  input.oninput=()=>{preview.set(key,+input.value);input.nextElementSibling.textContent=input.value+'%';volumeNote()};
 }
 $('backing').onchange=()=>{if(running&&selected.tab==='se')play(selected)};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',()=>stop());
 window.addEventListener('hashchange',()=>{stop();choose(pane(location.hash.slice(1)))});
 choose(pane(location.hash.slice(1)));
 new IntersectionObserver(([entry])=>{offscreen=!entry.isIntersecting;refreshMini()}).observe($('toggle'));
})();
