'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.argv[2];assert(root);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const story=read('core/story-wardrobe-20261227-v1.js'),collection=read('core/wardrobe-collection-20261227-v1.js');
assert.equal(story,read('core/story-wardrobe.js'));
assert.equal(collection,read('core/wardrobe-collection.js'));
const clone=x=>JSON.parse(JSON.stringify(x));
let applied=null,saves=0;
const ctx=vm.createContext({
 endgameLootSets:[],endgamePart:()=>null,cosmeticParts:()=>[],pioneerPart:()=>false,
 pioneerOwned:()=>false,starPart:()=>false,starVerified:()=>true,pioneerVerified:()=>true,
 p:{storyWardrobeVersion:4,storyWardrobeLoot:[],records:{}},roster:()=>[],
 playerAvatar:()=>ctx.p.avatarAppearance,avatarData:()=>({}),save:()=>saves++,
 learningRandom:()=>()=>0.5,screen:'appearance',partyWardrobeApply:a=>applied=clone(a),
 partyWardrobeEntry:()=>({next:ctx.p.avatarAppearance}),partyWardrobeUsers:()=>[],
 D:Array.from({length:15},(_,i)=>['stage '+i]),dungeonIds:Array.from({length:15},(_,i)=>'id'+i),
 esc:String,render:()=>{},avatarSVG:()=>'<svg/>',btn:(label,action,disabled)=>label+':'+disabled,panel:String,
 cosmeticSets:[],storeCount:()=>0,
});
vm.runInContext(read('core/wardrobe-slots.js')+'\n'+story+'\n'+collection,ctx);
const run=code=>vm.runInContext(code,ctx),data=code=>clone(run(code));
const catalog=data('storyWardrobeCatalog.filter(a=>a.stage>=0)');
assert.equal(catalog.length,25,'preserve all 25 formal-release historical item IDs');
assert.equal(data('storyWardrobeCatalog.filter(a=>a.kind==="held").length'),6);
assert.equal(run('storyWardrobeDropRate'),.15);assert.equal(run('storyWardrobePity'),10);
for(let c=0;c<5;c++){
 const pool=data('storyWardrobeDropPool('+c+')');
 assert.deepEqual(pool.map(x=>x.kind).sort(),['footwear','outfit']);
 for(const r of [0,.499,.5,.999999]){
  ctx.p={storyWardrobeVersion:4,storyWardrobeLoot:['story-0-held','story-0-held'],records:{}};
  ctx.r=r;
  // guaranteed first clear and ordinary successful drop use the same active pool
  for(const [id,first] of [[c*3+2,true],[c*3,false],[c*3+1,false],[c*3+2,false]]){
   ctx.id=id;ctx.first=first;
   const got=data('storyWardrobeGrant(p,id,first,()=>first?r:(p.storyWardrobePity?.[Math.floor(id/3)]===undefined?0:r))');
   if(first||r<.15||got.length)assert(got.length===1&&pool.some(a=>a.id===got[0].id));
  }
  assert.equal(ctx.p.storyWardrobeLoot.filter(id=>id==='story-0-held').length,2);
  // Force the success draw then sample every part boundary separately.
  ctx.p.storyWardrobePity={ [c]:9 };
  ctx.id=c*3;
  const pity=data('storyWardrobeGrant(p,id,false,()=>r)');
  assert.equal(pity.length,1);assert.equal(pity[0].id,pool[Math.floor(r*pool.length)].id);
  assert.equal(ctx.p.storyWardrobePity[c],0);
 }
}
ctx.p={storyWardrobeVersion:4,storyWardrobeLoot:[],records:{}};
assert.deepEqual(data('storyWardrobeGrant(p,15,true,()=>0)'),[]);
assert.deepEqual(data('storyWardrobeGrant(p,-1,true,()=>0)'),[]);
assert.deepEqual(data('storyWardrobeGrant(p,0,false,()=>.999)'),[]);
assert.equal(ctx.p.storyWardrobePity[0],1);
for(let i=0;i<8;i++)assert.deepEqual(data('storyWardrobeGrant(p,1,false,()=>.999)'),[]);
assert.equal(data('storyWardrobeGrant(p,0,false,()=>.999)').length,1);
assert.equal(ctx.p.storyWardrobePity[0],0);
assert.deepEqual(data('storyWardrobeGrant(p,0,false,()=>.15)'),[]);
assert.equal(data('storyWardrobeGrant(p,0,false,()=>.14999)').length,1);
// Existing saves: all legacy parts and duplicate copies survive; migration is
// not re-run on current saves, and ownership normalization keeps equipped parts.
const ids=catalog.flatMap(a=>[a.id,a.id]);
const appearance={hat:1,outfit:30,footwear:'#b58b53',cape:2,earring:0,accessory:0,held:1,aura:42,hair:2};
ctx.p={storyWardrobeVersion:4,storyWardrobeLoot:ids,records:{id0:{}},avatarAppearance:appearance,other:{sentinel:true},storyWardrobePity:{0:7}};
const before=clone(ctx.p);
run('storyWardrobeMigrate()');
assert.deepEqual(ctx.p,before);assert.equal(saves,0);
assert.deepEqual(data('storyWardrobeNormalize(p.avatarAppearance)'),{...appearance});
assert.equal(run('storyWardrobeCount(storyWardrobeItem("held",1))'),2);
assert.equal(run('storyWardrobeOwned(storyWardrobeItem("hat",1))'),true);
assert.equal(run('storyWardrobeMergeLoot(p.storyWardrobeLoot).length'),ids.length);
assert.equal(data('storyWardrobeCollectionParts(0)').length,5);
assert.equal(data('storyWardrobeCollectionParts(0)').filter(x=>x.kind==='held').length,1);
assert(!run('storyWardrobePreview(0)').includes('見習い魔道士の杖'));
assert(run('storyWardrobePreview(0)').includes('2/2'));
assert.equal(run('storyWardrobeLocked("held")'),'');
// New collector: two current rewards complete a series, old unowned rewards
// are not shown or required; owned legacy reward is still labeled in collection.
ctx.p={storyWardrobeVersion:4,storyWardrobeLoot:['story-0-outfit','story-0-footwear','story-0-held'],records:{id0:{}},avatarAppearance:{...appearance,hat:777,cape:888,held:0}};
const entries=data('wardrobeCollectionSeries("adventure")');
assert.equal(entries.length,1);assert.equal(entries[0].parts.length,3);
assert(entries[0].parts.every(x=>x.count===1));
assert(entries[0].parts.find(x=>x.kind==='held').legacyStoryReward);
assert(run('wardrobeCollectionCard(wardrobeCollectionSeries("adventure")[0],p.avatarAppearance,true)').includes('旧報酬'));
assert(!run('wardrobeCollectionCard(wardrobeCollectionSeries("adventure")[0],p.avatarAppearance,true)').includes('見習い魔道士の帽子'));
run('storyWardrobeEquipSet(0)');
assert.equal(applied.hat,777);assert.equal(applied.cape,888);assert.equal(applied.held,1);assert.equal(applied.aura,42);
assert.equal(applied.footwear,'#b58b53');assert.equal(applied.outfit,30);
const headers=['index.html','notice-check-20261225-v3.html'].map(read);
for(const html of headers){
 assert(html.includes('core/story-wardrobe-20261227-v1.js?v='));
 assert(html.includes('core/wardrobe-collection-20261227-v1.js?v='));
 assert(html.includes('name="giftale-release-version" content="'+JSON.parse(read('release-version.json')).version+'"'));
}
console.log('Story drop restriction: all five chapters, first clears, 15%/pity, legacy IDs and stock, existing appearance, collection completion and cache-busted release metadata OK.');
