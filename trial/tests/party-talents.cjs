// node tests/party-talents.cjs — exercise actual candidate generation and account serialization.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('dist/'+f+'.js','utf8'),game=read('game');
for(const slot of ['talents','arts']){
const ctx=vm.createContext({assert,slot,location:{search:'?save='+slot},URLSearchParams});
for(const f of ['storage/account','core/talent','core/spell-icons','data/definitions','data/companion-names',
 'data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal',
 'core/growth','core/learning-battle','core/presentation','core/spell-ui','core/party-journey']){
 vm.runInContext(read(f),ctx,{filename:f+'.js'});
}
const part=(a,z)=>{const i=game.indexOf(a),j=game.indexOf(z,i);assert(i>=0&&j>i,a);return game.slice(i,j)};
const lines=game.split('\n').filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=|function (learnDef|learnIcon|learnMeta|learnName|learnBaseName|roster|giftalePlayerName|giftalePersonality|companionBuild|renewalMagicManagement|pendingRecruit|renewalFirstRecruit|chapterSize|learningAutoDeck|partyManagementUnlocked)\()/.test(line));
vm.runInContext([...lines,
 ...read('ui/avatars').split('\n').filter(l=>/^const avatarPalettes=|^function avatarData\(/.test(l)),
 part('const companionTraits=','function avatarGallery('),part('function companionCandidates(','function companionChoose('),
 part('function renewalCandidateCompatible(','function renewalCandidateCard('),
 part('function giftaleArtFormName(','function giftaleArtFormPicker('),
 part('function companionTuneCommit(','function companionTunePage('),
 "function debugTable(l){let h='';const esc=String,panel=String;",
 game.split('\n').find(line=>line.startsWith('const table=(headers,rows)=>')),
 part('const talent=v=>',"h+=panel('<h3>属性・補助魔法熟練度"),'return h;}'].join('\n'),ctx);
vm.runInContext(`
let p,companionTuneDraft;
const screen='companionTune',render=()=>{},queueGuide=title=>assert.equal(title,'改良を保存しました。');
const otherKeys=['map','talents','arts'].filter(k=>k!==slot).map(k=>'giftale-'+k+'-save-v1');
const bank=new Map(otherKeys.map(k=>[k,'untouched']));
const store={getItem:k=>bank.get(k)??null,setItem:(k,v)=>bank.set(k,v)};
assert.equal(ACCOUNT_SAVE_KEY,'giftale-'+slot+'-save-v1');
function save(){writeAccount(store,newAccount(p,'check'))}
function reload(){
 save();
 p=readAccount(store).characters.check.progress;
 learningInitCharacter(p,123456789);
 for(const key of otherKeys)assert.equal(bank.get(key),'untouched');
}
function recruit(version,index){
 const choices=companionCandidates();
 assert.equal(choices.length,3);
 const ids=choices.map(c=>{
  assert.equal(c.talentRules,version);
  assert(renewalCandidateCompatible(c.seed));
  return learningCreate(c.seed,false,3,c.talentRules).renewalPrimary;
 });
 assert.equal(new Set(ids).size,3);
 reload();
 assert.deepEqual(companionCandidates().map(c=>[c.seed,c.talentRules]),choices.map(c=>[c.seed,c.talentRules]));
 return {...companionCandidates()[index],joined:p.level,journeyRole:roster().length?'veteran':'apprentice'};
}
function snapshot(version){
 return JSON.stringify([p,...roster().map(m=>companionBuild(m.seed,p.level))].map(n=>{
  const state=n.learning;
  assert.equal(state.talentRules,version);
  assert.equal(state.balanceVersion,2);
  if(version>=3){
   const original=learningCreate(state.seed,false,3,3);
   assert.deepEqual(state.formTalents,original.formTalents);
   for(const id of state.active)assert.deepEqual(state.talents[id],original.talents[id]);
  }else assert(!state.formTalents);
  if(version===4){
   assert.deepEqual(state.artTalents,learningCreate(state.seed,false,3,4).artTalents);
   for(const s of state.spells.filter(s=>state.artTalents[s.core])){
    const {order}=state.artTalents[s.core];
    assert.equal(s.artForm,order[0]);
    assert.deepEqual(Object.keys(s.artVariants),order.slice(0,2+Math.floor((n.level-s.level)/3)));
   }
  }else assert(!state.artTalents);
  const table=debugTable(state);
  assert.doesNotMatch(table,/undefined|NaN|>null</);
  assert.equal(table.includes('近距離単点'),version>=3);
  assert.equal(table.includes('適用中'),version===4);
  assert.equal(table.includes('解放済み'),version===4);
  const effective=state.spells.map(s=>learningEffectiveSpell(state,s.id));
  return [state.spells,state.talents,state.formTalents,state.artTalents,n.learningDeck,effective.map(s=>[s.artForm,learningPerformance(state,s,n)])];
 }));
}
function chooseOtherForm(member){
 const state=member?companionBuild(member.seed,p.level).learning:p.learning;
 const s=state.spells.find(s=>s.artVariants&&Object.keys(s.artVariants).length>=2);
 assert(s,'Expected an unlocked art with a second form at Lv.9');
 const key=Object.keys(s.artVariants).find(k=>k!==s.artForm);
 const options=renewalOptions(state,s,key),{patch}=options[1]||options[0];
 if(member){
  companionTuneDraft={i:roster().indexOf(member),id:s.id,patch};
  companionTuneCommit();
  assert.equal(member.magicTuning[s.id].artForm,key);
 }else renewalApplyTuning(state,s,patch);
 return {id:s.id,key,effective:learningTunePreview(s,patch)};
}
function checkChoices(choices){
 [p,...roster().map(m=>companionBuild(m.seed,p.level))].forEach((n,i)=>{
  const {id,key,effective}=choices[i],current=learningEffectiveSpell(n.learning,id);
  assert.equal(current.artForm,key);
  assert.equal(current.shape,effective.shape);
  assert.deepEqual(current.stats,effective.stats);
 });
}
for(const [seed,version] of slot==='arts'?[[34,4],[544,4]]:[[34,3],[544,3],[25,2]]){
 p=fresh(learningRandom(seed^123));
 Object.assign(p,{giftaleIntro:'done',level:3,records:{'grass-cave':{},'pack-forest':{}}});
 if(version===2)p.learning=learningCreate(seed,false,3,2);
 learningInitCharacter(p,seed,version);
 assert.equal(companionBuild(seed,p.level,true).learning.talentRules,version>=3?version:undefined);
 assert.equal(pendingRecruit(),1);
 const apprentice=recruit(version,0);p.companion=apprentice;
 const first=companionBuild(p.companion.seed,p.level);
 const reserved=learningCreate(p.companion.seed,false,3,version).renewalSecondary;
 assert.equal(first.learning.active.length,1);
 assert(!first.learning.renewalSecondary);
 assert(!first.learning.spells.some(s=>s.core===reserved));
 p.level=9;learningAdvance(p.learning,p.level);
 p.records['demon-castle']={};
 assert.equal(pendingRecruit(),3);
 const veteran=recruit(version,1);p.extraCompanions=[veteran];
 assert.equal(giftaleTeamCores().size,6);
 assert(giftaleTeamCores().has(reserved));
 assert(!renewalMagicManagement());p.records['union-sanctuary']={};assert(renewalMagicManagement());
 const choices=version===4?[chooseOtherForm(null),...roster().map(chooseOtherForm)]:null;
 const before=snapshot(version);
 reload();assert.equal(snapshot(version),before);
 if(choices)checkChoices(choices);
 p.level=13;learningAdvance(p.learning,p.level);
 p.records['forgotten-palace']={};
 assert.equal(giftaleAllyAwaken().spell.core,reserved);
 delete p.companion.awakeningPending;
 p.records['star-waste']={};
 assert.equal(giftaleAllyVariation().spell.core,reserved);
 p.level=20;learningAdvance(p.learning,p.level);
 p.companion.manualDeck=first.learningDeck.slice(0,2);
 const after=snapshot(version);
 reload();assert.equal(snapshot(version),after);
 if(choices)checkChoices(choices);
 assert.equal(new Set([p.learning,...roster().map(m=>companionBuild(m.seed,p.level).learning)].flatMap(s=>s.active)).size,6);
 assert.deepEqual(companionBuild(p.companion.seed,p.level).learningDeck,p.companion.manualDeck);
}
delete p.companion.talentRules;
assert(!companionBuild(p.companion.seed,p.level).learning.talentRules);
`,ctx);
}
console.log('PASS: isolated talent and art saves, v4 and older recruits, reserved affinities, palace and star grants, selected forms and spell replay');

