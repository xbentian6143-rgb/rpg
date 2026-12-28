const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync,readdirSync}=require('node:fs');
const {join}=require('node:path');
const dir=join(__dirname,'../www-ios');
const read=p=>readFileSync(join(dir,p),'utf8');
const build=JSON.parse(read('mobile-build.json'));
test('pinned release, latest overlay, iPhone preview only',()=>{
  assert.equal(build.sourceRelease,'c433a1dfe96bf4a8');
  assert.match(build.sourceGame,/game-home-20261228/);
  assert.match(build.sourceStore,/store-revival.*home-20261228/);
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
