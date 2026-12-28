const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync,readdirSync}=require('node:fs');
const {join}=require('node:path');
const dir=join(__dirname,'../www-ios');
const read=p=>readFileSync(join(dir,p),'utf8');
const build=JSON.parse(read('mobile-build.json'));
test('pinned release, latest overlay, iPhone preview only',()=>{
  assert.equal(build.sourceRelease,'d1805cdc8be62d75');
  assert.match(build.sourceGame,/game-wardrobe-drop-20261228/);
  assert.match(build.sourceStore,/store-revival.*home-20261228/);
  assert.match(read('index.html'),/core\/endgame-wardrobe-drop-20261228-v1\.js/);
  assert.match(read('index.html'),/core\/story-wardrobe-drop-20261228-v1\.js/);
  assert.match(read('index.html'),/core\/wardrobe-collection-drop-20261228-v1\.js/);
  assert.match(read('core/endgame-wardrobe-drop-20261228-v1.js'),/endgameRaidDropPity=5,endgameRaidTargetCopies=3/);
  assert.match(read('core/story-wardrobe-drop-20261228-v1.js'),/storyWardrobePity=5,storyWardrobeTargetCopies=3/);
  assert.equal(build.cloud,false);assert.equal(build.billing,false);
  assert.ok(!existsSync(join(dir,'sw.js')));
});
test('all entry pages disallow network and remote scripts',()=>{
  for(const file of ['index.html','recovery.html','privacy.html']){
    const page=read(file);assert.match(page,/connect-src 'none'/);assert.match(page,/form-action 'none'/);
    for(const [,p] of page.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)){
      assert.doesNotMatch(p,/^(?:[a-z]+:|\/)/i);
      assert.ok(existsSync(join(dir,p.split('?')[0])));
    }
  }
  assert.match(read(build.sourceGame),/const giftaleSupabaseKey="";/);
  assert.match(read(build.sourceGame),/const giftaleSupabaseUrl="";/);
  assert.match(read(build.sourceGame),/async function giftaleCloudInit\(force=false\)\{return;/);
  assert.match(read('core/notice-popup-tracking-20261228-v1.js'),/function available\(\)\{return false\}/);
  assert.match(read(build.sourceStore),/function storeStripeDev\(\)\{return false\}/);
  assert.match(read(build.sourceStore),/async function storeStripeCall\(\)\{throw Error/);
  assert.match(read(build.sourceStore),/function storeStripeRedirect\(\)\{throw Error/);
});
test('no publishable keys or unguarded StoreKit in packaged code',()=>{
  for(const root of ['','core','ui','data','storage']){
    if(!existsSync(join(dir,root)))continue;
    for(const f of readdirSync(join(dir,root)).filter(x=>/\.(js|html)$/.test(x)))assert.doesNotMatch(read(join(root,f)),/sb_publishable_[\w-]+/);
  }
  const native=readFileSync(join(__dirname,'../ios/App/App/GiftaleStoreKitPlugin.swift'),'utf8');
  assert.match(native,/#if GIFTALE_ENABLE_STOREKIT_SANDBOX/);
  assert.match(native,/#else\s+return false/);
});
test('native UI fixes are isolated to generated iPhone assets',()=>{
  assert.equal(build.deviceLayout,'ios-v2');
  const page=read('index.html');
  assert.match(page,/ios-layout\.css/);
  assert.match(page,/ios-layout\.js/);
  assert.ok(read('ui/x-browser-guide-20261227-v2.js').includes("if(window.GiftaleIOS)return 'normal'"));
  assert.ok(read('ui/mage-card-home-20261228-v1.js').includes('チュートリアルを終了する'));
  const dialog=read('core/release-dialogs-20261226-v1.js');
  assert.match(dialog,/function giftaleHosted\(\)\{ return false \}/);
  assert.match(dialog,/function v2CloudAvailable\(\)\{return false;/);
  assert.match(dialog,/function v2TitleActions\(\)\{return '[^']*端末内保存・課金不可/);
  assert.ok(dialog.includes('端末保存（検証版）'));
  assert.ok(dialog.includes('await window.GiftaleIOS.savePhoto(file)'));
  const css=read('ios-layout.css');
  assert.match(css,/safe-area-inset-top/);
  assert.match(css,/safe-area-inset-bottom/);
  assert.match(css,/grid-template-areas:'objective' 'enemies' 'board' 'allies'/);
  assert.match(css,/justify-content:safe center/);
  const native=readFileSync(join(__dirname,'../ios/App/App/GiftaleStoreKitPlugin.swift'),'utf8');
  assert.match(native,/requestAuthorization\(for: \.addOnly\)/);
  assert.match(native,/PHAssetCreationRequest/);
  assert.match(readFileSync(join(__dirname,'../ios/App/App/Info.plist'),'utf8'),/NSPhotoLibraryAddUsageDescription/);
});

test('native battle uses fixed viewport geometry and a separate action well',()=>{
 const css=read('ios-layout.css'),ui=read('ios-layout.js'),game=read(build.sourceGame);
 assert.match(css,/--ios-board:min\(calc\(100vw/);
 assert.match(css,/grid-template-rows:36px 52px var\(--ios-board\) 54px/);
 assert.match(css,/width:var\(--ios-board\)!important;height:var\(--ios-board\)!important/);
 assert.match(css,/\.ios-battle-controls\{flex:1 1 0!important;min-height:0[^}]*overflow:auto/);
 assert.doesNotMatch(ui,/board\.getBoundingClientRect|available-occupied/);
 assert.match(ui,/function organizeBattle\(a\)/);
 assert.match(game,/window\.GiftaleIOS\?\.organizeBattle\(document\.getElementById\('app'\)\)/);
 assert.match(game,/config\.inlinePrompt=nativePrompt/);
});
test('native magic book instructions are in-flow and follow inner scroll well',()=>{
 const game=read(build.sourceGame),css=read('ios-layout.css');
 assert.match(game,/const xShell=!!window\.GiftaleIOS\|\|document\.documentElement\.dataset\.giftaleXBrowser/);
 assert.match(css,/data-screen=book\] #app \.v2-book-guide\{position:relative!important;inset:auto!important/);
 assert.match(css,/data-screen=book\] #app:has\(\.v2-book-guide\)\{padding-top:8px!important;justify-content:flex-start!important/);
 assert.match(game,/guide\.dataset\.ready='true'/);
});
