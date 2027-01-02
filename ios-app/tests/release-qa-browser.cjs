// Mock StoreKit/DB entirely; block every network request other than local fixture assets.
// Run locally with Playwright installed after preparing RELEASE_QA.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../www-ios');
const m=JSON.parse(fs.readFileSync(path.join(dir,'mobile-build.json')));
assert.equal(m.releaseQA,true);assert.equal(m.cloudProject,'nzwlwmeqlpbqkkadvuua');
const sample=JSON.parse(fs.readFileSync(path.join(__dirname,'../../renewal/territory-stage1/browser-fixture.json')));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
   const url=new URL(r.request().url());if(url.origin!=='http://127.0.0.1:8917')return r.abort();
   let name=url.pathname.replace(/^\//,'');if(!name||name.endsWith('/'))name+='index.html';
   const f=path.resolve(dir,name);
   if(!f.startsWith(dir+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});
   return r.fulfill({status:200,path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
  });
  await page.addInitScript(s=>{
   if(window!==parent)return;
   const ns='giftale-ios-apple-sandbox-v1:';
   localStorage.setItem(ns+'giftale-v2-save-v1',JSON.stringify(s));
   localStorage.setItem(ns+'giftale-v2-play-storage-v1','enabled');
  },sample);
  await page.goto('http://127.0.0.1:8917/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.GiftaleAppleSandbox);
  const before=await page.evaluate(async()=>{
   // No true auth session. Mock the exact public UI adapters, not the network.
   giftaleCloudReady=true;giftaleCloudConflict=false;giftaleCloudUser='fixture';giftaleCloudClient={};
   storeOwner='fixture';storeSummary={ready:true,linked:true,owned:[],counts:{},membership:null};
   window.GiftaleNativeAccounts.purchaseProtected=async()=>true;
   window.GiftaleAppleSandbox.offers=async()=>[
    {sku:'star-held',kind:'consumable',displayPrice:'¥123'},
    {sku:'set-star',kind:'consumable',displayPrice:'¥456'},
    {sku:'theme-abyss',kind:'nonConsumable',displayPrice:'¥789'}];
   window.GiftaleAppleSandbox.summary=async()=>storeSummary;
   window.fixturePurchases=[];
   window.GiftaleAppleSandbox.purchase=async(...a)=>{window.fixturePurchases.push(a);return {status:'cancelled'}};
   // No save activity, even on a mock success. This test selects Cancel.
   storeRefresh=async()=>{};
   screen='shop';storeFilter='outfit';storeSub='held';
   storeCatalog=await storeCommerceRPC('catalog');render();
   const row=storeCatalog.find(x=>x.id==='star-held');if(!row)throw Error('No star-held catalogue row');
   storeDetailOpen(storeCatalog.indexOf(row));
   return JSON.stringify(accountSave);
  });
  await page.getByRole('button',{name:'Appleで購入'}).waitFor();
  await page.getByText('1個 ¥123',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Appleで購入'}).click();
  await page.getByText('購入をキャンセルしました。',{exact:true}).first().waitFor();
  assert.deepEqual(await page.evaluate(()=>window.fixturePurchases),[['star-held',1,'fixture']]);
  assert.equal(await page.evaluate(()=>JSON.stringify(accountSave)),before);
  await page.getByRole('button',{name:'閉じる',exact:true}).last().click();
  assert.equal(await page.getByRole('button',{name:'月額パス'}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Apple決済テスト'}).count(),0);
  await page.getByRole('button',{name:'テーマ',exact:true}).click();
  await page.getByRole('button',{name:'購入を復元'}).waitFor();
  assert(!errors.some(m=>/not defined|is not a function|SyntaxError/.test(m)),errors.join('\n'));
  console.log('PASS browser: 390×844, normal shop localized price, cancellation, unchanged fixture save, no pass/test buttons, restore visible.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
