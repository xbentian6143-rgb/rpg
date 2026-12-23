// Offline browser regression: run against a v48 build after applyFormalUiPolish.
// Does not load the game, use real accounts, or contact payment/analytics servers.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'release-v48-dist');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const game=read('game.js'),release=read('core/release.js'),index=read('index.html');
const fn=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return src.slice(a,b)};
assert(!game.includes('renewalPrivateFooter'));
assert(index.includes('ui/formal-ui-polish.css'));
const fixture=index.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/gi,'');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  await page.route(/^https?:/,r=>r.abort());
  // Use a clean mock page with the actual styles, but no original executable scripts.
  const fixturePath=path.join(root,'.formal-ui-test.html');fs.writeFileSync(fixturePath,fixture);
  try{await page.goto(pathToFileURL(fixturePath).href)}finally{fs.unlinkSync(fixturePath)}
  await page.evaluate(()=>{document.body.dataset.screen='intro';document.body.dataset.world='classic';document.querySelector('#app').innerHTML='<div class="v2-beta"><a>アクセス解析について</a><button>アクセス解析設定</button></div>'});
  await page.addScriptTag({content:`
    function v2DevRecoveryHref(){return './recovery.html?slot=original'}
    function giftaleBetaAccepted(){return false}
    function v2DevKey(k){return k}
    function giftaleBindShare(d){document.body.append(d);d.showModal()}
    function giftaleShareSvgImage(){return Promise.resolve(null)}
    let giftaleCloudReady=false,giftaleCloudLastOK=false,giftaleCloudConflict=false;
    window.v2GoogleEnabled=false;
    ${fn(game,'function giftaleRecoveryLink(){','\n}')+'\n}'}
    ${fn(release,'function giftaleBetaGate(next){','function v2BetaLinks(){')}
    ${fn(release,'function v2SyncDialog(){','// An existing Google identity')}
    ${fn(release,'async function giftaleSharePng(data){','// Use the native file')}
    ${fn(release,'function giftaleShareOpen(data){','function giftaleBindShare(d,data){')}
  `});
  const colors=loc=>page.locator(loc).evaluate(el=>{let s=getComputedStyle(el);return [s.backgroundColor,s.color]});
  const contrast=([bg,fg])=>{
    const light=s=>{const [r,g,b]=s.match(/\d+/g).slice(0,3).map(x=>{let v=Number(x)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
    let a=light(bg),b=light(fg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  };
  assert(contrast(await colors('.v2-beta button'))>=4.5);
  await page.evaluate(()=>giftaleBetaGate(()=>{}));
  assert.deepEqual(await colors('dialog'),['rgb(20, 34, 56)','rgb(244, 236, 221)']);
  assert(contrast(await colors('dialog [data-accept]'))>=4.5);
  assert(contrast([...(await colors('dialog')).slice(0,1),(await colors('dialog h2'))[1]])>=4.5);
  await page.locator('dialog [data-close]').click();
  await page.locator('dialog').waitFor({state:'detached'});
  await page.evaluate(()=>giftaleShareOpen({}));
  assert.deepEqual((await colors('dialog'))[0],'rgb(20, 34, 56)');
  assert(contrast(await colors('dialog [data-native]'))>=4.5);
  const pixel=await page.evaluate(async()=>{const b=await giftaleSharePng({title:'Test',name:'Fireball',sub:'Fire',owner:'',description:'Test'});const im=await createImageBitmap(b);const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return Array.from(ctx.getImageData(0,0,1,1).data)});
  assert(pixel[0]<70&&pixel[1]<90&&pixel[2]<120,'share card starts dark');
  await page.evaluate(()=>document.querySelector('dialog').remove());
  await page.evaluate(()=>v2SyncDialog());
  const link=page.getByRole('link',{name:'セーブデータの保護・復旧について'});
  assert.equal(await link.getAttribute('href'),'./recovery.html?slot=original');
  assert.equal(await link.getAttribute('target'),'_blank');
  assert.equal(await link.getAttribute('rel'),'noopener');
  await page.locator('dialog [data-close]').click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await link.count(),0);
  await page.evaluate(()=>{document.body.dataset.screen='home';document.body.dataset.world='frost';giftaleShareOpen({})});
  assert.deepEqual((await colors('dialog'))[0],'rgb(224, 237, 245)');
  assert(contrast(await colors('dialog'))>=4.5);
  assert(contrast(await colors('.v2-beta button'))>=4.5);
  console.log('FORMAL UI POLISH CHECKS OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
