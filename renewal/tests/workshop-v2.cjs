// Adapted from trial/tests/workshop7.cjs. Run from the built site root. Actual game editor, deck planner and save handler.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const ctx=vm.createContext({assert,console,document:{querySelector:()=>null}});
for(const file of ['core/spell-icons','data/learning-catalog','core/learning','core/learning-tuning',
 'core/learning-performance','core/renewal','core/growth','core/learning-battle',
 'core/spell-ui','core/onboarding','core/first-journey','ui/awake-stage','ui/awake-journey','ui/awake-examples'])
 vm.runInContext(load(file),ctx,{filename:file+'.js'});
const game=load('game'),titles=load('core/titles'),section=(from,to)=>{
 const i=game.indexOf(from),j=game.indexOf(to,i+from.length);assert(i>=0&&j>i,from);return game.slice(i,j);
};
const lines=game.split('\n').filter(line=>/^(const (esc|panel|singleNames|areaNames|learnShapeNames|learnForms|learnSpecialPrefixes)=|function (openHelp|firstGuide|learnDef|learnBaseName|learnName|learnMeta|learnIcon|learnRecovery|giftaleBookContext|giftaleBookTune)\(|helpText\.home=)/.test(line));
vm.runInContext([
 'const friendEnabled=()=>false;',
 titles.slice(titles.indexOf('const giftaleBetaTravelerEnabled'),titles.indexOf('function titleDiscoverFor(')),
 section('const helpText={','\n};')+'\n};',
 ...lines,
 section('function giftaleWorkshopPlan(','function giftaleWorkshopOpen('),
 section('function giftaleFinishWorkshop(','function giftalePwaOpen('),
 section('function learnCommit(','function learnResetConfirm('),
 section('function giftaleTuneComparison(','function giftaleTuneAdjustRows('),
 section('function renewalTuneContext(','function renewalRecordFirstClear('),
].join('\n'),ctx,{filename:'game-selection.js'});
vm.runInContext(`
let p,screen,learnEditId,learnPatch,giftaleTuneReturn,learnBookMode,snapshot,celebration;
const analytics=[],giftaleAnalyticsEvent=type=>analytics.push(type);
const render=()=>{},save=()=>{snapshot=JSON.stringify(p)},titleMigrate=()=>{},
  achievementAdd=()=>{},giftaleWorkshopTrack=()=>{},giftaleCelebration=(title,body)=>{celebration=[title,body]};
const notices=[],queueGuide=(title,body)=>notices.push({title,body});
const hero=(seed,level=2)=>{
 const learning=learningCreate(seed);
 learningAdvance(learning,level);
 return {level,power:102,mp:103,hp:104,giftaleIntro:'done',records:{'grass-cave':1},
  learning,learningDeck:learning.spells.slice(0,6).map(s=>s.id)};
};
const known=Object.keys(awExamples);
assert.equal(known.length,14);
for(const element of known){
 analytics.length=0;
 p=hero(awExamples[element].seed,1);
 const newlyAwakened=giftaleUnlockSecond(p);
 assert.ok(!p.learning.spells.some(s=>s.core==='@mana'));
 p.level=2;learningAdvance(p.learning,2);
 screen='book';notices.length=0;
 const spell=giftaleSecondSpell(p);
 assert.equal(spell.core,element);assert.equal(spell.id,newlyAwakened.id);
 const mana=p.learning.spells.find(s=>s.core==='@mana');
 // A legacy tutorial that pointed to the wrong spell must be redirected.
 p.spellWorkshopV1={renewalVersion:2,viewed:true,spellIds:[mana.id]};
 assert.deepEqual(renewalEnsureWorkshop().spellIds,[spell.id]);
 giftaleWorkshopMark('viewed');
 assert.deepEqual(giftaleWorkshopPlan(),{step:'tune',ids:[spell.id]});
 giftaleBookTune(mana.id);assert.equal(screen,'book');
 giftaleBookTune(spell.id);assert.equal(screen,'lab');
 firstGuide();assert.equal(notices.length,0);
 let page=renewalTuneEditor(spell,learnPatch,p,false);
 assert.match(page,/魔法の改良とは/);
 assert.match(page,/data-workshop-save disabled/);
 learnCommit();assert.ok(!p.tutorialCompleteV2);
 renewalTunePick(1);
 page=renewalTuneEditor(spell,learnPatch,p,false);
 assert.match(page,/data-tune-review/);assert.doesNotMatch(page,/選択中です|data-workshop-save disabled/);
 assert.ok(!p.tutorialCompleteV2);
 assert.equal((page.match(/class="tune-comparison"/g)||[]).length,1);
 const labels=[...page.matchAll(/data-workshop-choice [^>]+><strong>([^<]+)</g)].map(m=>m[1]);
 assert.equal(labels.length,renewalOptions(p.learning,spell).length-1);
 assert.ok(labels.length<=3&&new Set(labels).size===labels.length);
 assert.ok(labels.every(s=>!/[→（）]/.test(s)));
 learnCommit();assert.equal(screen,'book');
 assert.equal(notices[0].title,'チュートリアル完了！');assert.equal(notices[0].body.tutorialAdventure,true);
 // No beta title is granted just for playing v2. Only the verified legacy claim can supply it.
 assert.equal(celebration,undefined);
 assert.equal(giftaleGrantBetaTraveler(p),null);assert.deepEqual(p.titleUnlocked??[],[]);
 p=JSON.parse(snapshot);
 assert.deepEqual(analytics,['tutorialComplete']);assert.equal(p.tutorialCompleteV2,true);assert.equal(p.spellWorkshopV1.equippedId,spell.id);
 assert.equal(renewalWorkshopRequired(p),false);
 assert.deepEqual(Object.keys(p.learning.tuning),[spell.id]);
 assert.ok(renewalValidPatch(p.learning,spell,p.learning.tuning[spell.id]));
 for(const comp of [false,true]){
  screen=comp?'companionTune':'lab';notices.length=0;
  firstGuide();assert.equal(notices.length,0);
  page=renewalTuneEditor(spell,learnPatch,p,comp);
  assert.doesNotMatch(page,/gt-tune-help|選択中です|data-workshop-save|data-workshop-choice/);
  openHelp();assert.equal(notices[0].title,'魔法の改良とは？');assert.match(notices[0].body.join(''),/改良なし/);
 }
}
// Full decks from earlier builds must allow re-equipping the original boss spell.
p=hero(0,5);
const target=giftaleSecondSpell(p).id;
p.learningDeck=p.learning.spells.map(s=>s.id).filter(id=>id!==target).slice(0,6);
assert.equal(p.learningDeck.length,6);
renewalEnsureWorkshop();giftaleWorkshopMark('viewed');
let plan=giftaleWorkshopPlan();assert.equal(plan.step,'remove');
p.learningDeck.splice(p.learningDeck.indexOf(plan.ids[0]),1);
assert.deepEqual(giftaleWorkshopPlan(),{step:'equip',ids:[target]});
p.learningDeck.push(target);
assert.deepEqual(giftaleWorkshopPlan(),{step:'tune',ids:[target]});
p=hero(0,1);
assert.ok(renewalEnsureWorkshop()?.spellIds.length);
p=hero(0,1);p.learning.spells=[];p.learningDeck=[];
assert.equal(renewalWorkshopRequired(p),false);
console.log('PASS: 14 awakening spells, 1-1 workshop migration, save, on-demand help, old full and empty decks');
`,ctx);
