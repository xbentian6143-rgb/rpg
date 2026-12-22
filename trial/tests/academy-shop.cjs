// Run the actual shop and character scripts in trial order without storage or networking.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/../dist/'+file,'utf8');
const context=vm.createContext({assert,window:{addEventListener(){}},console});
const deps=new Set(['data/definitions','core/endgame','core/wardrobe-slots','core/learning',
 'core/store','core/story-wardrobe','core/wardrobe-collection','core/release','core/pioneer',
 'data/renewal-store-catalog','ui/gear-light','ui/portrait-art','ui/aura-art','ui/academy',
 'ui/avatars','core/friends','core/coop-online']);
for(const [,file] of read('index.html').matchAll(/<script src="([\w/-]+)\.js/g)){
 if(deps.delete(file))vm.runInContext(read(file+'.js'),context,{filename:file});
}
assert.equal(deps.size,0);
vm.runInContext(`
const giftaleCloudUser='test', screen='shop', esc=String, panel=x=>x;
const original=Object.freeze({...storyWardrobeDefault(avatarData(8573)),accessory:1,earring:2});
const playerAvatar=()=>original;
storeOwner=giftaleCloudUser;
(async()=>{
 storeCatalog=await storeRPC('catalog');
 const sets=storeCatalog.filter(x=>x.kind==='bundle'&&storeProductFamily(x)?.family==='academy');
 assert.equal(sets.length,3);
 assert.equal(storeFamilyProducts(sets[0]).length,3);
 assert.equal(new Set(storeCatalog.map(x=>x.id)).size,storeCatalog.length);
 const gallery=storeGridCards();
 assert.equal(gallery.split('<strong>王立魔導院</strong>').length,2);
 assert.ok(gallery.includes('予定価格 ¥600'));
 assert.ok(storeFamilySwatches(sets[0]).includes('デザインを選ぶ（3種）'));
 const ids=new Set();
 for(const [i,bundle] of sets.entries()){
  const set=giftaleAcademy[i];
  assert.equal(bundle.asset,set.id);
  assert.equal(bundle.name,set.name+'セット');
  assert.equal(bundle.price_yen,600);
  assert.equal(bundle.parts.length,5);
  assert.equal(bundle.parts.reduce((sum,p)=>sum+p.price_yen,0),700);
  assert.deepEqual(bundle.parts.map(p=>p.kind),['outfit','hat','footwear',i<2?'earring':'accessory','held']);
  assert(storeSetInfo(bundle).includes('単品合計 ¥700 / セット割引 ¥100'));
  const a=storeTryAppearance(bundle,true),borrowed=friendSafeAvatar(a);
  assert.equal(a[i<2?'accessory':'earring'],0);
  assert.equal(a.footwear,wardrobeSlots.upgrade(a).footwear);
  assert(wardrobeOutfitItems()[a.outfit]);
  for(const p of bundle.parts){
   assert(!ids.has(p.id));
   ids.add(p.id);
   const single=storeCatalog.find(x=>x.id===p.id);
   assert(single.for_sale);
   assert.equal(single.price_yen,['outfit','footwear'].includes(p.kind)?200:100);
   assert.equal(p.price_yen,single.price_yen);
   assert.equal(String(a[p.kind]),p.asset);
   assert.equal(borrowed[p.kind],a[p.kind]);
   assert.equal(storeTryAppearance(single,true)[p.kind],a[p.kind]);
   assert(!storyWardrobeItem(p.kind,a[p.kind]));
   storeSub=p.kind;
   assert(storeGridCards().includes('王立魔導院・'+storePartLabels[p.kind]));
   assert.equal(storeFamilyProducts(single).length,({earring:2,accessory:1})[p.kind]||3);
  }
  for(let mask=0;mask<32;mask++){
   const owned=bundle.parts.filter((p,n)=>mask&(1<<n));
   storeSummary={owned:owned.map(p=>p.id)};
   const quote=storeWardrobeCatalog(renewalStoreCatalog).find(x=>x.id===bundle.id);
   assert.equal(quote.missing,5-owned.length);
   assert.equal(quote.owned,mask===31);
   assert.equal(quote.effective_price,Math.max(0,600-owned.reduce((n,p)=>n+p.price_yen,0)));
   assert.equal(cosmeticSetOwned(set),mask===31);
  }
  storeSummary={owned:[bundle.id]};
  assert(cosmeticSetOwned(set));
  assert.equal(giftaleAcademy.filter(cosmeticSetOwned).length,1);
  assert.equal(wardrobeCollectionSeries('shop')[0].name,set.name);
  assert(storeOutfitAllowed(a.outfit));
  for(const p of bundle.parts)assert(cosmeticAllowed(p.kind,a[p.kind]));
  storeSummary=null;
 }
 assert.equal(ids.size,15);
 console.log('PASS: academy 3 sets / 15 singles / 96 ownership combinations, slots, previews and lending');
})()`,context,{filename:'academy-shop'}).catch(e=>{console.error(e);process.exitCode=1});
