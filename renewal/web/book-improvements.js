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
 if(step<3)w.bookIntroStep=step+1;
 else{
  if(giftaleWorkshopPlan()?.step==='tune')return;
  w.bookIntroSeen=true;delete w.bookIntroStep;
 }
 save();render();
}
function v2BookGuideFocus(){
 const app=document.getElementById('app'),guide=app.querySelector('.v2-book-guide');
 if(!guide)return;
 document.body.classList.add("giftale-spotlight-active");
 if(guide.hasAttribute("data-mounted"))return;
 guide.setAttribute('data-mounted','');
 const section=guide.parentElement;
 section.classList.add('v2-book-focus');
 // A focused spell uses its normal action, so the next tap opens the real lab.
 const tune=guide.dataset.bookStep==='3'?section.querySelector('.spell-tune:not(:disabled)'):null;
 if(tune)tune.classList.add('v2-book-target');
 for(const control of app.querySelectorAll('button,input,select')){
  if(!guide.contains(control)&&control!==tune)control.inert=true;
 }
 guide.focus({preventScroll:true});
 guide.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
}
function v2DeckTune(x,id,s){
 const locked=!p.records?.['grass-cave']||renewalWorkshopRequired(p)||x.owner!==p&&!renewalMagicManagement();
 return '<button type="button" class="v2-deck-tune" aria-label="'+esc(learnName(s,x.build.learning))+'を改良" '+
  (locked?'disabled ':'')+'onclick="'+giftaleBookAction('giftaleBookTune',id)+'">改良</button>';
}
