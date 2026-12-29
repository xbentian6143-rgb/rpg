// Run the real book, draft picker and hero/companion persistence paths in memory.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=name=>fs.readFileSync('dist/'+name+'.js','utf8');
const game=read('game'),ctx=vm.createContext({assert,console,document:{querySelector:()=>null}});
for(const name of ['core/spell-icons','data/learning-catalog','core/learning','core/learning-performance',
 'core/learning-tuning','core/renewal','core/onboarding','core/growth','core/party-journey','core/spell-ui','ui/talent-discovery','ui/spell-notes'])
 vm.runInContext(read(name),ctx,{filename:name+'.js'});
const part=(from,to)=>{
 const i=game.indexOf(from),j=game.indexOf(to,i+from.length);
 assert(i>=0&&i<j,from);return game.slice(i,j);
};
const lines=game.split('\n').filter(line=>/^(const (esc|panel|singleNames|areaNames|learnForms|learnShapeNames|learnSpecialPrefixes)=|function (learnDef|learnBaseName|learnName|learnMeta|learnIcon|learnRecovery|giftaleBookAction|giftaleBookContext|giftaleBookTune|roster|companionBuild|learningAutoDeck|renewalMagicManagement)\()/.test(line));
vm.runInContext([...lines,part('function learnCommit(','function learnResetConfirm('),
 part('function giftaleTuneComparison(','function giftaleTuneAdjustRows('),
 part('function learnBookRows(','function learnBookDeck('),
 part('let companionTuneDraft=','function giftaleCompanionResetConfirm('),
 part('function renewalTuneContext(','function renewalRecordFirstClear(')
].join('\n'),ctx,{filename:'art-editor-ui.js'});
vm.runInContext(`
let p,screen,joinedCompanionIndex,learnEditId,learnPatch,giftaleTuneReturn,learnBookMode='all',learnBookCore='all',learnBookQuery='',saves=0;
let notice='';
const save=()=>saves++,render=()=>{},achievementAdd=()=>{},queueGuide=(t,b)=>{notice=t+b};
function hero(seed,level,rules=4){
 const learning=learningCreate(seed,false,3,rules);
 learningAdvance(learning,level);
 return {level,learning,learningDeck:learning.spells.slice(0,6).map(s=>s.id),hp:110,power:120,mp:125,
  records:{'grass-cave':1},tutorialCompleteV2:true,giftaleIntro:'done',renewalIntroTune:true};
}
const page=()=>renewalTuneEditor(p.learning.spells.find(s=>s.id===learnEditId),learnPatch,p,false);
const seen=new Set();
let checkedLock=false,checkedRestore=false;
for(let seed=0;seed<10;seed++){
 p=hero(seed,30);
 screen='book';
 assert.match(learnBookRows(),/方式変更・改良/);
 for(const s of p.learning.spells.filter(s=>s.artVariants)){
  const order=p.learning.artTalents[s.core].order;
  const before=JSON.stringify(p),count=saves;
  screen='book';giftaleBookTune(s.id);
  assert.equal(screen,'lab');
  for(const [i,key] of order.entries()){
   seen.add(key);
   giftaleArtFormPick(i);
   const label=giftaleArtFormName(key);
   const content=page();
   assert(content.includes('「'+label+'」で保存'));
   assert.match(content,/gt-art-compare/);
   assert.doesNotMatch(content,/undefined|NaN|才能値/);
   if(key==='emission'&&s.target==='ally')assert.match(content,/自分と前方の味方/);
   if(key==='self')assert.match(content,/自分だけ/);
   assert.equal(learningTunePreview(s,learnPatch).artForm,key);
   const opts=renewalOptions(p.learning,s,key);
   if(opts.length>1){
    renewalTunePick(1);
    assert.equal(learnPatch.artForm,key);
    assert.equal(renewalPatchKey(s,learnPatch),renewalPatchKey(s,opts[1].patch));
   }
  }
  assert.equal(JSON.stringify(p),before);assert.equal(saves,count);
  const selected=learnPatch.artForm,savedKey=renewalPatchKey(s,learnPatch);
  learnCommit();
  assert.equal(saves,count+1);
  assert.equal(learningEffectiveSpell(p.learning,s.id).artForm,selected);
  assert(notice.includes('「'+giftaleArtFormName(selected)+'」'));
  giftaleArtFormPick(0);
  assert.equal(learningTunePreview(s,learnPatch).artForm,s.artForm);
  giftaleArtFormPick(order.length-1);
  assert.equal(renewalPatchKey(s,learnPatch),savedKey);
  checkedRestore=true;
  // A switch back to the original form and its default removes the patch.
  giftaleArtFormPick(0);renewalTunePick(0);learnCommit();
  assert.equal(p.learning.tuning?.[s.id],undefined);
 }
 const s=p.learning.spells.find(s=>s.artVariants&&p.learning.artTalents[s.core].order.length>2);
 if(s&&!checkedLock){
  p=hero(seed,s.level);screen='book';giftaleBookTune(s.id);
  const next=p.learning.artTalents[s.core].order[2];
  assert(page().includes('Lv.'+(s.level+3)+' '+giftaleArtFormName(next)));
  const original=JSON.stringify(learnPatch);
  giftaleArtFormPick(2);assert.equal(JSON.stringify(learnPatch),original);
  learnPatch={artForm:next};const count=saves;learnCommit();assert.equal(count,saves);
  assert.match(notice,/保存できません/);
  learnPatch={};learningAdvance(p.learning,s.level+3);p.level+=3;
  giftaleArtFormPick(2);assert.equal(learnPatch.artForm,next);
  assert(page().includes('「'+giftaleArtFormName(next)+'」で保存'));
  checkedLock=true;
 }
}
assert(checkedLock&&checkedRestore);
for(const key of ['basic','self','aura','emission','area','placement'])assert(seen.has(key),key);
p=hero(0,30);
const member=(seed)=>({seed,renewalCandidateVersion:3,talentRules:4,joined:3});
p.companion={...member(1),journeyRole:'apprentice'};p.extraCompanions=[member(2)];p.records['union-sanctuary']={};
for(const index of [0,1]){
 const owner=roster()[index],other=roster()[1-index];
 const build=companionBuild(owner.seed,p.level);
 const s=build.learning.spells.find(x=>x.artVariants);
 const order=build.learning.artTalents[s.core].order;
 owner.manualDeck=[s.id];
 const otherTuning=JSON.stringify(other.magicTuning),heroBook=JSON.stringify(p.learning);
 screen='companionMagic';joinedCompanionIndex=index;
 assert.match(learnBookRows(),/方式変更・改良/);
 giftaleBookTune(s.id);assert.equal(screen,'companionTune');
 giftaleArtFormPick(1);
 const opts=renewalOptions(build.learning,s,order[1]);
 if(opts.length>1)renewalTunePick(1);
 assert.equal(owner.magicTuning,undefined);
 assert(companionTunePage().includes('「'+giftaleArtFormName(order[1])+'」で保存'));
 companionTuneCommit();
 const restored=companionBuild(owner.seed,p.level);
 assert.equal(learningEffectiveSpell(restored.learning,s.id).artForm,order[1]);
 assert.deepEqual(restored.learningDeck,[s.id]);
 assert.equal(JSON.stringify(other.magicTuning),otherTuning);assert.equal(JSON.stringify(p.learning),heroBook);
 companionTuneOpen(index,s.id);
 assert(companionTunePage().includes('「'+giftaleArtFormName(order[1])+'」で保存'));
}
p=hero(0,20,3);screen='book';
assert.doesNotMatch(learnBookRows(),/方式変更・改良/);
giftaleBookTune(p.learning.spells.find(s=>s.core.startsWith('@')).id);
assert.doesNotMatch(page(),/gt-art-forms|gt-art-compare/);
console.log('PASS: form previews, locks, tuning, hero and both companion saves, prior spellbooks.');
`,ctx,{filename:'art-editor-checks.js'});
