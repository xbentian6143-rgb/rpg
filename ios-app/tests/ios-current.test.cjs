const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync,readdirSync}=require('node:fs');
const {join}=require('node:path');
const dir=join(__dirname,'../www-ios');
const read=p=>readFileSync(join(dir,p),'utf8');
const build=JSON.parse(read('mobile-build.json'));
test('pinned release, latest overlay, iPhone preview only',()=>{
  assert.equal(build.sourceRelease,'c11a0ecd0ef61a29');
  assert.match(build.sourceGame,/game-territory-stage1-v1/);
  assert.match(build.sourceStore,/store-shop-google-link-v1/);
  assert.match(read('index.html'),/core\/endgame-territory-stage1-v1\.js/);
  assert.match(read('index.html'),/core\/story-wardrobe-drop-20261228-v1\.js/);
  assert.match(read('index.html'),/core\/wardrobe-collection-drop-20261228-v1\.js/);
  assert.match(read('core/endgame-territory-stage1-v1.js'),/endgameRaidDropPity=5,endgameRaidTargetCopies=3/);
  assert.match(read('core/story-wardrobe-drop-20261228-v1.js'),/storyWardrobePity=5,storyWardrobeTargetCopies=3/);
  assert.equal(build.cloud,process.env.GIFTALE_IOS_TESTFLIGHT==='1');assert.equal(build.cloudProject,build.cloud?'nzwlwmeqlpbqkkadvuua':null);assert.equal(build.billing,false);
  assert.ok(!existsSync(join(dir,'sw.js')));
});
test('all entry pages disallow network and remote scripts',()=>{
  for(const file of ['index.html','recovery.html','privacy.html']){
    const page=read(file);assert.ok(page.includes(build.cloud?'connect-src https://nzwlwmeqlpbqkkadvuua.supabase.co;':"connect-src 'none';"));assert.doesNotMatch(page,/connect-src[^;]*hyofjttopgcaroabclpt/);assert.match(page,/form-action 'none'/);
    for(const [,p] of page.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)){
      assert.doesNotMatch(p,/^(?:[a-z]+:|\/)/i);
      assert.ok(existsSync(join(dir,p.split('?')[0])));
    }
  }
  if(build.cloud){const game=read(build.sourceGame);assert.match(game,/const giftaleSupabaseUrl="https:\/\/nzwlwmeqlpbqkkadvuua\.supabase\.co";/);assert.match(game,/const giftaleSupabaseKey="sb_publishable_[\w-]+";/);const namespace=build.appleSandbox?'giftale-ios-apple-sandbox-v1:':'giftale-ios-dev-cloud-v1:';assert.ok(read('storage/account.js').includes('return '+JSON.stringify(namespace)+'+key'));assert.ok(read('recovery.html').includes('return '+JSON.stringify(namespace)+'+key'));assert.match(game,/\.eq\('revision',giftaleCloudRevision\)/);assert.match(game,/giftaleOwnerMatches/);assert.ok(existsSync(join(dir,'vendor/supabase.js')));if(!build.appleSandbox)assert.match(read(build.sourceStore),/function storeAvailable\(\)\{return false;/);}else{
  assert.match(read(build.sourceGame),/const giftaleSupabaseKey="";/);
  assert.match(read(build.sourceGame),/const giftaleSupabaseUrl="";/);
  assert.match(read(build.sourceGame),/async function giftaleCloudInit\(force=false\)\{return;/);
  }
  assert.match(read('core/notice-popup-tracking-20261228-v1.js'),/function available\(\)\{return false\}/);
  assert.match(read(build.sourceStore),/function storeStripeDev\(\)\{return false\}/);
  assert.match(read(build.sourceStore),/async function storeStripeCall\(\)\{throw Error/);
  assert.match(read(build.sourceStore),/function storeStripeRedirect\(\)\{throw Error/);
});
test('no publishable keys or unguarded StoreKit in packaged code',()=>{
  for(const root of ['','core','ui','data','storage','territory','chapter6-battle']){
    if(!existsSync(join(dir,root)))continue;
    for(const f of readdirSync(join(dir,root)).filter(x=>/\.(js|html)$/.test(x)))if(!build.cloud||join(root,f)!==build.sourceGame)assert.doesNotMatch(read(join(root,f)),/sb_publishable_[\w-]+/);
  }
  const native=readFileSync(join(__dirname,'../ios/App/App/GiftaleStoreKitPlugin.swift'),'utf8');
  assert.match(native,/#if GIFTALE_ENABLE_STOREKIT_SANDBOX/);
  assert.match(native,/#else\s+return false/);
});
test('native UI fixes are isolated to generated iPhone assets',()=>{
  assert.equal(build.deviceLayout,'ios-v3');
  const page=read('index.html');
  assert.match(page,/ios-layout\.css/);
  assert.match(page,/ios-layout\.js/);
  assert.ok(read('ui/x-browser-guide-20261227-v2.js').includes("if(window.GiftaleIOS)return 'normal'"));
  assert.ok(read('ui/mage-card-home-20261228-v1.js').includes('チュートリアルを終了する'));
  const dialog=read('core/release-dialogs-20261226-v1.js');
  assert.match(dialog,/function giftaleHosted\(\)\{ return false \}/);
  assert.match(dialog,build.cloud?/function v2CloudAvailable\(\)\{return giftaleBetaAccepted/:/function v2CloudAvailable\(\)\{return false;/);
  assert.match(dialog,build.appleSandbox?/開発クラウド同期・新規検証セーブ・Apple Sandbox/:build.cloud?/開発クラウド同期・新規検証セーブ・課金不可/:/端末内保存・課金不可/);
  if(!build.cloud)assert.ok(dialog.includes('端末保存（検証版）'));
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
 assert.match(css,/grid-template-rows:32px 46px var\(--ios-board\) 46px/);
 assert.match(css,/width:var\(--ios-board\)!important;height:var\(--ios-board\)!important/);
 assert.match(css,/\.ios-battle-controls\{flex:1 1 0!important;min-height:0[^}]*overflow:hidden/);
 assert.doesNotMatch(ui,/board\.getBoundingClientRect|available-occupied/);
 assert.match(ui,/function organizeBattle\(a\)/);assert.match(ui,/top\.append\(guidance\)/);assert.match(css,/battle-top>\.spell-spotlight-inline[^}]*position:absolute/);assert.match(css,/aw-summary \.aw-buttons\{position:sticky/);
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

test('native workshop copy is one paragraph; the yellow save sits before back',()=>{
 const game=read(build.sourceGame),css=read('ios-layout.css');
 const copy='威力を下げて射程を伸ばすなど、性能を変えられます。候補をタップして性能を比べ、気に入った改良を保存しましょう。改良はいつでも変更できます。';
 assert.ok(game.includes(copy));
 const editor=game.slice(game.indexOf('function renewalTuneEditor('),game.indexOf('function renewalRecordFirstClear('));
 assert.match(editor,/魔法の改良とは？<\/strong><p>'\+esc\(helpText\.lab\[0\]\)\+'<\/p><\/aside>/);
 assert.match(editor,/class="primary tune-save"/);
 assert.match(editor,/ios-tune-heading-actions[^\n]*saveAction\+btn\('戻る'/);
 assert.doesNotMatch(editor,/guided&&!chosen\.up/);
 assert.match(css,/ios-tune-heading-actions\{display:flex/);
});

test('native workshop commits the unmodified option and a valid trade-off, but not an invalid or unequipped option',()=>{
 const vm=require('node:vm'),game=read(build.sourceGame);
 const commit=game.slice(game.indexOf('function giftaleFinishWorkshop(){'),game.indexOf('function giftalePwaOpen(){'))+
 game.slice(game.indexOf('function learnCommit(){'),game.indexOf('function learnResetConfirm(){'));
 const pick=game.slice(game.indexOf('function renewalTunePick(i){'),game.indexOf('function renewalTuneEditor('));
 const options=[{patch:{},up:null},{patch:{delta:{range:1,strength:-1}},up:'range'}];
 for(const mode of ['base','trade','invalid','unequipped','wrong-spell']){
  const spell={id:'spell-2'},p={learning:{spells:[spell],tuning:{}},learningDeck:mode==='unequipped'?[]:[spell.id],spellWorkshopV1:{spellIds:[mode==='wrong-spell'?'other':spell.id]},renewalFirstClear:{}};
  const chosen=mode==='base'?{}:mode==='invalid'?{bad:1}:options[1].patch;
  const calls=[];const ctx={p,screen:'lab',learnEditId:spell.id,learnPatch:chosen,
   renewalWorkshopRequired:()=>true,giftaleSpellWorkshopState:()=>p.spellWorkshopV1,
   renewalPatchKey:(_s,patch)=>JSON.stringify(patch),renewalOptions:()=>options,
   renewalApplyTuning:(_state,_spell,patch)=>{calls.push('apply');p.learning.tuning=patch},
   achievementAdd:()=>{},learnName:()=> 'spell',renewalOptionName:c=>c.up?'射程重視':'改良なし（習得時の性能）',
   giftaleHomeTutorial:{begin:ch=>{ch.homeTutorialV1=4;calls.push('begin')},schedule:()=>calls.push('schedule')},giftaleAnalyticsEvent:()=>{},giftaleWorkshopDetailMark:()=>{},giftaleWorkshopTrack:()=>{},
   save:()=>calls.push('save'),render:()=>calls.push('render'),queueGuide:(title)=>calls.push(title)};
  vm.runInNewContext(commit+'\nlearnCommit();',ctx);
  if(mode==='base'||mode==='trade'){
   assert.equal(p.tutorialCompleteV2,true);assert.equal(ctx.screen,'book');assert.equal(p.homeTutorialV1,4);
   assert.equal(p.spellWorkshopV1.tuned,true);assert.equal(p.renewalFirstClear.tune,mode==='base'?'改良なし（習得時の性能）':'射程重視');
   assert.deepEqual(calls,['apply','begin','save','render','schedule']);
   if(mode==='base')assert.deepEqual(p.learning.tuning,{});
  }else{assert.equal(p.tutorialCompleteV2,undefined);assert.deepEqual(calls,[])}
 }
 const saveButton={disabled:true},preview={style:{},offsetHeight:80},editor={querySelectorAll:()=>[],querySelector:q=>q==='[data-workshop-save]'?saveButton:preview};
 const ctx={renewalTuneContext:()=>({ch:{learning:{}},spell:{},patch:{}}),renewalOptions:()=>options,document:{querySelector:()=>editor},renewalTunePreview:()=>'',giftaleDetailSchedule:()=>{},giftalePersistResume:()=>{}};
 vm.runInNewContext(pick+'\nrenewalTunePick(0);',ctx);assert.equal(saveButton.disabled,false);
});

test('native battle messages render above the mask instead of overlapping XOR holes',()=>{
 const vm=require('node:vm'),game=read(build.sourceGame),css=read('ios-layout.css'),ui=read('ios-layout.js');
 const block=game.slice(game.indexOf('const nativeFront=!!(nativePrompt'),game.indexOf(" const svg=root.querySelector('svg')",game.indexOf('const nativeFront=!!(nativePrompt')));
 const mask=game.slice(game.indexOf('if(inlinePrompt&&!nativeFront)addHole'),game.indexOf(" path.setAttribute('d','M0 0H'"));
 assert.match(css,/\.ios-battle-guidance\{visibility:hidden!important\}/);
 assert.match(css,/\.spell-spotlight-shade\{z-index:0\}/);
 assert.match(css,/\.spell-spotlight-bubble\.ios-battle-front\{\s*z-index:1;opacity:1;background:#15263e!important;pointer-events:none/);
 assert.match(ui,/guidance\.setAttribute\('aria-hidden','true'\)/);
 for(const msg of ['1/3 移動','2/3 魔法選択','3/3 発動地点の選択']){
  const nativePrompt={getBoundingClientRect:()=>({l:12,r:390,t:340,b:400})},bubble={style:{},classList:{toggle:(name,value)=>{assert.equal(name,'ios-battle-front');assert.equal(value,true)}}},message={};let holes=0;
  vm.runInNewContext(block+'\n'+mask,{nativePrompt,inlinePrompt:nativePrompt,bubble,message,msg,clip:r=>r,addHole:()=>holes++});
  assert.equal(message.textContent,msg);assert.equal(bubble.style.display,'');assert.equal(bubble.style.top,'340px');assert.equal(bubble.style.width,'378px');assert.equal(holes,0);
 }
 const inlinePrompt={getBoundingClientRect:()=>({l:1,r:2,t:3,b:4})},bubble={style:{},classList:{toggle:(_,v)=>assert.equal(v,false)}};let holes=0;
 vm.runInNewContext(block+'\n'+mask,{nativePrompt:null,inlinePrompt,bubble,message:{},msg:'other',clip:r=>r,addHole:()=>holes++});
 assert.equal(bubble.style.display,'none');assert.equal(holes,1);
});

test('native awakening holder and action row leave room for the entire focus ring',()=>{
 const css=read('ios-layout.css');
 assert.match(css,/body\[data-screen=battle\] dialog\.aw-film\[open\] \.aw-hold\{overflow:visible!important;padding:8px 0 12px!important\}/);
 assert.match(css,/body\[data-screen=battle\] dialog\.aw-film\[open\] \.aw-buttons\{[^}]*overflow:visible!important;padding:6px 8px 8px!important\}/);
 assert.match(css,/dialog\.aw-film\[open\]\{[^}]*overflow-y:auto!important/);
});

test('native Abyss is paid, supports ownership and the pass, and does not rewrite saved settings',()=>{
 const vm=require('node:vm'),store=read(build.sourceStore),game=read(build.sourceGame);
 const catalog=read('data/renewal-store-catalog-release-20261229-v1.js');
 const raw=JSON.parse(catalog.match(/const renewalStoreCatalog=(\[.*?\]);/s)[1]);
 const item=raw.filter(x=>x.id==='theme-abyss');
 assert.equal(item.length,1);assert.equal(item[0].kind,'theme');assert.equal(item[0].asset,'abyss');assert.equal(item[0].price_yen,500);assert.equal(item[0].for_sale,true);assert.equal(item[0].owned,false);
 const definitions=store.match(/^const giftaleWorldThemes=.*$/m)[0]+'\n'+store.match(/^const membershipThemes=.*$/m)[0]+'\n'+store.match(/^function storeThemePermanent\(.*$/m)[0]+'\n'+store.match(/^function storeThemeAllowed\(.*$/m)[0]+'\n'+game.match(/^function giftaleTheme\(.*$/m)[0]+'\n'+game.match(/^function giftaleSetTheme\(.*$/m)[0];
 for(const [owned,pass] of [[false,false],[true,false],[false,true]]){
  const settings={world:'abyss'};let saves=0;
  const ctx={v2DevKey:k=>k,storeOwn:id=>owned&&id==='theme-abyss',storeMembershipActive:()=>pass,localStorage:{getItem:()=>settings.world,setItem:(_k,v)=>settings.world=v},accountSave:{settings},save:()=>saves++,render:()=>{}};
  vm.createContext(ctx);vm.runInContext(definitions,ctx);
  assert.equal(vm.runInContext("storeThemeAllowed('classic')",ctx),true);
  assert.equal(vm.runInContext("storeThemeAllowed('abyss')",ctx),owned||pass);
  assert.equal(vm.runInContext("giftaleTheme('world')",ctx),owned||pass?'abyss':'classic');
  assert.equal(settings.world,'abyss');assert.equal(saves,0);
  if(!owned&&!pass){vm.runInContext("giftaleSetTheme('world','abyss')",ctx);assert.equal(saves,0);}
 }
 assert.match(game,/v==='classic'\?'無料'/);
 assert.match(game,/storeOpen\('shop','theme'\)/);
 assert.match(store,/function storeStripeDev\(\)\{return false\}/);
});


test('Apple purchase lab is explicitly opted in and not present in the normal TestFlight assets',()=>{
 const optedIn=process.env.GIFTALE_IOS_APPLE_SANDBOX==='YES';
 assert.equal(build.appleSandbox,optedIn);
 assert.equal(build.billing,false);
 assert.equal(existsSync(join(dir,'apple-sandbox-panel.mjs')),optedIn);
 assert.equal(read('index.html').includes('src="apple-sandbox-panel.mjs"'),optedIn);
 assert.equal(read(build.sourceStore).includes('Apple決済テスト'),optedIn);
 if(optedIn){
  assert.equal(build.cloud,true);assert.ok(existsSync(join(dir,'apple-sandbox-shop.mjs')));
  assert.match(read(build.sourceStore),/return window.GiftaleAppleSandbox.summary\(\)/);
  assert.match(read(build.sourceStore),/window\.GiftaleAppleSandbox\.redeem\(x\.id,request,owner\)/);
  assert.doesNotMatch(read(build.sourceStore).match(/async function storeRedeemSeries\(\)\{[\s\S]*?\n\}\nfunction storeMembershipUseTheme/)[0],/storeStripe(?:Dev|Call)/);
  assert.match(read(build.sourceGame),/v2DevKey\('rpg-theme-'\+k\)/);
  assert.match(read(build.sourceStore),/v2DevKey\('rpg-theme-world'\)/);
  assert.match(read('apple-sandbox-panel.mjs'),/await storeRefresh\(true\)/);
 }else assert.doesNotMatch(read(build.sourceStore),/return window.GiftaleAppleSandbox.summary/);
 const native=readFileSync(join(__dirname,'../ios/App/App/GiftaleStoreKitPlugin.swift'),'utf8');
 assert.match(native,/app.environment == \.sandbox/);
 assert.match(native,/t.environment == \.sandbox/);
 assert.match(native,/try await requireSandbox\(\)/);
 assert.match(native,/Bundle.main.bundleIdentifier == "games.giftale.app"/);
});

test('chapter 6 and sparring package local battle frames and disable frame networking',()=>{
 const html=read('index.html');
 assert.match(html,/frame-src 'self'/);
 for(const file of ['territory/chapter6.js','territory/story-integration.js','territory/training.js','territory/wiring.js','territory/rule-guide.js','territory/npc-practice.js','chapter6-battle/engine.js'])assert.equal(html.split(file).length,2,file);
 for(const folder of ['chapter6-battle','sparring']){
  const frame=read(folder+'/index.html');
  assert.match(frame,/connect-src 'none'/);
  assert.doesNotMatch(frame,/GiftaleDevSeed|territory-qa|dev-fixture/);
  for(const [,path] of frame.matchAll(/(?:src|href)="([^"]+\.(?:js|css))(?:\?[^"]*)?"/g)){
   assert.doesNotMatch(path,/^(?:[a-z]+:|\/)/i);assert.ok(existsSync(join(dir,folder,path)),path);
  }
 }
 assert.match(read('territory/rules.js'),/capacity:100,regenMs:360000/);
 assert.match(read('territory/npc-practice.js'),/C\.npcLevel, 45, 50/);
 assert.match(read('core/sparring-live-20261229-v1.js'),/info\.party\.teleportVersion!==1/);
 assert.equal(html.includes('territory/live.js'),build.cloud);
 assert.equal(html.includes('territory/feedback.js'),build.cloud);
 assert.equal(existsSync(join(dir,'newyear')),false);
 assert.match(read('territory/story-integration.js'),/battleKey:ACCOUNT_SAVE_KEY\+':chapter6:'/);
 assert.match(read('territory/wiring.js'),/giftale_territory_stage1_join/);
 assert.doesNotMatch(html,/GiftaleDevSeed|territory-qa|dev-fixture/);
});


test('TestFlight feedback: Japanese help, awakening copy and application locale',()=>{
 const game=read(build.sourceGame),awake=read('ui/awake-journey-viewport-20261227-v1.js');
 assert.ok(game.includes("shop:['自分のキャラクターに着せる装備や装飾、拠点のデザインテーマ、月額パスの内容確認と購入ができます。','課金内容は本編の強さとは何も関係がありません。あくまで、見た目が変わるだけなので、キャラクターに愛着が出てきたら検討をお願いします。']"));
 assert.doesNotMatch(game,/購入の可否はショップの表示をご確認ください/);
 const plist=readFileSync(join(__dirname,'../ios/App/App/Info.plist'),'utf8');
 assert.match(plist,/<key>CFBundleDevelopmentRegion<\/key>\s*<string>ja<\/string>/);
 assert.match(plist,/<key>CFBundleLocalizations<\/key>\s*<array>\s*<string>ja<\/string>/);
 assert.match(awake,/新習得した魔法を確認する/);assert.match(awake,/discovery\.append\(name\+'属性に目覚めた'\)/);assert.doesNotMatch(awake,/魔法を確かめる/);
});

test('opt-in campaign v2 shares the configurable map and preserves native isolation',()=>{
 assert.equal(build.campaignV2,process.env.GIFTALE_IOS_CAMPAIGN_V2==='YES');
 if(!build.campaignV2)return;
 assert.equal(build.cloud,true);
 const live=read('territory/live.js'),story=read('territory/story-integration.js');
 assert.match(live,/giftale-territory-campaign-dev-v2/);
 assert.doesNotMatch(live,/giftale-territory-live-v1/);
 assert.match(live,/campaign_id:requestedCampaign/);
 assert.match(live,/R=baseR\.forState\(state\)/);
 assert.match(live,/publicWarFeed/);
 assert.match(story,/resultRanking/);
 assert.match(story,/GiftaleTerritoryNpcPractice\?\.entry/);
 assert.match(read('territory/rules.js'),/function validate\(d\)/);
 assert.match(read('chapter6-battle/engine.js'),/timeRuleVersion/);
 assert.match(read('storage/account.js'),new RegExp(build.appleSandbox?'giftale-ios-apple-sandbox-v1:':'giftale-ios-dev-cloud-v1:'));
 assert.match(read(build.sourceStore),/function storeStripeDev\(\)\{return false\}/);
});
