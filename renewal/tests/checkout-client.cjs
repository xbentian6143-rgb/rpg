// Test the actual integrated catalogue, including wardrobe migration and quoted
// checkout eligibility. No live authentication, requests or payment sessions.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.argv[2];if(!root)throw Error('Pass checkout rehearsal directory');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
let calls=[],owner='test-a',ready=true,owned=[],outage=false,amount=500;
const location={origin:'https://giftale-v2-check.poeticanvil18.chatgpt.site'};
const context=vm.createContext({window:{v2GoogleEnabled:true},location,
  giftaleCloudReady:true,giftaleCloudConflict:false,giftaleResetting:false,giftaleCloudUser:owner,
  giftaleLinkKnownUser:owner,giftaleLinkKnownState:'linked',giftaleBetaProduction:()=>false,
  playerAvatar:()=>({outfit:0,accessory:1,earring:2}),screen:'shop',esc:String,panel:x=>x,
  btn:(label,action,disabled)=>label+(disabled?'[disabled]':'[enabled]'),giftaleNavLinks:[],
  giftaleCloudClient:{functions:{invoke:async(name,{body})=>{
    calls.push({name,op:body.op,owner});
    if(outage&&body.op==='catalog')throw Error('offline');
    return {data:body.op==='summary'?{ready,owned,linked:true}:body.op==='catalog'?{ready,products:[
      {id:'theme-stars',amount},{id:'theme-aurora',amount:500},{id:'set-academy-astral',amount:600}
    ]}:{}}
  }}},navigator:{onLine:true},document:{getElementById:()=>null},console,URL});
const deps=new Set(['data/definitions.js','core/endgame.js','core/wardrobe-slots.js','core/store.js','data/renewal-store-catalog.js']);
for(const [,file] of read('index.html').matchAll(/<script src="([\w/-]+\.js)/g)){
 if(deps.delete(file))vm.runInContext(read(file),context,{filename:file});
}
assert.equal(deps.size,0);
const exec=code=>vm.runInContext(code,context);
const fetchCatalog=()=>exec("storeRPC('catalog').then(rows=>storeCatalog=rows)");
(async()=>{
 let x=await exec("storeRPC('summary')");assert.equal(x.linked,true);assert.equal(x.ready,true);
 await exec('storeRefresh()');
 x=await fetchCatalog();
 assert.deepEqual(Array.from(x.filter(y=>y.checkout_available),y=>y.id),['theme-stars']);
 assert.equal(new Set(x.map(y=>y.id)).size,x.length);
 assert.match(exec("storeProductCard(storeCatalog.find(y=>y.id==='theme-stars'),0)"),/Stripeテスト購入\[enabled\]/);
 assert.match(exec("storeProductCard(storeCatalog.find(y=>y.id==='theme-aurora'),0)"),/試着のみ・購入準備中\[disabled\]/);
 const academy=x.filter(y=>y.id.startsWith('set-academy-'));
 assert.equal(academy.length,3);
 for(const [i,set] of academy.entries()){
  assert.equal(set.price_yen,600);assert.equal(set.effective_price,600);assert.equal(set.parts.length,5);
  assert.equal(set.parts.reduce((sum,part)=>sum+part.price_yen,0),700);
  const preview=exec('storeTryAppearance(storeCatalog['+x.indexOf(set)+'],true)');
  assert.equal(preview.outfit,9101+i);assert.equal(preview[i<2?'earring':'accessory'],9101+i);
  assert.equal(preview[i<2?'accessory':'earring'],0);
  for(const part of set.parts){
   assert.equal(part.price_yen,['outfit','footwear'].includes(part.kind)?200:100);
   assert.equal(x.find(row=>row.id===part.id).checkout_available,false);
   assert.equal(String(preview[part.kind]),part.asset);
  }
  await exec('storeBuy('+x.indexOf(set)+')');
 }
 assert(!calls.some(c=>c.op==='start'));
 assert(!x.some(y=>['legColor','shoeColor'].includes(y.kind)));
 owned=['theme-stars','set-academy-astral','academy-court-outfit','forest-legColor'];
 await exec('storeRefresh()');assert.equal(exec("storeThemeAllowed('stars')"),true);
 x=await fetchCatalog();
 assert.equal(x.find(y=>y.id==='theme-stars').owned,true);
 assert(x.every(y=>!y.checkout_available));
 assert.equal(x.find(y=>y.id==='set-academy-astral').owned,true);
 assert(x.find(y=>y.id==='set-academy-astral').parts.every(p=>p.owned));
 assert.equal(x.find(y=>y.id==='set-academy-court').effective_price,400);
 assert.equal(x.find(y=>y.id==='forest-shoeColor').owned,true);
 owner='test-b';context.giftaleCloudUser=owner;context.giftaleLinkKnownUser=owner;
 assert.equal(exec("storeThemeAllowed('stars')"),false);
 assert.equal(exec("storeOwn('academy-astral-outfit')"),false);
 owned=[];ready=false;await exec('storeRefresh()');
 x=await fetchCatalog();assert.equal(x.every(y=>!y.checkout_available&&!y.owned),true);
 ready=true;amount=501;await exec('storeRefresh()');
 x=await fetchCatalog();assert(x.every(y=>!y.checkout_available));
 outage=true;x=await fetchCatalog();assert(x.every(y=>!y.checkout_available));
 assert.equal(x.filter(y=>y.id.startsWith('set-academy-')).length,3);
 const count=calls.length;
 context.giftaleLinkKnownState='guest';x=await exec("storeRPC('summary')");assert.equal(x.linked,false);
 x=await fetchCatalog();assert.equal(calls.length,count);assert(x.every(y=>!y.checkout_available));
 context.giftaleLinkKnownState='linked';location.origin='https://giftale.games';
 await exec("storeRPC('summary')");await fetchCatalog();assert.equal(calls.length,count);
 assert(calls.every(c=>c.name==='giftale-v2-checkout'));
 console.log('Checkout client: '+x.length+' products, 3 academy sets, legacy slots, owned prices, test theme only, outage and wrong-origin guards passed');
})().catch(e=>{console.error(e);process.exitCode=1});
