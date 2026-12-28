'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const root=process.argv[2];assert(root,'Pass release output directory');
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
const efile='core/endgame-wardrobe-drop-20261228-v1.js',sfile='core/story-wardrobe-drop-20261228-v1.js',cfile='core/wardrobe-collection-drop-20261228-v1.js',gfile='game-wardrobe-drop-20261228-v1.js';
for(const f of [efile,sfile,cfile,gfile])execFileSync(process.execPath,['--check',path.join(root,f)]);
const ctx=vm.createContext({
 D:Array.from({length:15},(_,i)=>['story '+i]),dungeonIds:Array.from({length:15},(_,i)=>'story-'+i),rewards:Array(16).fill(0),
 p:{},roster:()=>ctx.members||[],playerAvatar:()=>ctx.p.avatarAppearance||{},esc:String,btn:String,avatarSVG:()=>'<svg/>',
 panel:String,screen:'appearance',cosmeticSets:[],pioneerPart:()=>false,cosmeticParts:()=>[],storeCount:id=>ctx.paid?.[id]||0,
 storeGearCount:()=>null,storeSummary:{counts:{}},giftaleCloudUser:'u',storeOwner:'u',accountSave:{activeCharacterId:'c'},
 save:()=>{ctx.saves=(ctx.saves||0)+1},render:()=>{},wardrobeGearKinds:['outfit'],storyRevivalPendingLook:()=>false,
 giftaleAuraIds:()=>[0],giftalePlayerName:String,learningAutoDeck:()=>[],name:'hero'
});
const b=read('core/battle-tower-drop-20261227-v1.js'),finish=b.slice(b.indexOf('function finishBattle('),b.indexOf('function beginEnemyPhase('));
vm.runInContext(read(efile)+'\n'+finish+'\n'+read('core/wardrobe-slots.js')+'\n'+read(sfile)+'\n'+read(cfile)+
 '\nthis.api={endgameStages,endgameLootSets,endgameAuraData,endgameDropRate,endgameRaidDropPity,endgameReward,endgameLootOwned,endgameLootQuantity,endgameTowerAppearance,endgamePart,finishBattle,storyWardrobeDropPool,storyWardrobeGrant,storyWardrobeCount,storyWardrobeDropRate,storyWardrobePity,wardrobeCollectionSeries,endgameRaidCollection};',ctx);
const a=ctx.api,stages=[...a.endgameStages.values()],raids=stages.filter(x=>x.type==='raid'),owner=()=>({records:{},endgameLoot:[],storyWardrobeLoot:[],unrelated:{keep:true}});
const run=(o,m,win=true,random=()=>.149)=>{assert(a.finishBattle(o,{id:m.id,startLevel:20,turn:3,raidLayoutVersion:2},win));return win?a.endgameReward(o,m.id,random):[]};
const sequence=(...r)=>()=>{assert(r.length,'unexpected RNG');return r.shift()};
assert.equal(raids.length,5);assert.equal(a.endgameDropRate,.15);assert.equal(a.endgameRaidDropPity,5);
for(const raid of raids){
 const parts=a.endgameLootSets.find(s=>s.key===raid.key).parts;assert.equal(parts.length,6);
 const o=owner(),record=()=>o.records[raid.key];
 assert.match(run(o,raid,true,sequence(.999))[0],/を獲得/);assert.equal(o.endgameLoot[0],parts[5].id);assert.equal(record().raidDropMissesV1,0);
 for(let i=1;i<=4;i++){assert.match(run(o,raid,true,sequence(.15))[0],/ドロップなし/);assert.equal(record().raidDropMissesV1,i)}
 const pre=JSON.stringify(o);run(o,raid,false,()=>{throw Error('failed raid must not roll')});assert.equal(JSON.stringify(o),pre);
 assert.match(run(o,raid,true,sequence(.999))[0],/を獲得/);assert.equal(o.endgameLoot.length,2);assert.equal(record().raidDropMissesV1,0);
 assert.match(run(o,raid,true,sequence(.149999,0))[0],/を獲得/);assert.equal(o.endgameLoot.length,3);
 // A natural drop resets the streak, and missing counters on old saves start from zero.
 run(o,raid,true,sequence(.9));run(o,raid,true,sequence(.1,0));assert.equal(record().raidDropMissesV1,0);
 // Even the most skewed RNG cannot block a three-copy completion once 18 drops occur.
 const exact=owner();run(exact,raid,true,sequence(0));
 for(let i=1;i<18;i++)run(exact,raid,true,sequence(0,0));
 assert(parts.every(part=>a.endgameLootQuantity(exact,part)===3));
 run(exact,raid,true,sequence(0,0));assert.equal(a.endgameLootQuantity(exact,parts[0]),4);
 const prior=owner();prior.records[raid.key]={count:60,level:20,turn:3};prior.endgameLoot=[parts[0].id];
 run(prior,raid,true,sequence(.15));assert.equal(prior.records[raid.key].raidDropMissesV1,1);assert.deepEqual(prior.endgameLoot,[parts[0].id]);
 // Existing canonical and legacy pieces continue to count; do not rewrite or remove them.
 const legacy=parts.find(x=>x.legacyId);assert(legacy);
 prior.endgameLoot=[legacy.legacyId,legacy.id,legacy.id];assert.equal(a.endgameLootQuantity(prior,legacy),3);assert(a.endgameLootOwned(prior,legacy));
 const oldLoot=prior.endgameLoot.slice();run(prior,raid,true,sequence(.1,0));assert.deepEqual(prior.endgameLoot.slice(0,oldLoot.length),oldLoot);assert.notEqual(prior.endgameLoot.at(-1),legacy.id);
 // Exactly one part remains below three: even RNG 0 and RNG .999 select that part.
 const last=parts[5],full=owner();full.records[raid.key]={count:20,level:20,turn:3};
 full.endgameLoot=parts.flatMap(part=>Array(part===last?2:4).fill(part.id));
 const prev=full.endgameLoot.slice();run(full,raid,true,sequence(.1,0));assert.equal(full.endgameLoot.at(-1),last.id);assert.deepEqual(full.endgameLoot.slice(0,prev.length),prev);
 assert(parts.every(part=>a.endgameLootQuantity(full,part)>=3));
 run(full,raid,true,sequence(.1,0));assert.equal(full.endgameLoot.at(-1),parts[0].id);
 run(full,raid,true,sequence(.1,.999));assert.equal(full.endgameLoot.at(-1),parts[5].id);
 // Save JSON round-trip keeps duplicates and streak.
 run(full,raid,true,sequence(.9));const restored=plain(full);assert.deepEqual(restored.endgameLoot,plain(full.endgameLoot));assert.equal(restored.records[raid.key].raidDropMissesV1,1);assert.deepEqual(restored.unrelated,{keep:true});
 ctx.p=restored;const set=a.wardrobeCollectionSeries('adventure').find(s=>s.key===raid.key);assert.deepEqual(plain(set.parts.map(x=>x.count)),plain(parts.map(part=>a.endgameLootQuantity(restored,part))));
 assert(a.endgameRaidCollection(raid).includes('所持 '+a.endgameLootQuantity(restored,last)+'個'));
}
// Streak cannot leak between raid keys.
const independent=owner();for(const r of raids)run(independent,r,true,sequence(0));
for(let i=0;i<4;i++)run(independent,raids[0],true,sequence(.9));
run(independent,raids[1],true,sequence(.9));assert.equal(independent.records[raids[0].key].raidDropMissesV1,4);assert.equal(independent.records[raids[1].key].raidDropMissesV1,1);
run(independent,raids[0],true,sequence(0));assert.equal(independent.records[raids[0].key].raidDropMissesV1,0);assert.equal(independent.records[raids[1].key].raidDropMissesV1,1);
// Towers still have only one permanent entitlement per piece and unchanged first aura rewards.
for(const mode of ['solo','party']){
 const set=a.endgameLootSets.find(s=>s.key==='tower-'+mode);
 for(const part of set.parts){
  const stage=stages.find(m=>m.key===part.set+'-'+String(part.floor).padStart(3,'0'));
  const o=owner();o.records[stage.key]={count:1,level:20,turn:4};
  assert.equal(a.endgameLootQuantity(o,part),1);run(o,stage,true,()=>{throw Error('legacy tower reward must not roll')});assert.equal(o.endgameLoot.length,0);
  const fresh=owner();run(fresh,stage,true,sequence(.15));assert.equal(a.endgameLootQuantity(fresh,part),0);run(fresh,stage,true,sequence(.149));assert.equal(a.endgameLootQuantity(fresh,part),1);run(fresh,stage,true,()=>{throw Error('owned tower reward must not roll')});assert.equal(fresh.endgameLoot.length,1);assert.equal(fresh.records[stage.key].raidDropMissesV1,undefined);
 }
 for(const aura of a.endgameAuraData.filter(x=>x.mode===mode)){const stage=stages.find(m=>m.key==='tower-'+mode+'-'+String(aura.floor).padStart(3,'0'));assert.match(run(owner(),stage,true,()=>{throw Error('guaranteed aura must not roll')})[0],/オーラ/)}
}
assert.equal(a.storyWardrobeDropRate,.15);assert.equal(a.storyWardrobePity,5);
for(let ch=0;ch<5;ch++){
 const parts=a.storyWardrobeDropPool(ch);assert.equal(parts.length,2);assert.deepEqual(plain(parts.map(p=>p.kind).sort()),['footwear','outfit']);
 const o=owner(),grant=(id,first,r)=>a.storyWardrobeGrant(o,id,first,r);
 for(let i=1;i<=4;i++){assert.equal(grant(ch*3,false,sequence(.15)).length,0);assert.equal(o.storyWardrobePity[ch],i)}
 assert.equal(grant(ch*3+1,false,sequence(0))[0].id,parts[0].id);assert.equal(o.storyWardrobePity[ch],0);
 grant(ch*3,false,sequence(.9));grant(ch*3,false,sequence(.149,0));assert.equal(o.storyWardrobePity[ch],0);
 o.storyWardrobePity[ch]=9;assert.equal(grant(ch*3,false,sequence(.999)).length,1);assert.equal(o.storyWardrobePity[ch],0);
 o.storyWardrobeLoot=Array(3).fill(parts[0].id);o.storyWardrobePity[ch]=4;
 assert.equal(grant(ch*3+2,true,sequence(0))[0].id,parts[1].id);assert.equal(o.storyWardrobePity[ch],0);
 o.storyWardrobeLoot=Array(5).fill(parts[0].id).concat(Array(2).fill(parts[1].id),'story-'+ch+'-held');
 assert.equal(grant(ch*3,false,sequence(.1,0))[0].id,parts[1].id);assert.equal(o.storyWardrobeLoot.filter(id=>id===parts[0].id).length,5);
 assert.equal(grant(ch*3,false,sequence(.1,0))[0].id,parts[0].id);
 assert.equal(grant(ch*3,false,sequence(.1,.999))[0].id,parts[1].id);assert(o.storyWardrobeLoot.includes('story-'+ch+'-held'));
 assert.deepEqual(plain(o.unrelated),{keep:true});
 // Actual possession includes purchased and gifted copies; never modify the commerce summary.
 ctx.p=owner();ctx.p.storyWardrobeLoot=Array(2).fill(parts[0].id);ctx.paid={['revival-'+ch+'-'+parts[0].kind]:1};
 const before=plain(ctx.paid);
 assert.equal(a.storyWardrobeGrant(ctx.p,ch*3,false,sequence(.1,0))[0].id,parts[1].id);assert.deepEqual(ctx.paid,before);ctx.paid={};
}
const untouched=owner(),before=JSON.stringify(untouched);assert.deepEqual(plain(a.storyWardrobeGrant(untouched,15,false)),[]);assert.equal(JSON.stringify(untouched),before);
const chapter=owner();a.storyWardrobeGrant(chapter,0,false,sequence(.9));a.storyWardrobeGrant(chapter,3,false,sequence(.9));assert.equal(chapter.storyWardrobePity[0],1);assert.equal(chapter.storyWardrobePity[1],1);
const game=read(gfile),old=read('game-home-20261228-v1.js'),line=(s,prefix)=>s.split('\n').find(x=>x.startsWith(prefix));
for(const prefix of ['const save=','function partyWardrobeSave()','async function partyWardrobeApply('])assert.equal(line(game,prefix),line(old,prefix),'protected body '+prefix);
for(const prefix of ['function partyWardrobeLimit(','function wardrobeExclusive(','function wardrobeOtherOwner(','async function wardrobeTransfer('])vm.runInContext(line(game,prefix),ctx);
const ward=raids[0],part=a.endgameLootSets.find(s=>s.key===ward.key).parts.find(x=>x.kind==='outfit');
ctx.p=owner();ctx.p.endgameLoot=Array(3).fill(part.id);ctx.p.avatarAppearance={outfit:part.v,aura:0};ctx.members=[{name:'a',appearance:{outfit:part.v,aura:0}},{name:'b',appearance:{outfit:part.v,aura:0}},{name:'c',appearance:{outfit:0,aura:0}}];
ctx.partyWardrobeUsers=ctx.storyWardrobeUsers;ctx.giftaleDialog={ask:async()=>{ctx.asked=(ctx.asked||0)+1;return true},notice:()=>{throw Error('unexpected notice')}};
ctx.storyWardrobeItem=vm.runInContext('storyWardrobeItem',ctx);ctx.giftaleWardrobeOwner=()=>ctx.members[2];
assert.equal(ctx.partyWardrobeLimit('outfit',part.v,{entries:[]}),3);
assert.equal(ctx.wardrobeOtherOwner('outfit',part.v,ctx.p),null);
assert.equal(ctx.wardrobeOtherOwner('outfit',part.v,ctx.members[2]),ctx.p);
(async()=>{
 assert(await ctx.wardrobeTransfer({outfit:part.v},ctx.members[0]));assert.equal(ctx.asked,undefined);assert.equal(ctx.p.avatarAppearance.outfit,part.v);assert.equal(ctx.members[1].appearance.outfit,part.v);
 assert(await ctx.wardrobeTransfer({outfit:part.v},ctx.members[2]));assert.equal(ctx.asked,1);
 assert.equal([ctx.p.avatarAppearance,...ctx.members.map(x=>x.appearance)].filter(x=>x.outfit===part.v).length,2);
 ctx.p.endgameLoot.push(part.id);assert.equal(ctx.partyWardrobeLimit('outfit',part.v,{entries:[]}),4);
 // Run the unchanged party apply/save functions using the real quantity-aware limit.
 for(const prefix of ['async function partyWardrobeApply(','function partyWardrobeSave()'])vm.runInContext(line(game,prefix),ctx);
 ctx.p.endgameLoot.pop();
 ctx.p.avatarAppearance={outfit:part.v,aura:0};ctx.members[0].appearance={outfit:part.v,aura:0};ctx.members[1].appearance={outfit:0,aura:0};ctx.members[2].appearance={outfit:0,aura:0};
 ctx.partyWardrobeMembers=()=>[ctx.p,...ctx.members];ctx.partyWardrobeAppearance=c=>c===ctx.p?ctx.p.avatarAppearance:c.appearance;
 ctx.partyWardrobeDraft={selected:2,entries:ctx.partyWardrobeMembers().map(c=>({original:{...ctx.partyWardrobeAppearance(c)},next:{...ctx.partyWardrobeAppearance(c)}}))};
 ctx.partyWardrobeEnsure=()=>ctx.partyWardrobeDraft;ctx.partyWardrobeMatches=d=>d===ctx.partyWardrobeDraft;
 ctx.asked=0;ctx.screen='appearance';ctx.saves=0;
 await ctx.partyWardrobeApply({outfit:part.v,aura:0});
 assert.equal(ctx.asked,0);assert.equal(ctx.partyWardrobeDraft.entries.filter(x=>x.next.outfit===part.v).length,3);
 ctx.partyWardrobeSave();assert.equal(ctx.saves,1);assert.equal(ctx.partyWardrobeMembers().filter(c=>ctx.partyWardrobeAppearance(c).outfit===part.v).length,3);
 // Verify the real account serializer accepts and preserves old/new progress without deduplication.
 const storage=vm.createContext({});
 vm.runInContext(read('storage/account.js')+'\nthis.api={newAccount,readAccount,writeAccount,ACCOUNT_SAVE_KEY};',storage);
 const progress={level:20,xp:0,hp:100,mp:100,power:100,g:[1,1,1],t:{},active:[],spells:[],history:[],uses:{},records:{[ward.key]:{count:3,raidDropMissesV1:2}},seen:{},endgameLoot:[part.id,part.id,part.id],storyWardrobeLoot:['story-0-outfit','story-0-outfit'],storyWardrobePity:{0:3},unrelated:{preserve:true}};
 const account=storage.api.newAccount(progress,'char-test'),map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 storage.api.writeAccount(store,account);const restored=storage.api.readAccount(store,()=>{throw Error('existing save unexpectedly recreated')}).characters['char-test'].progress;
 for(const k of ['endgameLoot','storyWardrobeLoot','storyWardrobePity','records','unrelated'])assert.deepEqual(plain(restored[k]),plain(progress[k]));

 const release=JSON.parse(read('release-version.json')).version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  const html=read(file);assert(html.includes('content="'+release+'"'));
  for(const f of [efile,sfile,cfile,gfile]){const v=createHash('sha256').update(read(f)).digest('hex').slice(0,12);assert(html.includes('src="'+f+'?v='+v+'"')); }
  for(const f of ['core/endgame-tower-drop-20261227-v1.js','core/story-wardrobe-revival-20261227-v1.js','core/wardrobe-collection-revival-20261227-v1.js','game-home-20261228-v1.js'])assert(!html.includes('src="'+f+'?'));
  assert(html.includes('core/store-revival-20261227-v1-home-20261228-v1.js?v='));
  assert(html.includes('core/notice-popup-tracking-20261228-v1.js?v='));
 }
 console.log('PASS: all 5 raids, six parts, five story chapters, 15% boundary, fifth clear pity, resets, independent counters, paid/legacy preservation, 3+ fallback, tower invariance, multiple equip, existing save path and checkout references, active script hashes');
})().catch(e=>{console.error(e);process.exitCode=1});
