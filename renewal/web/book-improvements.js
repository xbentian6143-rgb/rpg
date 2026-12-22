// The four stops use real sections of the book, including the actual spell
// picked by the workshop planner. No duplicate spell list or tutorial deck.
function v2BookStep(w){
 if(screen!=='book'||!w?.viewed||w.bookIntroSeen)return -1;
 return [1,2,3].includes(w.bookIntroStep)?w.bookIntroStep:0;
}
function v2BookGuide(step,id){
 if(screen!=='book')return '';
 const w=giftaleSpellWorkshopState(p);
 if(v2BookStep(w)!==step||step===3&&id!==w.spellIds[0])return '';
 const [title,copy]=[
  ['装備中の魔法','ここでは、戦闘で使用する魔法を確認できます。'],
  ['魔法の検索・絞り込み','習得したすべての魔法を、条件を指定して検索できます。'],
  ['習得魔法の一覧','絞り込んだ魔法の中から、装備や改良したい魔法を選べます。'],
  ['第二属性の魔法','それでは、先ほど習得した魔法を改良してみましょう！']
 ][step];
 const tune=step===3&&giftaleWorkshopPlan()?.step==='tune';
 return '<aside class="v2-book-guide" data-book-step="'+step+'" tabindex="-1" aria-label="魔法書の案内 '+(step+1)+'/4">'+
  '<div><small>魔法書　'+(step+1)+' / 4</small><strong>'+title+'</strong><p>'+copy+'</p></div>'+
  (tune?'':'<button type="button" class="primary" onclick="v2BookNext('+step+')">'+(step===3?'装備を確認':'次へ')+'</button>')+'</aside>';
}
function v2BookNext(step){
 const w=giftaleSpellWorkshopState(p);
 if(!w||step!==v2BookStep(w)||giftaleResetting||guideOpen)return;
 const app=document.getElementById('app'),old=app.querySelector('.v2-book-guide');
 if(old&&old.dataset.ready!=='true')return;
 if(step===3){
  if(giftaleWorkshopPlan()?.step==='tune')return;
  w.bookIntroSeen=true;delete w.bookIntroStep;
  save();render();return;
 }
 w.bookIntroStep=step+1;
 save();
 // Change only the annotation. Replacing the whole book resets the browser's
 // scroll anchor, and makes the old and new positions impossible to follow.
 const target=old&&(step===0?app.querySelector('#learn-book-search')?.closest('.panel'):
  step===1?app.querySelector('#learn-book-results'):
  [...app.querySelectorAll('.spell-tune[data-spell-id]')].find(b=>b.dataset.spellId===w.spellIds[0])?.closest('.spell-book-card'));
 if(!target){render();return}
 old.parentElement.classList.remove('v2-book-focus');
 old.remove();
 target.insertAdjacentHTML('afterbegin',v2BookGuide(step+1,w.spellIds[0]));
 v2BookGuideFocus();
}
function v2BookGuideFocus(){
 const app=document.getElementById('app'),guide=app.querySelector('.v2-book-guide');
 if(!guide)return;
 document.body.classList.add('giftale-spotlight-active');
 if(guide.hasAttribute('data-mounted'))return;
 guide.setAttribute('data-mounted','');
 const section=guide.parentElement,step=Number(guide.dataset.bookStep);
 const tune=step===3?section.querySelector('.spell-tune:not(:disabled)'):null;
 const controls=app.querySelectorAll('button,input,select');
 for(const control of controls)control.inert=true;
 // The normal book scrolls in the document, not the inner battle/lab pane.
 // The floating pointer is anchored to its section, even on the desktop grid.
 const scroll=document.scrollingElement||document.documentElement;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const from=scroll.scrollTop;
 const gutter=step===2?Math.min(70,scroll.clientHeight*.09):20;
 const to=Math.max(0,Math.min(scroll.scrollHeight-scroll.clientHeight,
   from+guide.getBoundingClientRect().top-gutter-(window.visualViewport?.offsetTop||0)));
 const distance=to-from;
 const ms=reduced||Math.abs(distance)<2?0:Math.min(850,410+.5*Math.abs(distance));
 let start;
 function frame(now){
  if(!guide.isConnected||giftaleResetting||screen!=='book')return;
  if(guideOpen||document.querySelector('dialog[open]')){
   guide.removeAttribute('data-mounted');
   return;
  }
  start??=now;
  const t=ms?Math.min(1,(now-start)/ms):1;
  scroll.scrollTop=from+distance*t*t*(3-2*t);
  if(t<1){requestAnimationFrame(frame);return}
  section.classList.add('v2-book-focus');
  if(tune)tune.classList.add('v2-book-target');
  // No next action is enabled while the player is moving to the target.
  for(const control of controls)if(guide.contains(control)||control===tune)control.inert=false;
  guide.dataset.ready='true';
  guide.focus({preventScroll:true});
 }
 requestAnimationFrame(frame);
}
function v2DeckTune(x,id,s){
 const locked=!p.records?.['grass-cave']||renewalWorkshopRequired(p)||x.owner!==p&&!renewalMagicManagement();
 return '<button type="button" class="v2-deck-tune" aria-label="'+esc(learnName(s,x.build.learning))+'を改良" '+
  (locked?'disabled ':'')+'onclick="'+giftaleBookAction('giftaleBookTune',id)+'">改良</button>';
}
