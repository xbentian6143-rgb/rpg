// A theatre for actual battle snapshots. No game, player or save is initialized here.
(()=>{
 'use strict';
 const byId=id=>document.getElementById(id);
 const {icon,color,name}=giftaleIcons;
 const forms={basic:'単体',area:'範囲',emission:'放出',aura:'周囲',placement:'設置'};
 const ids=learningAttributes.map(a=>a.id).filter(id=>Object.hasOwn(castExamples,id));
 const list=byId('ag-list'),picker=byId('cast-forms'),boards=byId('cast-boards');
 const compare=byId('ag-compare'),mute=byId('ag-mute'),loop=byId('cast-loop');
 const play=byId('ag-play'),seek=byId('ag-time'),step=byId('cast-phase'),seconds=byId('cast-seconds');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const letters=['A','B'];
 const press=(el,active)=>el.setAttribute('aria-pressed',String(active));
 const hit=(v,x,y)=>v.x===x&&v.y===y;
 const covers=(cells,x,y)=>cells.some(v=>hit(v,x,y));
 const terrain=Array.from({length:49},(_,i)=>giftaleTerrainGround(0,i%7,Math.floor(i/7)));
 const hero='<span class="grid-avatar hero">'+avatarSVG()+'<span class="avatar-marker"></span></span>';
 const slime=monsterArt();
 let pair=true,focus=0,form='area',choice=['crystal','sound'],preferred=choice.slice();
 let lanes=[],preview=false,running=false,raf=0,previous=0,at=0,end=0,speed=1,repeat=false;
 const toggle=byId('cast-toggle'),variants=byId('cast-variants'),rows=byId('shape-list');
 const studies=ids.filter(id=>giftaleImpacts[id]);
 // Shape comparisons reuse the exact same cast and clock on both sides.
 let shapes=false,study='plant',match='ab',ordinary=null,zoom=null;
 const options={ab:['a','b'],ia:['icon','a'],ib:['icon','b'],a:['a'],b:['b'],icon:['icon']};
 const matchNames={ab:'A と B',ia:'カードと A',ib:'カードと B',a:'A 案',b:'B 案',icon:'カード'};
 // State stored in the URL only. The normal viewer and combat always
 // use the chosen marks, independent of the last study played.
 Object.assign(options,{ac:['a','c'],ad:['a','d'],ae:['a','e'],c:['c'],d:['d'],e:['e'],prev:['prev']});
 Object.assign(matchNames,{ac:'A と C',ad:'A と D',ae:'A と E',c:'C 案',d:'D 案',e:'E 案',prev:'変更前',diff:'変更前と比較'});
 const nightKeys=['ac','ad','ae','c','d','e'];
 const paired=key=>key==='diff'||options[key]?.length===2;
 const preferredPair=id=>id==='dark'?'ac':giftaleImpactStudies[id]?.prev?'diff':'ab';
 const sides=()=>match==='diff'?['prev',giftaleImpactDefaults[study]]:options[match];
 function selectStudy(id){
  if(id===study)return;
  study=id;
  match=paired(match)?preferredPair(id):giftaleImpactDefaults[id];
  focus=paired(match)&&match!=='ab'?1:0;
 }
 function renderVariants(){
  const dark=study==='dark',previous=giftaleImpactStudies[study]?.prev;
  const keys=pair?['ab','ia','ib']:['a','b','icon'];
  if(dark)keys.unshift(...(pair?nightKeys.slice(0,3):nightKeys.slice(3)));
  if(previous)keys.push(pair?'diff':'prev');
  for(const key of keys){
   const btn=document.createElement('button');
   btn.dataset.match=key;
   if(dark&&nightKeys.includes(key)){
    const code=key.at(-1),mark=giftaleImpactMark('dark',code);
    btn.innerHTML=mark.svg+'<span>'+code.toUpperCase()+' '+mark.name+'</span>';
    btn.setAttribute('aria-label',(pair?'月刃と':'')+mark.name+'を再生');
   }else btn.textContent=matchNames[key];
   btn.onclick=()=>{match=key;focus=pair&&(nightKeys.includes(key)||key==='diff')?1:0;change()};
   variants.append(btn);
  }
 }
 const art=giftaleArtTheatre,artLink=byId('art-link'),foot=byId('cast-foot'),ordinaryFoot=foot.textContent;
 let arts=false,returnHash='#area/crystal/sound';
 const enabled=()=>arts?art.ids:(shapes?studies:ids).filter(id=>castExamples[id][form]);
 const display=()=>pair?[0,1]:[focus];
 // The viewer can pause on a quiet board. Never extend the live combat clock.
 function timeline(example){
  const frames=[];
  example.phases.forEach((phase,index)=>{
   frames.push({phase,index,ms:phase.ms});
   if(index<2||shapes||phase.fx.phase==='counter')return;
   const still=[phase,...phase.enemies].some(u=>Object.values(u.effects||{}).some(v=>v.n>0));
   if(still)frames.push({phase,index,ms:index===2?950:600,hold:true});
  });
  return frames;
 }
 function renderBoard(lane,phase){
  const ex=lane.example,f=phase.fx;
  let html='';
  for(let i=0;i<49;i++){
   const x=i%7,y=Math.floor(i/7);
   const target=hit(ex.aim,x,y),inArea=covers(ex.phases[1].fx.cells,x,y);
   const warning=arts&&phase.enemies.some(e=>e.warning?.some(v=>hit(v,x,y)));
   const ground=warning?'#893a45':inArea?'#996139':covers(ex.rangeCells,x,y)?'#285b82':terrain[i];
   const border=target?'2px solid gold':'1px solid '+(inArea?'#e1a16b':ground==='#285b82'?'#6d9ebf':'#65676b');
   const unitIndex=phase.enemies.findIndex(e=>hit(e,x,y)),enemy=phase.enemies[unitIndex];
   const member=hit(phase.pos||ex.pos,x,y);
   let body='';
   if(member||enemy){
    body='<span class="giftale-unit'+giftaleImpactClass(f,x,y,enemy,member)+'"'+giftaleArtUnit(f,x,y)+'>'+(member?hero:slime)+'</span>';
    if(enemy)body+='<span class="enemy-number">'+(unitIndex+1)+'</span><small>'+enemy.hp+'</small>';
   }
   if(arts){
    const wall=phase.fields.find(v=>hit(v,x,y)&&v.kind==='wall');
    if(wall)body+=giftaleArtWall(wall.hp,wall.n);
   }
   html+='<div class="cast-cell" style="background:'+ground+';border:'+border+'">'+body+giftaleCellEffect(f,x,y,lane.variant)+'</div>';
  }
  lane.board.innerHTML=html+giftaleBattleTrajectory(f,lane.variant)+enemyFeedback.heads(f);
  // Pause the battle's own CSS animations and seek both lanes with a single clock.
  lane.animations=lane.board.getAnimations({subtree:true});
  for(const anim of lane.animations)anim.pause();
 }
 function draw(ms,sound=false){
  at=Math.max(0,Math.min(ms,end));
  let label='';
  for(const lane of lanes){
   const frames=lane.frames;
   let start=0,frameIndex=0;
   while(frameIndex<frames.length-1&&at>=start+frames[frameIndex].ms)start+=frames[frameIndex++].ms;
   const {phase,index,hold,ms:duration}=frames[frameIndex];
   if(lane.index!==frameIndex){
    renderBoard(lane,hold?{...phase,fx:{}}:phase);
    if(arts)art.caption(lane,phase,index,hold);
    lane.index=frameIndex;
    if(sound&&!hold&&lane.slot===focus){
     if(index===0)giftaleAudio.effect('charge');
     else if(index===1)giftaleAudio.effect('cast',choice[focus]);
     else if(phase.fx.phase==='counter')giftaleAudio.effect('enemy');
     else if(phase.fx.impacts.length)giftaleAudio.effect(phase.fx.kind==='enemy'?'hurt':arts?'heal':'hit');
    }
   }
   const local=Math.min(duration,at-start);
   for(const anim of lane.animations)anim.currentTime=local;
   if(at<lane.duration)label=hold?'持続':arts?(phase.fx.phase==='tick'?'再生':['詠唱','発動','効果','反撃','結果'][index]):['詠唱','発動','着弾','追撃'][index];
  }
  const phaseName=label||'終了';
  if(step.textContent!==phaseName)step.textContent=phaseName;
  seek.value=String(Math.round(at));
  seek.style.setProperty('--at',(at/end*100)+'%');
  const elapsed=(at/1000).toFixed(2)+'秒';
  seconds.textContent=elapsed;
  seek.setAttribute('aria-valuetext',phaseName+' '+elapsed);
 }
 function stop(){
  preview=false;
  running=false;
  cancelAnimationFrame(raf);
  play.textContent=at>=end?'もう一度':at>0?'続きから':'再生する';
 }
 function frame(now){
  if(!running)return;
  const dt=Math.min(100,Math.max(0,now-previous));
  previous=now;
  draw(at+dt*speed,true);
  if(at>=end){
   if(!repeat){stop();return}
   draw(0,true);
  }
  raf=requestAnimationFrame(frame);
 }
 function start(from=0){
  stop();
  running=true;
  play.textContent='一時停止';
  if(!from)for(const lane of lanes)lane.index=-1;
  draw(from,true);
  previous=performance.now();
  raf=requestAnimationFrame(frame);
 }
 function updateSound(){
  const silent=giftaleAudio.settings().mute;
  press(mute,silent);
  mute.textContent=silent?'音を出す':'消音';
  byId('cast-audio').textContent=shapes?name(study)+'　'+castExamples[study][form].name:silent?'消音中':pair?'効果音は'+letters[focus]+'のみ':'効果音あり';
 }
 function reflect(){
  for(const lane of lanes){
   const active=lane.slot===focus;
   press(lane.button,active);
   if(shapes){
    const mark=giftaleImpactMark(lane.id,lane.variant);
    const key=lane.variant==='icon'?'':lane.variant==='prev'?'旧':lane.variant.toUpperCase();
    lane.button.innerHTML=(key?'<b>'+key+'</b>':'')+mark.svg+'<strong>'+mark.name+'</strong>';
    lane.button.setAttribute('aria-label',name(lane.id)+'の'+key+mark.name+'を再生');
    continue;
   }
   lane.button.innerHTML=(pair?'<b>'+letters[lane.slot]+'</b>':'')+icon(lane.id)+'<strong>'+name(lane.id)+'</strong>';
   lane.button.setAttribute('aria-label',(pair?letters[lane.slot]+' ':'')+name(lane.id)+(pair?(arts?'の補助魔法を選ぶ':'の属性を選ぶ'):'を再生'));
  }
  for(const el of picker.children)press(el,el.dataset.form===form);
  for(const el of list.children){
   const id=el.dataset.core,slot=choice.indexOf(id);
   el.disabled=!castExamples[id][form];
   press(el,slot===focus);
   el.classList.toggle('ag-other',pair&&slot===1-focus);
   el.querySelector('b').textContent=pair&&slot>=0?letters[slot]:'';
  }
  byId('cast-pick').textContent=shapes?'属性を選ぶ':pair?letters[focus]+' の属性を選ぶ':'属性を選ぶ';
  if(arts){
   byId('cast-pick').textContent=pair?letters[focus]+' の補助魔法を選ぶ':'補助魔法を選ぶ';
   art.reflect(pair,focus,choice);
  }
  for(const el of rows.children){
   el.disabled=!castExamples[el.dataset.study][form];
   press(el,el.dataset.study===study);
  }
  for(const el of variants.children)press(el,el.dataset.match===match);
  updateSound();
  const path=arts?['arts',...display().map(i=>choice[i].slice(1))].join('/'):shapes?[form,study,'shapes',...(match===preferredPair(study)?[]:[match])].join('/'):[form,...display().map(i=>choice[i])].join('/');
  if(!arts)returnHash='#'+path;
  artLink.href=arts?returnHash:'#arts/push/pull';
  // Browsers can throttle history changes during quick comparisons.
  if(location.hash!=='#'+path){
   try{history.replaceState(null,'','#'+path)}catch(e){if(e.name!=='SecurityError')throw e}
  }
 }
 function change(autoplay=true){
  stop();
  const valid=enabled();
  if(shapes){
   if(!valid.includes(study))selectStudy(valid[0]);
   if((study!=='dark'&&nightKeys.includes(match))||(['diff','prev'].includes(match)&&!giftaleImpactStudies[study]?.prev))match=paired(match)?preferredPair(study):giftaleImpactDefaults[study];
   if(paired(match)&&focus===0&&(nightKeys.includes(match)||match==='diff')&&!pair)focus=1;
   choice=[study,study];
   pair=paired(match);
   if(!pair)focus=0;
  }else{
   // Keep each side's chosen attribute when switching back from a limited form.
   const prior=choice;
   choice=preferred.map(id=>valid.includes(id)?id:null);
   if(choice[0]===choice[1])choice[1-focus]=null;
   for(const i of [0,1]){
    if(!choice[i]&&valid.includes(prior[i])&&!choice.includes(prior[i]))choice[i]=prior[i];
   }
   for(const i of [0,1])if(!choice[i])choice[i]=valid.find(id=>!choice.includes(id));
  }
  document.body.classList.toggle('cast-single',!pair);
  document.body.classList.toggle('shape-mode',shapes);
  document.body.classList.toggle('art-mode',arts);
  byId('cast-title').textContent=arts?'補助魔法を見比べる':shapes?'着弾の形':'属性魔法';
  artLink.textContent=arts?'属性魔法':'補助魔法';
  byId('art-sets').hidden=byId('art-list').hidden=!arts;
  byId('ag-next').textContent=arts?'次の補助魔法':'次の属性';
  byId('cast-forms').hidden=toggle.hidden=arts;
  byId('cast-boards').setAttribute('aria-label',arts?'戦闘中の補助魔法':'戦闘中の魔法');
  byId('cast-pick').parentElement.parentElement.setAttribute('aria-label',arts?'補助魔法の選択':'属性の選択');
  foot.textContent=arts?'習得例を1種類ずつ収録。確率で発動する効果は成功例です。冒険の記録には影響しません。':ordinaryFoot;
  toggle.textContent=shapes?'全属性':'着弾の形';
  press(toggle,shapes);
  list.hidden=shapes||arts;
  byId('cast-shapes').hidden=variants.hidden=!shapes;
  variants.replaceChildren();
  if(shapes)renderVariants();
  compare.textContent=pair?'1つを拡大':'2つ並べる';
  press(compare,pair);
  boards.replaceChildren();
  lanes=display().map(slot=>{
   const id=choice[slot],example=arts?artExamples[id]:castExamples[id][form];
   const lane=byId('cast-lane').content.firstElementChild.cloneNode(true);
   const button=lane.querySelector('button'),board=lane.querySelector('.battle-board');
   lane.style.setProperty('--aw-tint',color(id));
   const variant=shapes?sides()[slot]:giftaleImpactDefaults[id];
   lane.querySelector('.cast-spell').textContent=example.name;
   lane.querySelector('.cast-spell').hidden=shapes&&pair;
   if(shapes)board.setAttribute('aria-description',giftaleImpactMark(id,variant).name);
   board.setAttribute('aria-label',arts?name(id)+'の発動例':name(id)+'属性の'+example.name+'をスライムに発動');
   button.onclick=()=>{
    focus=slot;reflect();
    if(!reduced.matches)start();
   };
   boards.append(lane);
   const frames=timeline(example);
   return {id,example,slot,board,button,variant,frames,caption:lane.querySelector('.cast-spell'),index:-1,duration:frames.reduce((a,p)=>a+p.ms,0)};
  });
  end=Math.max(...lanes.map(l=>l.duration));
  seek.max=String(end);
  const constraint=form==='placement'?'設置は溶岩・重力・生命の3属性です。':form==='emission'?'重力・生命には放出型がありません。':'';
  byId('cast-info').textContent=(pair?'盤面の上で A・B を選び、下の属性をタップ。':'')+constraint+
   '同じ型は敵の配置と効果範囲をそろえています。威力や射程は習得例によって異なります。';
  if(shapes){
   byId('cast-info').textContent='金の印が戦闘で使う形です。'+(study==='dark'?'闇の棘はC案です。':'')+(form==='placement'?'ここでは溶岩・重力のみ比較できます。':form==='emission'?'重力には放出型がありません。':'');
  }
  if(arts)byId('cast-info').textContent=(pair?'盤面上の A または B を選んでから、補助魔法をタップ。':'')+'効果と残りターンは盤面の下で確認できます。';
  reflect();
  if(autoplay&&boards.getBoundingClientRect().top<0)boards.scrollIntoView({block:'start'});
  if(autoplay&&!reduced.matches)start();
  else{
   preview=true;
   draw(arts?753:shapes?(study==='gravity'?755:730):410);
   play.textContent='再生する';
  }
 }
 function choose(id){
  if(!enabled().includes(id))return;
  if(pair&&choice[1-focus]===id){
   focus=1-focus;
  }else if(choice[focus]!==id){
   if(id===preferred[1-focus])preferred[1-focus]=choice[focus];
   preferred[focus]=id;
  }
  change();
 }
 function loadLink(){
  const [type,left,right,variant]=location.hash.slice(1).split('/');
  arts=type==='arts';
  shapes=!arts&&right==='shapes';
  if(arts){
   form='basic';focus=0;pair=!left||!!right;
   const main=art.ids.includes('@'+left)?'@'+left:'@push';
   const second=art.ids.includes('@'+right)&&'@'+right!==main?'@'+right:main==='@pull'?'@push':'@pull';
   preferred=[main,second];ordinary=zoom=null;change(false);return;
  }
  ordinary=zoom=null;
  if(shapes){
   study=studies.includes(left)?left:'plant';
   match=Object.hasOwn(matchNames,variant)?variant:preferredPair(study);
  }
  form=Object.hasOwn(forms,type)?type:'area';
  pair=!ids.includes(left)||ids.includes(right);
  focus=0;
  const first=ids.includes(left)?left:'crystal';
  preferred=[first,ids.includes(right)&&right!==first?right:first==='sound'?'crystal':'sound'];
  change(false);
 }
 for(const [key,text] of Object.entries(forms)){
  const button=document.createElement('button');
  button.textContent=text;button.dataset.form=key;
  button.onclick=()=>{form=key;change()};
  picker.append(button);
 }
 for(const id of ids){
  const el=document.createElement('button');
  el.dataset.core=id;el.style.setProperty('--aw-tint',color(id));
  el.innerHTML=icon(id)+name(id)+'<b aria-hidden="true"></b>';
  el.onclick=()=>choose(id);
  list.append(el);
 }
 for(const id of studies){
  const el=document.createElement('button');
  el.dataset.study=id;
  const selected=giftaleImpactDefaults[id];
  el.innerHTML='<span>'+icon(id)+name(id)+'</span>'+[selected,selected==='a'?'b':'a'].map(k=>{
   const mark=giftaleImpactMark(id,k);
   return '<span'+(k===selected?' class="live-mark"':'')+'>'+mark.svg+mark.name+'</span>';
  }).join('');
  el.onclick=()=>{selectStudy(id);change()};
  rows.append(el);
 }
 toggle.onclick=()=>{
  if(!shapes){
   ordinary={pair,focus,choice,preferred,form};
   const valid=studies.filter(id=>castExamples[id][form]);
   study=valid.includes(choice[focus])?choice[focus]:valid.includes(study)?study:valid[0];
   match=preferredPair(study);focus=match==='ab'?0:1;shapes=true;
  }else{
   shapes=false;
   if(ordinary)({pair,focus,choice,preferred,form}=ordinary);
   else{pair=true;focus=0;preferred=[study,'fire'];choice=preferred.slice()}
  }
  change(false);
 };
 compare.onclick=()=>{
  if(shapes){
   if(pair){
    zoom={study,match,focus,variant:sides()[focus]};
    match=zoom.variant;
   }else if(zoom?.study===study&&zoom.variant===match){
    ({match,focus}=zoom);
    zoom=null;
   }
   else if(study==='dark'&&nightKeys.includes(match)){match='a'+match;focus=1}
   else if(match==='prev')match='diff';
   else{focus=match==='b'?1:0;match='ab'}
  }
  pair=!pair;change();
 };
 mute.onclick=()=>{giftaleAudio.setMuted(!giftaleAudio.settings().mute);updateSound()};
 play.onclick=()=>running?stop():start(at===end||preview?0:at);
 byId('ag-reset').onclick=()=>start();
 byId('ag-next').onclick=()=>{
  if(shapes){
   const valid=enabled();
   selectStudy(valid[(valid.indexOf(study)+1)%valid.length]);change();return;
  }
  const available=enabled().filter(id=>!pair||id!==choice[1-focus]);
  choose(available[(available.indexOf(choice[focus])+1)%available.length]);
 };
 seek.oninput=()=>{draw(Number(seek.value));stop()};
 loop.onclick=()=>{repeat=!repeat;press(loop,repeat);if(repeat&&!running)start()};
 for(const button of byId('cast-speed').children)button.onclick=()=>{
  speed=Number(button.dataset.rate);
  for(const el of byId('cast-speed').children)press(el,el===button);
  if(!running&&!reduced.matches)start();
 };
 art.build(choose,ids=>{preferred=ids;pair=true;focus=0;change()});
 window.addEventListener('hashchange',loadLink);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop()});
 window.addEventListener('pagehide',()=>{if(running)stop()});
 loadLink();
})();
