'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.argv[2];assert(root);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const guide=read('ui/x-browser-guide.js'),css=read('ui/x-browser-guide.css'),index=read('index.html'),game=read('game.js');
const sandbox=vm.createContext({URL,URLSearchParams});
vm.runInContext(guide+'\nglobalThis.api=giftaleXBrowser;',sandbox);
const {isXInApp,handoffUrl,hasSensitiveReturn,chromeIntent}=sandbox.api;
const safari='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const wk='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const chromeIOS=wk+' CriOS/131.0.6778.81 Mobile/15E148 Safari/604.1';
const android='Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36';
const chrome='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36';
const href='https://giftale.games/?v=20261226&utm_source=x&utm_medium=social&utm_campaign=official&utm_content=date-20261225&twclid=abc';
for(const ua of [safari,chrome,chromeIOS,'Desktop Chrome']) assert.equal(isXInApp({ua,href,referrer:'https://t.co/abc'}),false);
assert.equal(isXInApp({ua:wk+' Twitter for iPhone/10.80',href:'https://giftale.games/'}),true);
assert.equal(isXInApp({ua:wk,href}),true);
assert.equal(isXInApp({ua:wk,href:'https://giftale.games/',referrer:'https://t.co/abc'}),true);
assert.equal(isXInApp({ua:wk,href:'https://giftale.games/?utm_source=other'}),false);
assert.equal(isXInApp({ua:android,href}),true);
assert.equal(isXInApp({ua:android,href:'https://giftale.games/'}),false);
assert.equal(isXInApp({ua:wk,href,standalone:true}),false);
assert.equal(handoffUrl(href),href);
assert.equal(handoffUrl(href+'&code=secret&payment_intent=pi_123&x_browser_preview=1#access_token=secret'),href);
assert.equal(hasSensitiveReturn(href),false);
assert.equal(hasSensitiveReturn(href+'&code=abc'),true);
assert.equal(hasSensitiveReturn(href+'#refresh_token=abc'),true);
assert.match(chromeIntent(href),/^intent:\/\/giftale\.games\/\?v=20261226&.*#Intent;scheme=https;package=com\.android\.chrome;/);
assert.doesNotMatch(chromeIntent(href+'&code=secret'),/code=secret/);
// Exercise production detection itself (not merely the exported pure helper).
function boot(ua,url,referrer='https://t.co/abc',standalone=false){
 const loc=new URL(url);let cssWrites=0,listeners=0;
 const el={dataset:{},style:{setProperty(){cssWrites++}}};
 const ctx=vm.createContext({URL,URLSearchParams,location:loc,navigator:{userAgent:ua,standalone},window:{innerHeight:700,addEventListener(){listeners++},matchMedia(){return {matches:false}}},document:{referrer,documentElement:el,querySelector(s){return s.includes('giftale-dev-build')?{}:null}},sessionStorage:{getItem(){return null},setItem(){assert.fail('not dismissed') } }});
 vm.runInContext(guide+'\nglobalThis.api=giftaleXBrowser;',ctx);
 assert.equal(ctx.api.mountTitle(),false,'no title must never open dialog');
 return {active:el.dataset.giftaleXBrowser==='1',cssWrites,listeners};
}
for(const ua of [safari,chrome,chromeIOS,'Desktop Chrome']){
 assert.deepEqual(boot(ua,href+'&x_browser_preview=1'),{active:false,cssWrites:0,listeners:0},'production normal browser must stay unchanged even with dev query');
}
assert.equal(boot(wk,href).active,true);
assert.equal(boot(android,href).active,true);
assert.equal(boot(wk,href,'https://t.co/abc',true).active,false);
assert.match(game,/if\(introStep==='title'&&typeof giftaleXBrowser!=='undefined'\)giftaleXBrowser\.mountTitle/);
assert.match(index,/href="ui\/x-browser-guide\.css\?v=[a-f0-9]{12}"/);
assert.ok(index.indexOf('ui/x-browser-guide.js?v=')>=0&&index.indexOf('ui/x-browser-guide.js?v=')<index.indexOf('id="giftale-game-script"'));
assert.equal(read('game-onboarding-20261226-v1.js'),game);
assert.match(game,/const giftaleProduction=true/);
assert.match(index,/hyofjttopgcaroabclpt\.supabase\.co/);
assert.doesNotMatch(guide,/localStorage\.setItem|\bsave\(|giftaleCloud|supabase|storeCheckout/);
assert.match(guide,/sessionStorage\.setItem\(dismissKey,'1'\)/);
assert.match(guide,/このままプレイする/);
assert.match(guide,/Google連携/);
assert.match(css,/html\[data-giftale-x-browser\].*body\[data-screen="story"\]/);
assert.match(css,/dialog\.aw-film\[open\]/);
assert(!index.includes('giftale-dev-build')&&!fs.existsSync(path.join(root,'x-browser-check.html')));
console.log('X browser guide: native browser exclusion, attribution, OAuth guard, host-only detection, session dismissal and title integration passed.');
