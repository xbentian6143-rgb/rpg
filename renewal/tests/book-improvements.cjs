// Exercise the built client; only the DOM and network are fixtures.
'use strict';
const assert=require('node:assert/strict');
const {browser,violations}=require('./google-flow.cjs');

async function cave(){
 const device=browser(),page=await device.boot();await device.draw(page);
 page.run(`
  p.giftaleIntro='done';p.records={};guideQueue.length=0;guideOpen=false;screen='dungeon';b=null;
  giftaleUnlockSecond(p);p.level=2;learningAdvance(p.learning,2);
  p.records['grass-cave']={count:1,turn:4,level:2};
  p.spellWorkshopV1=giftaleSpellWorkshopCreate(p,1);
  p.returnMap={result:{...giftaleDungeonResult({id:0,turn:4,hp:100,resultEarnedXp:100,startLevel:1}),story:'道が開いた。',chapter:1}};
  p.guideSeen={dungeon:true};save();
 `);
 return {page,device};
}
function resultDialog(page){
 const {document,run}=page,create=document.createElement;
 let result;
 document.createElement=tag=>{
  const d=create(tag);if(tag!=='dialog')return d;
  result=d;
  const callbacks={};
  d.addEventListener=(event,fn)=>callbacks[event]=fn;
  d.showModal=()=>d.open=true;
  d.close=()=>{d.open=false;callbacks.close?.()};
  const select=d.querySelector;
  d.querySelector=s=>{
   if(!d.innerHTML.includes(s.slice(1,-1)))return null;
   const btn=select(s);
   btn.addEventListener=(event,fn)=>btn['on'+event]=fn;
   return btn;
  };
  return d;
 };
 run("queueGuide('ダンジョンクリア！',p.returnMap.result)");
 document.createElement=create;
 return result;
}
function guide(page,step){
 const {app,run}=page;
 assert.equal(run('screen'),'book');
 assert.equal(run('guideOpen'),false);
 assert.equal((app.innerHTML.match(/class="v2-book-guide"/g)||[]).length,1);
 assert.match(app.innerHTML,new RegExp('data-book-step="'+step+'"'));
 assert(app.innerHTML.includes(['戦闘で使用する魔法','条件を指定して検索','装備や改良したい魔法','先ほど習得した魔法'][step]));
 const positions=['book-deck-heading','learn-book-search','id="learn-book-results"'].map(k=>app.innerHTML.indexOf(k));
 assert(positions[0]>0&&positions[1]>positions[0]&&positions[2]>positions[1]);
 const marker=app.innerHTML.indexOf('data-book-step');
 if(step===0)assert(marker<positions[0]);
 if(step===1)assert(marker>positions[0]&&marker<positions[1]);
 if(step>=2)assert(marker>positions[2]);
 if(step===3){
  const target=run('giftaleSecondSpell(p).id');
  assert.equal(run('p.spellWorkshopV1.spellIds[0]'),target);
  assert(app.innerHTML.slice(marker).split('</section>')[0].includes('data-workshop-action="tune" data-spell-id="'+target+'"'));
 }
 // The callout and the actual tune button are both inactive in flight.
 // A restored stop must behave just like a newly reached one.
 scrollCheck(page,step);
 if(step===0){
  scrollCheck(page,step,'reduced');
  scrollCheck(page,step,'detach');
  scrollCheck(page,step,'dialog');
 }
}
function scrollCheck({run,app,document},step,mode){
 const oldQuery=app.querySelector,oldAll=app.querySelectorAll,oldScroll=document.scrollingElement;
 const frames=[],classes=[],next={},filter={},tune={classList:{add:c=>classes.push(c)}};
 let mounted=false,focused=false;
 const scroll=document.scrollingElement={scrollTop:65,scrollHeight:2500,clientHeight:700};
 const focus={dataset:{bookStep:String(step)},contains:el=>next===el,isConnected:true,
  parentElement:{classList:tune.classList,querySelector:()=>tune},
  hasAttribute:()=>mounted,setAttribute(){mounted=true},removeAttribute(){mounted=false},
  getBoundingClientRect(){return {top:720-scroll.scrollTop}},
  focus(options){assert(options.preventScroll);focused=true}};
 document.testFrame=fn=>frames.push(fn);
 document.testMotion=()=>({matches:mode==='reduced'});
 app.querySelector=s=>s==='.v2-book-guide'?focus:null;
 app.querySelectorAll=()=>[next,filter,tune];
 try{
  run('document.oldFrame=requestAnimationFrame;document.oldMotion=matchMedia;requestAnimationFrame=document.testFrame;matchMedia=document.testMotion');
  run('v2BookGuideFocus();v2BookGuideFocus()');
  assert.equal(frames.length,1);
  assert(next.inert&&filter.inert&&tune.inert);
  assert(!focused&&!classes.length&&!focus.dataset.ready);
  frames.shift()(0);
  if(mode!=='reduced'){
   assert.equal(scroll.scrollTop,65);
   frames.shift()(310);
   assert(scroll.scrollTop>65&&scroll.scrollTop<650);
   assert(!focused&&!classes.length&&!focus.dataset.ready);
   assert(next.inert&&filter.inert&&tune.inert);
   run('v2BookNext('+step+')');
   assert.equal(run('v2BookStep(p.spellWorkshopV1)'),step);
   if(mode==='detach')focus.isConnected=false;
   if(mode==='dialog')run('guideOpen=true');
   frames.shift()(900);
   if(mode==='detach'||mode==='dialog'){
    assert(!focused&&!classes.length&&!frames.length);
    if(mode==='dialog')assert.equal(mounted,false);
    return;
   }
  }
  assert.equal(scroll.scrollTop,step===2?657:700);
  assert(focused&&classes.includes('v2-book-focus'));
  assert.equal(focus.dataset.ready,'true');
  assert.equal(classes.includes('v2-book-target'),step===3);
  assert(!next.inert&&filter.inert);
  assert.equal(!!tune.inert,step!==3);
  assert(!frames.length);
 }finally{
  run('requestAnimationFrame=document.oldFrame;matchMedia=document.oldMotion;guideOpen=false');
  app.querySelector=oldQuery;app.querySelectorAll=oldAll;document.scrollingElement=oldScroll;
 }
}
// Exercise the actual in-place path across the deck, filter, list, and spell.
function transition({run,app},step){
 const oldQuery=app.querySelector,oldAll=app.querySelectorAll,book=app.innerHTML;
 const target={insertAdjacentHTML(where,s){
  assert.equal(where,'afterbegin');assert(s.includes('data-book-step="'+(step+1)+'"'));
  this.marked=true;
 }};
 const old={dataset:{ready:'true'},remove(){this.removed=true},
  parentElement:{classList:{remove:k=>assert.equal(k,'v2-book-focus')}}};
 const item={dataset:{spellId:run('p.spellWorkshopV1.spellIds[0]')},closest:()=>target};
 app.querySelector=s=>s==='.v2-book-guide'?(old.removed?null:old):s==='#learn-book-search'?item:s==='#learn-book-results'?target:null;
 app.querySelectorAll=s=>s==='.spell-tune[data-spell-id]'?[item]:[];
 try{
  run('v2BookNext('+step+');v2BookNext('+step+')');
  assert(old.removed&&target.marked);
  assert.equal(app.innerHTML,book);
  assert.equal(run('v2BookStep(p.spellWorkshopV1)'),step+1);
 }finally{app.querySelector=oldQuery;app.querySelectorAll=oldAll}
}
(async()=>{
 const c=await cave(),result=resultDialog(c.page);
 assert.match(result.innerHTML,/data-result-close>魔法書へ/);
 assert.doesNotMatch(result.innerHTML,/data-result-book/);
 const finish=result.querySelector('[data-result-close]').onclick;
 finish();finish();
 let page=c.page;
 assert(!page.run('p.returnMap.result'));
 const initial=page.run('JSON.stringify([p.learning,p.learningDeck,p.records])');
 for(let step=0;step<4;step++){
  guide(page,step);
  page=await c.device.boot();guide(page,step);
  assert.equal(page.run('JSON.stringify([p.learning,p.learningDeck,p.records])'),initial);
  if(step<3){transition(page,step);page.run('render()')}else page.run('v2BookNext(3)');
 }
 const {run,app}=page;
 assert.equal(run("giftaleWorkshopPlan().step"),'tune');
 assert.equal(run('screen'),'book');
 run('giftaleBookTune(giftaleSecondSpell(p).id)');
 assert.equal(run('screen'),'lab');
 assert.match(app.innerHTML,/改良なし/);assert.doesNotMatch(app.innerHTML,/未改良/);
 assert.match(app.innerHTML,/data-workshop-save disabled/);
 run('giftaleBookBack()');
 assert.doesNotMatch(app.innerHTML,/v2-book-guide/);
 run('giftaleBookTune(giftaleSecondSpell(p).id);renewalTunePick(1);guideOpen=true;learnCommit()');
 assert.equal(run('p.tutorialCompleteV2'),true);
 assert.equal(run('p.spellWorkshopV1.bookIntroSeen'),true);
 assert(!run('renewalWorkshopRequired(p)'));
 run("guideOpen=false;guideQueue.length=0;p.level=9;learningAdvance(p.learning,p.level);p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);render()");
 assert.equal((app.innerHTML.match(/class="v2-deck-tune"/g)||[]).length,6);
 assert.equal((app.innerHTML.match(/data-workshop-action="remove"/g)||[]).length,6);
 assert.doesNotMatch(app.innerHTML,/v2-book-guide/);
 const deck=run('JSON.stringify(p.learningDeck)');
 for(const id of JSON.parse(deck)){
  assert(app.innerHTML.includes('onclick="giftaleBookTune(&quot;'+id+'&quot;)">改良'));
  run('giftaleBookTune('+JSON.stringify(id)+')');
  assert.equal(run('screen'),'lab');assert.equal(run('learnEditId'),id);
  assert.match(app.innerHTML,/改良なし/);
  run('giftaleBookBack()');
 }
 assert.equal(run('JSON.stringify(p.learningDeck)'),deck);
 run("giftaleBookToggle(p.learningDeck[0])");assert.equal(run('p.learningDeck.length'),5);
 run(`p.records['pack-forest']={};
  p.companion={...companionCandidates()[0],joined:3,journeyRole:'apprentice'};
  p.records['demon-castle']={};p.records['deep-sea-temple']={};p.records['twin-fort']={};p.records['union-sanctuary']={};
  p.extraCompanions=[{...companionCandidates()[1],joined:9,journeyRole:'veteran'}];
  companionManageMagic(0)`);
 assert.match(app.innerHTML,/class="v2-deck-tune"/);
 run('giftaleBookTune(giftaleBookContext().deck[0])');assert.equal(run('screen'),'companionTune');
 assert.match(app.innerHTML,/改良なし/);
 run('giftaleBookBack()');assert.equal(run('screen'),'companionMagic');
 const old=await cave();
 old.page.run('p.returnMap.result.workshopPrompt=true;save()');
 const migrated=await old.device.boot();
 guide(migrated,0);
 migrated.run(`p.level=9;learningAdvance(p.learning,p.level);
  p.learningDeck=p.learning.spells.map(s=>s.id).filter(id=>id!==p.spellWorkshopV1.spellIds[0]).slice(0,6);
  v2BookNext(0);v2BookNext(1);v2BookNext(2)`);
 guide(migrated,3);
 assert.match(migrated.app.innerHTML,/装備を確認/);
 assert.equal(migrated.run('v2BookNext(3);giftaleWorkshopPlan().step'),'remove');
 assert.equal(migrated.run('giftaleBookToggle(giftaleWorkshopPlan().ids[0]);giftaleWorkshopPlan().step'),'equip');
 assert.equal(migrated.run('giftaleBookToggle(giftaleWorkshopPlan().ids[0]);giftaleWorkshopPlan().step'),'tune');
 assert.deepEqual(violations,[]);
 console.log('PASS: first cave → 4 scroll → highlight → bubble steps, reloads, cancellation, reduced motion, old prompts, full decks, hero & companion quick tune, unchanged tuning and deck rules');
})().catch(e=>{console.error(e);process.exitCode=1});
