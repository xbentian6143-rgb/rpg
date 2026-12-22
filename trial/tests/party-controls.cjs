// Equip and tune are distinct permissions. Exercise the shared game controls
// and the optional inline exchange following the moon-corridor answer.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const game=load('game'),ctx=vm.createContext({assert,document:{body:{append(){}}}});
for(const name of ['core/spell-icons','data/learning-catalog','core/learning','core/learning-tuning',
 'core/learning-performance','core/renewal','core/growth','core/party-journey','core/save-analysis',
 'core/road-story','ui/awake-stage','ui/awake-journey','ui/talent-discovery','ui/spell-notes','ui/road-book'])
 vm.runInContext(load(name),ctx,{filename:name+'.js'});
const lines=game.split('\n').filter(line=>/^(const (learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|esc)=|function (learnDef|learnName|learnBaseName|roster|companionBuild|renewalMagicManagement|learningAutoDeck|managementPicker|managementSelect)\()/.test(line));
vm.runInContext([...lines,game.slice(game.indexOf('function companionDeckToggle('),game.indexOf('function companionTuneAdjust('))].join('\n'),ctx);
vm.runInContext(`
const noop=()=>{},render=noop,giftaleAudio={scene:noop},showNextGuide=noop,avatarSVG=()=>'',playerAvatar=()=>({}),giftalePlayerName=()=>'あなた';
let learnBookCore='water',learnBookMode='unread',learnBookQuery='検索';
let joinedCompanionIndex=0,guideOpen=false,screen='book',saved,giftaleReading=false;
const member=(seed,name,journeyRole)=>({seed,memberId:name,name,journeyRole,renewalCandidateVersion:3,talentRules:4,fixedArtForms:true});
let p={companion:member(123,'ルク','apprentice'),records:{'pack-forest':{}},level:5};
function save(){saved=JSON.stringify(p)}
const current=(i=0)=>companionBuild(roster()[i].seed,p.level);
function verifyDeck(){
 const c=p.companion,n=current();
 assert.deepEqual(n.learningDeck,analysisCompanion(c,p).learningDeck);
 assert.deepEqual(n.learningDeck,c.magicAuto||!c.manualDeck?giftaleCompanionAuto(c,n):c.manualDeck);
 assert(n.learningDeck.length>0&&n.learningDeck.length<=6);
 assert.equal(new Set(n.learningDeck).size,n.learningDeck.length);
}
assert.equal(managementPicker('magic',p),'');
companionManageMagic(0);companionDeckAuto(0,false);companionDeckToggle(0,'learn-1-0');
assert.equal(screen,'book');assert.equal(saved,undefined);assert.equal(p.companion.manualDeck,undefined);
p.records['deep-sea-temple']={};p.level=8;
assert.match(managementPicker('magic',p),/ルク/);
managementSelect('magic',1);
assert.deepEqual([learnBookCore,learnBookMode,learnBookQuery],['all','all','']);
assert.equal(screen,'companionMagic');
const initial=current().learningDeck;
assert.equal(initial.length,6);
const lockedNote=/物語が進むと、仲間の魔法も改良できます。/;
const modes=companionDeckModes(p.companion,current());
assert.match(modes,/おまかせ.*手動/);
assert.match(modes,lockedNote);
assert.doesNotMatch(modes,/リーダー/);
companionTuneOpen(0,initial[0]);
assert.equal(screen,'companionMagic');assert(!companionTuneDraft);
companionDeckAuto(0,false);assert.deepEqual(p.companion.manualDeck,initial);
companionDeckToggle(0,initial[1]);assert.equal(current().learningDeck.length,5);
const prior=current().learningDeck;
p=JSON.parse(saved);p.level=17;p.records['demon-castle']={};
p.extraCompanions=[member(775,'ノア','veteran')];
assert.deepEqual(current().learningDeck,prior);verifyDeck();
assert.doesNotMatch(managementPicker('magic',p),/ノア/);
managementSelect('magic',2);assert.equal(joinedCompanionIndex,0);
companionDeckAuto(0);assert.equal(current().learningDeck.length,6);verifyDeck();
p=JSON.parse(saved);p.level=18;p.records['twin-fort']={};
assert.match(managementPicker('magic',p),/ノア/);
managementSelect('magic',2);assert.equal(joinedCompanionIndex,1);
assert.match(companionDeckModes(p.extraCompanions[0],current(1)),lockedNote);
companionTuneOpen(1,current(1).learningDeck[0]);assert(!companionTuneDraft);
companionDeckAuto(0,false);assert.deepEqual(current().learningDeck,prior);
companionDeckAuto(0);
p.records['union-sanctuary']={};p.returnMap={pending:'leader'};
assert(!renewalMagicManagement());assert(giftaleCanEquip(p.extraCompanions[0]));
delete p.returnMap.pending;
assert(renewalMagicManagement());assert.equal(p.companion.magicAuto,true);
assert.equal(p.extraCompanions[0].manualDeck,undefined);verifyDeck();
companionTuneOpen(1,current(1).learningDeck[0]);assert(companionTuneDraft);assert.equal(screen,'companionTune');
assert.doesNotMatch(companionDeckModes(p.companion,current()),lockedNote);
assert.doesNotMatch(companionDeckModes(p.extraCompanions[0],current(1)),lockedNote);
p.level=26;p.records['moon-corridor']={};
const full=current().learningDeck;
companionDeckToggle(0,full[0]);companionDeckToggle(0,full[0]);
assert.equal(p.companion.magicAuto,false);
const before=current().learningDeck;
assert.equal(before.length,6);
const gift=giftaleAllyAwaken().spell;
assert.deepEqual(p.companion.unreadSpells,[gift.id]);
delete p.companion.awakeningPending;
p.returnMap={pending:'answer',guess:['fire','time']};
assert.deepEqual(current().learningDeck,before);assert(!before.includes(gift.id));
function answer(){
 const dialog={open:false,setAttribute:noop,focus:noop,remove:noop,addEventListener:noop,
  close(){this.open=false},showModal(){this.open=true},
  set innerHTML(value){
   this.html=value;
   this.buttons=Array.from(value.matchAll(/data-action="([0-9]+)"/g),m=>({dataset:{action:m[1]}}));
  },
  querySelectorAll(sel){return sel==='[data-action]'?this.buttons:[]},
  click(i){this.buttons[i].onclick()}};
 giftaleRoadBook.dialog(dialog,{roadPage:'answer'});return dialog;
}
giftaleReading=true;assert.doesNotMatch(answer().html,/入れ替える/);giftaleReading=false;
const d=answer();
assert.match(d.html,/今すぐ魔法を入れ替える/);d.click(1);
assert.equal(d.buttons.length,7);d.click(6);
assert.deepEqual(p.companion.manualDeck,before);d.click(1);d.click(2);
assert.deepEqual(p.companion.manualDeck,before.map((id,j)=>j===2?gift.id:id));
assert.match(d.html,/装備しました/);
p=JSON.parse(saved);verifyDeck();assert.equal(p.returnMap.pending,'answer');
assert.doesNotMatch(answer().html,/今すぐ/);answer().click(0);assert(!p.returnMap.pending);
p.records['star-waste']={};
const variation=giftaleAllyVariation();
assert.deepEqual(p.companion.unreadSpells,[gift.id,variation.spell.id]);
assert.equal(p.companion.manualDeck[2],gift.id);
const candidate=(id,score,role='multi')=>({s:{id},score,role});
const pick=(score,role)=>giftaleAutoPick([candidate('other',100),candidate('favorite',score,role)],x=>x.score,new Set(['favorite'])).s.id;
assert.equal(pick(96),'favorite');assert.equal(pick(94),'other');assert.equal(pick(99,'close'),'other');
`,ctx);
console.log('PASS: 2-1/3-1 deck permissions, continuous auto, manual restore, 3-3 tuning, 4-2 swap and analysis consistency.');
