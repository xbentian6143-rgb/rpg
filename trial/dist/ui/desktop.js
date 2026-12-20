// Desktop is an alternative presentation of the same game state. Keep the
// existing buttons, legality checks, board coordinates and tutorial targets.
const giftaleDesktop = (() => {
 const wide=matchMedia('(min-width: 900px) and (min-height: 520px)');
 function node(tag,style,html=''){
  const e=document.createElement(tag);e.className=style;e.innerHTML=html;return e;
 }
 // Small two-tone pixel silhouettes for navigation and the field header.
 const symbols={
  home:'M1 7H3V5H5V3H7V1H9V3H11V5H13V7H15V9H13V15H9V10H7V15H3V9H1Z',
  book:'M1 2H6V3H10V2H15V13H10V14H6V13H1ZM3 4V11H6V12H7V5H6V4ZM13 4H10V5H9V12H10V11H13Z',
  dungeon:'M7 0H9V2H12V4H14V7H16V9H14V12H12V14H9V16H7V14H4V12H2V9H0V7H2V4H4V2H7ZM5 3V5H3V11H5V13H11V11H13V5H11V3ZM9 5H11V7H10V9H8V10H7V11H5V9H6V7H8V6H9Z',
  dex:'M3 2H7V3H8V7H7V8H3V7H2V3H3ZM11 4H14V5H15V8H14V9H11V8H10V5H11ZM2 9H8V10H9V11H10V14H0V11H1V10H2ZM11 10H15V11H16V14H12V11H11Z',
  sword:'M12 1H15V5H14V6H13V7H12V8H11V9H10V10H9V11H11V13H8V12H6V13H5V14H3V16H0V13H2V11H3V10H4V8H3V5H5V7H6V6H7V5H8V4H9V3H10V2H12Z'
 };
 function icon(key){
  return '<svg aria-hidden="true" class="pc-pixel" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges"><path fill-rule="evenodd" d="'+symbols[key]+'"/></svg>';
 }
 function chrome(){
  const nav=document.getElementById('nav'),header=document.querySelector('.giftale-header');
  if(!wide.matches){
   if(nav.parentNode===header)document.querySelector('main').after(nav);
   document.querySelectorAll('.pc-landscape, .nav-item .pc-pixel').forEach(el=>el.remove());
   return;
  }
  if(nav.parentNode!==header)header.insertBefore(nav,header.querySelector('.header-tools'));
  const keys=['home','book','dungeon','dex'];
  nav.querySelectorAll('.nav-item').forEach((el,i)=>{
   if(!el.querySelector('.pc-pixel'))el.insertAdjacentHTML('afterbegin',icon(keys[i]));
  });
  const holder=document.querySelector('.giftale-title,.home-avatar-stage,.gt-reveal .giftale-hero');
  if(holder&&!holder.querySelector('.pc-landscape')&&typeof giftaleHorizon==='function'){
   const sky=node('canvas','pc-landscape');
   sky.setAttribute('aria-hidden','true');
   giftaleHorizon(sky,!holder.classList.contains('giftale-title'));
   holder.prepend(sky);
  }
 }
 function party(app){
  const list=node('aside','pc-party pc-box','<h3>味方</h3>');
  const group=b.party||[{...b,name:giftalePlayerName(p.avatarName),character:p}];
  const controls=app.querySelectorAll('button[onclick^="partySelect("]');
  group.forEach((member,i)=>{
   const current=i===(b.actor??0), ch=member.character, live=current?b:member;
   const item=controls[i]||node('div','');
   item.removeAttribute('style');item.className='pc-member'+(current?' pc-current':'');
   const state=!live.hp?'戦闘不能':partyParalysisSkips.has(member)&&member.acted?'麻痺':member.acted?'行動済み':b.done||b.phase==='stairs'?'':b.phase==='enemy'?'':current&&!b.busy?'操作中':current?'行動中':'未行動';
   const stats=battleBar('HP',live.hp,battleMaxHP(ch,live),'#82d6a1')+battleBar('MP',live.mp,ch.mp,'#82bbf5');
   item.innerHTML='<span class="pc-portrait" aria-hidden="true">'+avatarSVG(battleAvatar(i),true)+'</span>'+
    '<div class="pc-info"><div class="pc-person"><strong>'+esc(member.name)+(member.friendUid?'（フレンド）':'')+'</strong><small>Lv.'+ch.level+'</small></div>'+
    '<div class="pc-bars">'+stats+'</div></div><small class="pc-state">'+state+'</small>';
   list.append(item);
   const effects=node('div','pc-effects',(state==='麻痺'?'<strong class="ef-skip">麻痺で行動不能</strong>':'')+statusLine(live.effects,ch));
   if(effects.textContent.trim())list.append(effects);
  });
  if(group.length>2)list.classList.add('pc-squad');
  const enemies=app.querySelector('.battle-enemies');
  if(enemies?.childElementCount)list.append(node('h3','','敵'),enemies);
  return list;
 }
 function field(app){
  const field=node('div','pc-field'),stage=app.querySelector('.battle-stage');
  const board=stage.querySelector('.battle-board'),actions=stage.querySelector('.phase-actions,.stairs-next');
  board.querySelectorAll('button').forEach((cell,i)=>{
   if(!cell.hasAttribute('aria-label')){
    const enemy=cell.querySelector('.enemy-number')?.textContent;
    cell.setAttribute('aria-label',(i%7+1)+'列 '+(Math.floor(i/7)+1)+'行'+(enemy?' 敵'+enemy:''));
   }
  });
  // Keep the action row the same height when moves switch to spells.
  if(actions?.classList.contains('move-phase-actions')){
   for(const button of actions.querySelectorAll('button')){
    const [label,amount]=button.textContent.split('（');
    if(!amount)continue;
    const count=node('small','pc-cost');
    count.textContent=amount.replace('）','');
    button.replaceChildren(label,count);
   }
  }
  stage.replaceChildren(board);field.append(stage);
  if(actions)field.append(actions);
  if(b.done){
   const result=app.querySelector('.panel:nth-child(2)');
   if(result){result.classList.add('pc-result');field.append(result)}
  }
  return field;
 }
 function instructions(app){
  const rail=node('aside','pc-skills pc-box');
  const message=app.querySelector('.battle-stage>p'), detail=app.querySelector('.gt-target');
  const summary=node('div','pc-summary');
  if(b.done)summary.append(node('h3','',b.win?'攻略成功！':'探索終了'));
  else if(message){
   if(b.phase==='move'){
    message.innerHTML='移動先を選択 <small>最大 '+moveLimit(2,b.effects)+' マス</small>';
    summary.append(message,node('p','pc-note','緑のマスに移動すると、魔法を選べます。'+(b.party?'味方を選ぶと操作を切り替えられます。':'')));
   }else{
    if(b.phase==='magic'&&!message.querySelector('.ef-note'))message.textContent='魔法発動';
    summary.append(message);
    if(detail)summary.append(detail);
   }
  }
  rail.append(summary);const hint=app.querySelector('.ward-tip');if(hint)rail.append(hint);
  const prompt=app.querySelector('[data-spotlight-prompt]');
  if(prompt)rail.append(prompt);
  const deck=app.querySelector('.battle-deck-title + .battle-deck');
  if(deck&&!b.done){
   rail.append(node('h3','','装備魔法'),deck);
  }else if(!b.done&&b.phase==='move'){
   // Show the active caster's ranges before movement. These are previews only.
   const cards=b.deck.map(id=>{
    const {s,c}=learningBattlePreview(battleChar(),b,id);
    return giftaleDeckCard(s,c,battleChar());
   });
   rail.append(node('h3','','装備魔法 <small>移動後に選択</small>'),node('div','battle-deck pc-preview',cards.join('')));
  }else{
   const recent=node('div','pc-recent','<h3>戦闘ログ</h3>');
   for(const line of b.log.slice(0,7))recent.append(node('p','',esc(line)));
   rail.append(recent);
  }
  return rail;
 }
 function battle(app){
  const head=app.querySelector('.gt-battle-title');
  if(!head)return;
  const area=node('div','pc-battle');
  head.insertAdjacentHTML('afterbegin',icon('sword'));
  const members=party(app),rail=instructions(app),utilities=app.querySelector('.battle-utilities');
  // Keep the first resistance explanation visible without covering spells.
  const lesson=rail.querySelector('.spell-spotlight-explanation');
  if(lesson)members.prepend(lesson);
  const arena=field(app);
  const footer=node('footer','pc-battle-foot');
  const log=node('div','pc-message');
  if(b.log.length)log.textContent=b.log[0];
  else log.textContent=b.tutorial?'草むらからスライムが飛び出した。':D[b.id][0]+'で魔物に遭遇した。';
  footer.append(log,utilities);
  area.append(head,members,arena,rail,footer);
  app.replaceChildren(area);
 }
 let lastScreen='';
 function update(){
  if(wide.matches&&lastScreen!==screen&&window.scrollY>0)window.scrollTo(0,0);
  lastScreen=screen;
  chrome();
  if(wide.matches&&screen==='battle')battle(document.getElementById('app'));
 }
 // The frame changes only on breakpoint crossings, never on a regular resize.
 wide.addEventListener('change',()=>{
  if(document.body.dataset.screen==='battle'&&b)render();
  else chrome();
  giftaleWorkshopSpotlightSchedule();
 });
 return {update,wide};
})();
