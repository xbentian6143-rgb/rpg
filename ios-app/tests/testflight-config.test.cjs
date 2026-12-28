const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const root=join(__dirname,'..');
const config=(testflight,android)=>JSON.parse(execFileSync(process.execPath,['-e',`process.argv.push(${JSON.stringify(android?'android':'ios')});console.log(JSON.stringify(require('./capacitor.config.js')))`],{cwd:root,env:{...process.env,GIFTALE_IOS_TESTFLIGHT:testflight},encoding:'utf8'}));
test('actual Apple ID requires explicit iOS internal-test configuration; Android unchanged',()=>{
  assert.equal(config('','').appId,'games.giftale.ios.releasepreview');
  assert.equal(config('1','').appId,'games.giftale.app');
  assert.equal(config('1','').webDir,'www-ios');
  assert.equal(config('1',true).appId,'games.giftale.android.preview');
  assert.deepEqual(config('1','').server.allowNavigation,[]);
});
test('internal-only export has explicit upload gate and no StoreKit flag',()=>{
  const s=readFileSync(join(root,'scripts/testflight-build.sh'),'utf8');
  assert.match(s,/GIFTALE_AUTHORIZE_INTERNAL_UPLOAD/);
  assert.match(s,/testFlightInternalTestingOnly<\/key><true\/>/);
  assert.doesNotMatch(s,/GIFTALE_ENABLE_STOREKIT_SANDBOX/);
  assert.match(s,/unset GIFT_ASC_PRIVATE_KEY/);
});
test('native safe area is managed by one layout layer',()=>{
  assert.equal(config('1','').ios.contentInset,'never');
});

test('the device build guard matches the prepared, development-only iPhone snapshot before Xcode starts',()=>{
  const s=readFileSync(join(root,'scripts/testflight-build.sh'),'utf8');
  const manifest=JSON.parse(readFileSync(join(root,'www-ios/mobile-build.json'),'utf8'));
  const match=s.match(/b\.sourceRelease!=="([a-f0-9]{16})"/);
  assert.ok(match,'the build guard must pin the reviewed release');
  assert.equal(match[1],manifest.sourceRelease);
  assert.equal(manifest.cloud,true);assert.equal(manifest.cloudProject,'nzwlwmeqlpbqkkadvuua');
  assert.equal(manifest.billing,false);
  assert.match(s,/check_manifest "\$PWD\/www-ios\/mobile-build\.json"/);
  assert.match(s,/check_manifest "\$app\/public\/mobile-build\.json"/);
  assert.ok(s.indexOf('check_manifest "$PWD/www-ios/mobile-build.json"')<s.indexOf('xcodebuild "'));
});
