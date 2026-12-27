'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path'),out=process.argv[2],read=f=>fs.readFileSync(path.join(out,f),'utf8');
const ctx=vm.createContext({endgameLootSets:[],p:{storyWardrobeVersion:4,storyWardrobeLoot:[],records:{}},roster:()=>[],playerAvatar:()=>ctx.p.avatarAppearance,avatarData:()=>({}),esc:s=>String(s).replace(/"/g,'&quot;'),btn:(n,a)=>'<button onclick="'+a+'">'+n+'</button>',panel:String,avatarSVG:()=>'<svg/>',D:Array.from({length:15},(_,i)=>['stage '+i]),dungeonIds:Array.from({length:15},(_,i)=>'id'+i),screen:'appearance',save:()=>{throw Error('unexpected save')},partyWardrobeEntry:()=>({next:ctx.p.avatarAppearance}),partyWardrobeApply:a=>ctx.applied=a,cosmeticSets:[],endgamePart:()=>null,pioneerPart:()=>false,cosmeticParts:()=>[],storeCount:id=>ctx.paid?.[id]||0,wardrobeAdventureSeries:async key=>ctx.jump=key});
vm.runInContext(read('core/wardrobe-slots.js')+'\n'+read('core/story-wardrobe-revival-20261227-v1.js')+'\n'+read('core/wardrobe-collection-revival-20261227-v1.js'),ctx);
vm.runInContext('Date.now=()=>Date.parse("2026-12-27T12:00:00+09:00")',ctx);
const run=s=>vm.runInContext(s,ctx),data=s=>JSON.parse(JSON.stringify(run(s)));
const catalog=data('storyWardrobeCatalog.filter(a=>a.stage>=0)');
assert.equal(catalog.length,25);
assert.equal(run('storyWardrobeDropRate'),.15);assert.equal(run('storyWardrobePity'),10);
for(let i=0;i<5;i++){
 const pool=data('storyWardrobeDropPool('+i+')');assert.equal(pool.length,2);assert.deepEqual(pool.map(x=>x.kind).sort(),['footwear','outfit']);
 for(const r of [0,.499,.5,.999999]){ctx.p.storyWardrobePity={[i]:9};ctx.i=i;ctx.r=r;const got=data('storyWardrobeGrant(p,i*3,false,()=>r)');assert(pool.some(x=>x.id===got[0].id));assert.equal(data('storyWardrobeGrant(p,i*3+2,true,()=>r)')[0].id,pool[Math.floor(r*2)].id)}
}
ctx.p={storyWardrobeVersion:4,storyWardrobeLoot:['story-0-held','story-0-held','story-0-outfit','story-0-footwear'],records:{id0:{}},avatarAppearance:{outfit:30,footwear:'#b58b53',held:1,hat:777,cape:888,earring:0,accessory:0,aura:42}};
const before=JSON.stringify(ctx.p);run('storyWardrobeMigrate()');assert.equal(JSON.stringify(ctx.p),before);
assert.equal(run('storyWardrobeCount(storyWardrobeItem("held",1))'),2);
ctx.paid={'revival-0-held':3,'revival-0-hat':1};assert.equal(run('storyWardrobeCount(storyWardrobeItem("held",1))'),5);assert.equal(run('storyWardrobeCount(storyWardrobeItem("hat",1))'),1);
const items=data('storyRevivalPartRows()');assert.equal(items.length,25);assert.equal(items.find(x=>x.id==='revival-0-held').count,5);
assert(run('storyRevivalSource(storyRevivalPartRows().find(x=>x.id==="revival-0-held"))').includes('旧報酬'));
assert(!run('storyRevivalSource(storyRevivalPartRows().find(x=>x.id==="revival-0-hat"))').includes('旧報酬'));
assert(run('storyRevivalSource(storyRevivalPartRows().find(x=>x.id==="revival-0-outfit"))').includes('ドロップ入手可'));
assert(run('storyWardrobePreview(0)').includes('2/2'));assert(!run('storyWardrobePreview(0)').includes('の杖'));
const adventure=data('wardrobeCollectionSeries("adventure")')[0];assert.equal(adventure.parts.length,3);
const shopping=data('storyRevivalShopRows(new Map([["revival-0-held",100]]),true)');assert.equal(shopping.length,30);assert.equal(shopping.filter(x=>x.checkout_available).length,1);assert(!shopping[0].checkout_available);assert.equal(shopping[0].parts.length,5);
assert(run('wardrobeCollectionCard(wardrobeCollectionSeries("adventure")[0],p.avatarAppearance,true)').includes('旧報酬'));
assert(run('wardrobeCollectionCard(wardrobeCollectionSeries("adventure")[0],p.avatarAppearance,true)').includes('2/2'));
run('storyWardrobeEquipSet(0)');assert.equal(ctx.applied.hat,777);assert.equal(ctx.applied.cape,888);assert.equal(ctx.applied.aura,42);
assert.equal(JSON.stringify(ctx.p),before);
const compactShop=run('storyRevivalSeriesInfo(storyRevivalShopRows()[0])');
assert.equal((compactShop.match(/class="revival-table-row/g)||[]).length,5);
assert.equal((compactShop.match(/class="revival-drop-link"/g)||[]).length,2);
assert.equal((compactShop.match(/class="revival-part-open"/g)||[]).length,5);
assert.equal((compactShop.match(/class="revival-stock/g)||[]).length,5);
assert(compactShop.includes('第1章の探索へ'));assert(compactShop.includes('旧報酬'));assert(compactShop.includes('5個'));
assert(!compactShop.includes('不足分を購入'));
const compactDex=run('wardrobeCollectionCard(wardrobeCollectionSeries("adventure")[0],p.avatarAppearance,true)');
assert.equal((compactDex.match(/class="revival-table-row/g)||[]).length,3);
assert(!compactDex.includes('revival-source'));
assert(!compactDex.includes('ドロップ入手可（第'));
const products=items.map(x=>({id:x.id,name:x.name,amount:x.price_yen,kind:'part',parts:{[x.id]:x.price_yen}}));
assert.equal(new Set(products.map(x=>x.id)).size,25);
assert(products.every(x=>x.amount===(/-(outfit|footwear)$/.test(x.id)?200:100)));

// A free gift is account + character scoped; it never changes stored drop copies.
ctx.storeSummary={storyGifts:[{character_id:'c1',item_id:'story-0-cape'}]};ctx.storeOwner='u1';ctx.giftaleCloudUser='u1';ctx.accountSave={activeCharacterId:'c1'};
assert.equal(run('storyWardrobeCount(storyWardrobeItem("cape",2))'),1);
assert.equal(run('storyWardrobeDropCount(storyWardrobeItem("cape",2))'),0);
assert(run('storyRevivalSource(storyRevivalPartRows().find(x=>x.id==="revival-0-cape"))').includes('補填衣装'));
ctx.accountSave.activeCharacterId='c2';assert.equal(run('storyWardrobeCount(storyWardrobeItem("cape",2))'),0);
ctx.accountSave.activeCharacterId='c1';ctx.giftaleCloudUser='u2';assert.equal(run('storyWardrobeCount(storyWardrobeItem("cape",2))'),0);
assert.equal(JSON.stringify(ctx.p),before);
run('Date.now=()=>Date.parse("2027-01-01T00:00:00+09:00")');
assert.equal(run('storyRevivalSaleOpen()'),false);assert.equal(run('storyRevivalShopRows(new Map([["revival-0-held",100]]),true).filter(x=>x.checkout_available).length'),0);
for(const f of ['index.html','notice-check-20261225-v3.html']){
 const html=read(f);for(const name of ['core/story-wardrobe-revival-20261227-v1.js','core/wardrobe-collection-revival-20261227-v1.js','core/store-revival-20261227-v1.js','game-revival-20261227-v1.js','ui/story-revival.css','core/endgame-tower-drop-20261227-v1.js','ui/x-viewport-safe-20261227-v1.css','ui/guild-ranking-loading-20261227-v1.css'])assert(html.includes(name),f+' '+name);
}
console.log('PASS: story revival drops, legacy preservation, exact prices, compact UI, gift isolation, annual sale cutoff, production feature paths');
