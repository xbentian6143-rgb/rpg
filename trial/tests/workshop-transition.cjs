// First cave result, resumable invitation, and book introduction. The editor
// itself (including old decks) is covered by workshop7.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync('dist/'+name+'.js','utf8'),game=read('game');
const part=(a,z)=>{const i=game.indexOf(a),j=game.indexOf(z,i);assert(i>=0&&j>i,a);return game.slice(i,j)};
let active;
class Dialog {
 constructor(){this.handlers={};this.buttons={}}
 setAttribute(){}
 addEventListener(event,fn){this.handlers[event]=fn}
 querySelector(sel){
  if(!this.innerHTML.includes(sel.slice(1,-1)))return null;
  return this.buttons[sel]??={addEventListener(type,fn){this.onclick=fn}};
 }
 showModal(){assert(!active);active=this;this.open=true}
 close(){assert(this.open);this.open=false;active=null;this.handlers.close()}
 remove(){}
}
const ctx=vm.createContext({assert,document:{createElement:()=>new Dialog(),body:{append(){}},querySelector:()=>active},
 current:()=>active,resetDialog:()=>{active=null}});
for(const f of ['core/spell-icons','data/definitions','data/learning-catalog','core/learning','core/learning-tuning',
 'core/learning-performance','core/renewal','core/growth','core/learning-battle','core/spell-ui','core/onboarding',
 'core/first-journey','ui/awake-stage','ui/awake-journey','ui/awake-examples','ui/journey-polish']){
 vm.runInContext(read(f),ctx,{filename:f});
}
vm.runInContext([
 ...game.split('\n').filter(l=>/^(const (esc|singleNames|areaNames|learnShapeNames|learnForms|learnSpecialPrefixes|chapterNumbers)=|function (learnDef|learnBaseName|learnName|queueGuide|showNextGuide)\()/.test(l)),
 part('function giftaleDungeonResult(', 'function end(win)'),
 part('function giftaleWorkshopPlan(', '// Spotlight follows'),
 part('function giftaleWorkshopSpotlightUpdate()', ' let config=giftaleIntroSpotlightPlan()')+'return "ready";}'
].join('\n'),ctx);
vm.runInContext(`
let p,screen,b,guideOpen=false,guideQueue=[],saved,learnBookMode,learnBookCore,learnBookQuery,giftaleReading=false;
const noop=()=>{},giftaleAudio={guide:noop},giftaleResetting=false,giftaleFlowActive=false,
 giftaleWorkshopSpotlightClear=noop,giftaleWorkshopSpotlightSchedule=noop,render=noop,
 giftaleRoadStory={refreshResult:noop},giftaleRoadBook={prose:t=>t},roster=()=>[],giftalePlayerName=()=>'あなた';
function save(){saved=JSON.stringify({p,screen})}
function reload(){
 resetDialog();guideOpen=false;guideQueue.length=0;({p,screen}=JSON.parse(saved));
 giftaleJourneyResume();if(screen==='book')giftaleWorkshopSpotlightUpdate();
}
for(const {seed} of Object.values(awExamples)){
 p={level:1,giftaleIntro:'done',records:{},learning:learningCreate(seed),learningDeck:[]};
 const spell=giftaleUnlockSecond(p);p.level=2;learningAdvance(p.learning,2);
 const name=learnName(spell,p.learning);
 screen='dungeon';p.records['grass-cave']=1;
 p.spellWorkshopV1=giftaleSpellWorkshopCreate(p,1);
 p.returnMap={result:{...giftaleDungeonResult({id:0,turn:4,hp:100,resultEarnedXp:100,startLevel:1}),story:'道が開いた。',chapter:1}};
 save();reload();
 let d=current();
 assert(d.innerHTML.includes(name));assert.equal(d.innerHTML.match(/マナチャージ/g).length,1);
 assert.doesNotMatch(d.innerHTML,/最大HPの一部|魔法書へ|改良|レベルアップ！/);
 assert.match(d.innerHTML,/探索を終了する/);
 const finish=d.querySelector('[data-result-close]').onclick;finish();finish();
 assert.equal(screen,'dungeon');assert.equal(p.spellWorkshopV1.viewed,false);
 assert(current().innerHTML.includes(name));reload();
 d=current();assert.match(d.innerHTML,/新しく覚えた魔法を改良してみよう！/);
 assert.match(d.innerHTML,/魔法書へ/);assert.doesNotMatch(d.innerHTML,/クリアターン|マナチャージ/);
 d.querySelector('[data-workshop-next]').onclick();assert.equal(screen,'book');assert(!p.returnMap.result);
 giftaleWorkshopSpotlightUpdate();assert(current());reload();
 d=current();assert.match(d.innerHTML,/魔法書のご案内.*魔法を確認する.*装備を入れ替える.*魔法を改良する/);
 assert(d.innerHTML.includes(name));
 giftaleWorkshopSpotlightUpdate();assert.equal(current(),d);
 d.querySelector('[data-workshop-next]').onclick();assert.equal(p.spellWorkshopV1.bookIntroSeen,true);
 reload();assert(!current());assert.equal(giftaleWorkshopSpotlightUpdate(),'ready');
 assert.deepEqual(giftaleWorkshopPlan(),{step:'tune',ids:[spell.id]});
 assert.equal(p.records['grass-cave'],1);
}
`,ctx);
console.log('PASS cave result -> invitation -> book guide -> tune for all 14 elements, reload at each step');
