// Test the actual built app with a synthetic save. No request reaches a live API.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),seed=JSON.parse(fs.readFileSync(path.join(__dirname,'../territory-stage1/browser-fixture.json')));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
  const page=await browser.newPage({viewport,isMobile:viewport.width<500,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!=='https://giftale.games')return r.abort();
   let name=u.pathname.replace(/^\//,'');if(!name||name.endsWith('/'))name+='index.html';const f=path.resolve(dir,name);
   if(!f.startsWith(dir+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});
   return r.fulfill({status:200,path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
  });
  await page.addInitScript(s=>{if(window===parent&&!localStorage.getItem('giftale-v2-save-v1')){localStorage.setItem('giftale-v2-save-v1',JSON.stringify(s));localStorage.setItem('giftale-v2-play-storage-v1','enabled');localStorage.setItem('rpg-theme-world','classic');localStorage.setItem('rpg-theme-magic','classic')}},seed);
  await page.goto('https://giftale.games/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof storeThemePreview==='function'&&typeof giftaleThemePage==='function');
  await page.evaluate(()=>{
   screen='shop';storeFilter='theme';storeBusy=false;
   storeCatalog=[{id:'theme-aurora',kind:'theme',asset:'aurora',name:'極光の夜',description:'背景',price_yen:500,for_sale:true,checkout_available:true,owned:false}];
   document.getElementById('app').innerHTML=storeProductCard(storeCatalog[0],0);
  });
  const card=page.locator('.shop-product-preview-button');
  assert.equal(await card.locator('.theme-background-tile').count(),3);
  assert.equal(await card.locator('button').count(),0);
  await card.click();
  const detail=page.locator('dialog.shop-detail-dialog[open]');
  await detail.waitFor();
  assert.equal(await detail.locator('button.theme-background-tile').count(),6);
  assert(await detail.getByText('現在のテーマ',{exact:true}).isVisible());
  assert(await detail.getByText('選択したテーマ',{exact:true}).isVisible());
  const before=await page.evaluate(()=>({save:localStorage.getItem('giftale-v2-save-v1'),theme:localStorage.getItem('rpg-theme-world')}));
  for(const kind of ['home','room','fort']){
   const tile=detail.locator('button[data-theme-preview-key=aurora][data-theme-preview-kind='+kind+']');
   await tile.click();
   const zoom=page.locator('dialog.theme-background-dialog[open]');
   await zoom.waitFor();
   const box=await zoom.boundingBox();assert(box.width>=viewport.width-2&&box.height>=viewport.height-2,JSON.stringify(box));
   assert((await zoom.locator('.theme-background-art').evaluate(el=>getComputedStyle(el).backgroundImage)).includes('aurora'));
   await zoom.getByRole('button',{name:'背景プレビューを閉じる'}).click();
   assert.equal(await zoom.count(),0);
   assert(await detail.isVisible());
  }
  const after=await page.evaluate(()=>({save:localStorage.getItem('giftale-v2-save-v1'),theme:localStorage.getItem('rpg-theme-world')}));
  assert.deepEqual(after,before,'preview must not write save or theme');
  await detail.getByRole('button',{name:'閉じる',exact:true}).click();
  await page.evaluate(()=>{screen='themes';document.getElementById('app').innerHTML=giftaleThemePage()});
  assert.equal(await page.locator('.theme-option').count(),13);
  assert.equal(await page.locator('.theme-option .theme-background-tile').count(),39);
  assert.equal(await page.locator('.theme-option button').count(),0);
  assert(!errors.some(m=>/not defined|undefined|theme/i.test(m)),errors.join('\n'));
  await page.close();console.log('PASS isolated theme browser '+viewport.width+'x'+viewport.height);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
