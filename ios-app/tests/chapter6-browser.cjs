// Browser-only, intercept every network request. Never connects to live APIs.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'../www-ios')),seed=JSON.parse(fs.readFileSync(path.join(__dirname,'../../renewal/territory-stage1/browser-fixture.json')));
assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'mobile-build.json'))).cloud,false,'Run with offline iOS bundle');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(url.origin!=='http://127.0.0.1:8917')return r.abort();
  let name=url.pathname.replace(/^\//,'');if(!name||name.endsWith('/'))name+='index.html';
  const f=path.resolve(dir,name);
  if(!f.startsWith(dir+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});
  return r.fulfill({status:200,path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});
 });
 await page.addInitScript(s=>{if(window===parent&&!localStorage.getItem('giftale-v2-save-v1')){localStorage.setItem('giftale-v2-save-v1',JSON.stringify(s));localStorage.setItem('giftale-v2-play-storage-v1','enabled');localStorage.setItem('rpg-theme-world','classic');localStorage.setItem('rpg-theme-magic','classic')}},seed);
 await page.goto('http://127.0.0.1:8917/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.GiftaleChapter6Training,{timeout:15000});
 await page.evaluate(()=>{window.GiftaleStage1Membership={storyOptions:async()=>({homeSide:'B',reserve:true}),current:()=>({homeSide:'B',side:null,qualified:false}),confirmQualification:async()=>({qualified:true})};screen='dungeon';endgameTab='story';render()});
 const beforePractice=await page.evaluate(()=>JSON.stringify(accountSave));
 await page.evaluate(()=>window.GiftaleTerritoryRuleGuide.open());
 await page.getByRole('heading',{name:'領地戦のルール'}).waitFor();
 await page.getByText('最大 100',{exact:true}).waitFor();
 await page.getByRole('button',{name:'閉じる',exact:true}).click();
 for(const level of [45,50]){
  await page.evaluate(()=>window.GiftaleTerritoryNpcPractice.open());
  const levelButton=page.getByRole('button',{name:new RegExp('^Lv\\.'+level+' の守備隊')});
  await levelButton.waitFor({timeout:7000});
  assert.match(await levelButton.innerText(),new RegExp('^Lv\\.'+level+' の守備隊'));
  await levelButton.click();
  const tiles=page.frameLocator('iframe[title="NPC守備隊との練習戦"]').locator('[data-action="tile"]');
  await tiles.first().waitFor({timeout:10000});
  assert.equal(await tiles.count(),49);
  await page.getByRole('button',{name:'レベル選択に戻る',exact:true}).click();
  await page.getByRole('button',{name:'閉じる',exact:true}).click();
 }
 assert.equal(await page.evaluate(()=>JSON.stringify(accountSave)),beforePractice);
 await page.getByRole('button',{name:'6-1　故郷からの便りへ'}).click({timeout:7000});
 await page.getByText('故郷：ヴァルグレア帝国',{exact:true}).waitFor({timeout:7000});
 await page.getByRole('button',{name:'依頼を受けよう'}).click();
 await page.getByRole('button',{name:'訓練場へ向かう'}).click();
 await page.locator('[data-tw-node="first"]').click();
 await page.getByRole('button',{name:'出撃する'}).click();
 const frame=page.frameLocator('iframe[title="領地戦"]');
 await frame.getByText('守備隊に遭遇',{exact:false}).first().waitFor({timeout:10000});
 const geometry=await page.locator('iframe[title="領地戦"]').boundingBox();assert(geometry&&geometry.width>350&&geometry.height>600,JSON.stringify(geometry));
 assert(!errors.some(m=>/GiftaleChapter6|GiftaleTerritory|undefined|not defined/i.test(m)),errors.join('\n'));
 console.log('PASS browser: 390x844, rules, Lv.45 and Lv.50 NPC practice without save changes, chapter entry and isolated encounter.');
 }catch(error){console.error('Chapter 6 fixture failed:',error.message);throw error}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
