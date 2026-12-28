const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const get = name => fs.readFileSync(path.join(root,name),'utf8');
test('iOS and Android keep distinct preview IDs, local assets, and no configured remote URL', () => {
  for (const platform of ['ios','android']) {
    const context = { module:{exports:{}},process:{argv:['cap','sync',platform]} };
    vm.runInNewContext(get('capacitor.config.js'),context);
    const c = context.module.exports;
    assert.equal(c.appId,platform==='ios'?'games.giftale.ios.releasepreview':'games.giftale.android.preview');
    assert.equal(c.webDir,platform==='ios'?'www-ios':'www');
    assert.equal(c.server.hostname,'localhost');
    assert.equal(c.server.url,undefined);
    assert.equal(c.server.allowNavigation.length,0);
  }
  assert.match(get('ios/App/App.xcodeproj/project.pbxproj'),/PRODUCT_BUNDLE_IDENTIFIER = games\.giftale\.ios\.releasepreview;/);
  assert.match(get('android/app/build.gradle'),/applicationId "games\.giftale\.android\.preview"/);
  assert.match(get('android/app/src/main/AndroidManifest.xml'),/android:name="android\.permission\.INTERNET" tools:node="remove"/);
});
test('every packaged page blocks network and includes the local navigation guard', () => {
  for (const name of ['index.html','beta-info.html','recovery.html']) {
    const page = get('www/'+name);
    assert.match(page,/connect-src 'none'/);
    assert.match(page,/form-action 'none'/);
    assert.match(page,/<script src="mobile-preview\.js"><\/script>/);
    for (const [,src] of page.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)) {
      assert.doesNotMatch(src,/^(?:[a-z]+:|\/)/i);
      assert.ok(fs.existsSync(path.join(root,'www',src.split('?')[0])));
    }
  }
  assert.match(get('www/game.js'),/const giftaleSupabaseUrl='';/);
  assert.match(get('www/game.js'),/const giftaleProduction=false;/);
  assert.match(get('www/game.js'),/async function giftaleCloudInit\(force=false\)\{return;/);
  assert.match(get('www/core/release.js'),/function giftaleHosted\(\)\{return false/);
});
test('both platform previews refuse popups, external links and forms without denying local links', () => {
  for (const platform of ['ios','android']) {
    const handlers={};const dHandlers={};const messages=[];
    const location = new URL(platform==='ios'?'capacitor://localhost/':'https://localhost/');
    const document = { addEventListener:(type,fn)=>dHandlers[type]=fn,
      createElement:()=>({setAttribute(){},style:{}}),
      body:{prepend:el=>messages.push(el.textContent)} };
    const window = {Capacitor:{getPlatform:()=>platform},addEventListener:(type,fn)=>handlers[type]=fn};
    vm.runInNewContext(get('www/mobile-preview.js'),{window,document,location,URL,alert:m=>messages.push(m)});
    assert.equal(window.open('https://checkout.stripe.com/'),null);
    let stopped=0;
    function event(href){return {target:{closest:()=>({href})},preventDefault(){stopped++},stopImmediatePropagation(){stopped++}}}
    dHandlers.click(event('https://checkout.stripe.com/'));assert.equal(stopped,2);
    dHandlers.click(event(new URL('recovery.html',location).href));assert.equal(stopped,2);
    dHandlers.submit(event(''));assert.equal(stopped,4);
    handlers.DOMContentLoaded();
    assert.match(messages.at(-1), platform==='ios'?/iPhone 検証版/:/Android 検証版/);
    assert.match(messages.at(-1),/購入不可/);
  }
});
