const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.argv[2];if(!root)throw Error('Pass checkout rehearsal directory');
const src=fs.readFileSync(path.join(root,'core/store.js'),'utf8');
let calls=[],owner='test-a',ready=true,owned=[],current=()=>owner;
const location={origin:'https://giftale-v2-check.poeticanvil18.chatgpt.site'};
const context=vm.createContext({window:{v2GoogleEnabled:true},location,
  giftaleCloudReady:true,giftaleCloudConflict:false,giftaleResetting:false,giftaleCloudUser:owner,
  giftaleLinkKnownUser:owner,giftaleLinkKnownState:'linked',
  giftaleCloudClient:{functions:{invoke:async(name,{body})=>{
    calls.push({name,op:body.op,owner:current()});
    return {data:body.op==='summary'?{ready,owned,linked:true}:body.op==='catalog'?{ready,products:[{id:'theme-stars',amount:500}]}:{}}
  }}},renewalStoreCatalog:[
    {id:'theme-stars',price_yen:500,for_sale:true,owned:false},{id:'theme-aurora',price_yen:500,for_sale:true,owned:false},
    {id:'outfit-moon',price_yen:200,for_sale:true,owned:false}],
  navigator:{onLine:true},document:{getElementById:()=>null},console,URL});
vm.runInContext(src,context);
const exec=code=>vm.runInContext(code,context);
(async()=>{
 let x=await exec("storeRPC('summary')");assert.equal(x.linked,true);assert.equal(x.ready,true);
 await exec('storeRefresh()');
 x=await exec("storeRPC('catalog')");assert.equal(x[0].checkout_available,true);assert.equal(x[1].checkout_available,false);assert.equal(x[2].checkout_available,false);
 owned=['theme-stars'];await exec('storeRefresh()');assert.equal(exec("storeThemeAllowed('stars')"),true);
 x=await exec("storeRPC('catalog')");assert.equal(x[0].owned,true);assert.equal(x[0].checkout_available,false);
 owner='test-b';context.giftaleCloudUser=owner;context.giftaleLinkKnownUser=owner;
 assert.equal(exec("storeThemeAllowed('stars')"),false);
 owned=[];ready=false;await exec('storeRefresh()');
 x=await exec("storeRPC('catalog')");assert.equal(x.every(y=>!y.checkout_available&&!y.owned),true);
 const count=calls.length;
 context.giftaleLinkKnownState='guest';x=await exec("storeRPC('summary')");assert.equal(x.linked,false);
 await exec("storeRPC('catalog')");assert.equal(calls.length,count);
 context.giftaleLinkKnownState='linked';location.origin='https://giftale.games';
 await exec("storeRPC('summary')");await exec("storeRPC('catalog')");assert.equal(calls.length,count);
 assert(calls.every(c=>c.name==='giftale-v2-checkout'));
 console.log('Checkout client: stable test product, owned, account switch, unavailable, guest and wrong-origin guards passed');
})().catch(e=>{console.error(e);process.exitCode=1});
