'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');const root=process.argv[2];const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const js=read('ui/x-browser-guide-20261227-v2.js'),css=read('ui/x-browser-guide-20261227-v2.css'),game=read('game-tutorial-20261227-v1.js'),index=read('index.html');
const ctx=vm.createContext({URL,URLSearchParams});
vm.runInContext(js+'\nglobalThis.api=giftaleXBrowser;',ctx);
const {isXInApp,isXSource,classifyBrowser,layoutReason,viewportMetrics,mountTitle}=ctx.api;
const ios='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const safari=ios+' Version/18.0 Safari/604.1',chromeIOS=ios+' CriOS/131.0 Safari/604.1';
const android='Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36';
const chrome='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.81 Mobile Safari/537.36';
const href='https://giftale.games/?utm_source=x&utm_medium=cpc&utm_campaign=ad-pay&twclid=abc';
for(const ua of [safari,chromeIOS,chrome,'Desktop Chrome'])assert.equal(isXInApp({ua,href,referrer:'https://t.co/abc'}),false,ua);
assert.equal(isXInApp({ua:ios+' Twitter for iPhone/10.80',href:'https://giftale.games/'}),true);
assert.equal(isXInApp({ua:ios,href}),true);
assert.equal(isXInApp({ua:ios,href:'https://giftale.games/',referrer:'https://t.co/abc'}),true);
assert.equal(isXInApp({ua:ios,href:'https://giftale.games/'}),false);
assert.equal(isXInApp({ua:android,href}),true);
assert.equal(isXInApp({ua:android,href:'https://giftale.games/'}),false);
assert.equal(isXInApp({ua:chrome+' TwitterAndroid/12.28.0',href:'https://giftale.games/'}),true);
assert.equal(isXSource({href:'https://giftale.games/?utm_source=twitter'}),true);
assert.equal(isXSource({href:'https://giftale.games/?twclid=abc'}),true);
assert.equal(isXSource({href:'https://giftale.games/',referrer:'https://x.com/post'}),true);
assert.equal(isXSource({href:'https://giftale.games/',referrer:'https://x.com.evil.test/'}),false);
for(const ua of [safari,chromeIOS,chrome]){
 assert.equal(classifyBrowser({ua,href}),'other_browser');
 assert.equal(layoutReason({ua,href,width:390},700),'x_source_mobile');
}
assert.equal(layoutReason({ua:'Desktop Chrome',href,width:1200},700),'normal');
assert.equal(layoutReason({ua:safari,href,width:390,standalone:true},700),'normal');
assert.equal(layoutReason({ua:safari,href:'https://giftale.games/',width:390},580),'short_viewport');
assert.equal(layoutReason({ua:safari,href:'https://giftale.games/',width:390},720),'normal');
assert.equal(classifyBrowser({ua:android,href:'https://giftale.games/'}),'unknown_webview');
assert.equal(isXInApp({ua:ios,href,standalone:true}),false);
assert.equal(mountTitle(),false,'cached callers cannot open a dialog');
const m=v=>JSON.parse(JSON.stringify(viewportMetrics(v)));
assert.deepEqual(m({layoutHeight:650,innerHeight:650,visualHeight:650}),{avoid:75,usable:575},'unreported overlay reserve');
assert.deepEqual(m({layoutHeight:650,innerHeight:650,visualHeight:530}),{avoid:120,usable:530},'measured overlap not double counted');
assert.deepEqual(m({layoutHeight:650,innerHeight:540,visualHeight:540}),{avoid:110,usable:540},'innerHeight shrink');
assert.deepEqual(m({layoutHeight:650,innerHeight:650,visualHeight:300,scale:2}),{avoid:75,usable:575},'pinch zoom not destructive');
assert.deepEqual(m({layoutHeight:320,innerHeight:320,visualHeight:320}),{avoid:56,usable:264},'short rotated screen');
function boot(ua,url,referrer='',standalone=false,width=390,height=650,screen){
 const loc=new URL(url),props={},root={dataset:{},clientWidth:width,clientHeight:height,style:{setProperty(k,v){props[k]=v}}};let listeners=0;
 const nav={getBoundingClientRect(){return{height:70}}};
 const sandbox=vm.createContext({URL,URLSearchParams,location:loc,navigator:{userAgent:ua,standalone},window:{innerWidth:width,innerHeight:height,visualViewport:{width,height,scale:1,offsetTop:0,addEventListener(){listeners++}},addEventListener(){listeners++},matchMedia(){return {matches:false}}},document:{referrer,documentElement:root,body:screen?{dataset:{screen},hasAttribute(){return true}}:undefined,querySelector(s){return s==='#nav'?nav:s.includes('giftale-dev-build')?{}:null}}});
 vm.runInContext(js+'\nglobalThis.api=giftaleXBrowser;',sandbox);
 return {root,props,listeners,api:sandbox.api};
}
for(const ua of [safari,chromeIOS,chrome]){
 const b=boot(ua,href+'&x_browser_preview=1');
 assert.equal(b.root.dataset.giftaleXBrowser,'1');
 assert.equal(b.root.dataset.giftaleXConfirmed,undefined);
 assert.equal(b.root.dataset.giftaleLayoutReason,'x_source_mobile');
 assert.equal(b.api.browserContext(),'other_browser');
 assert.equal(b.api.active(),false,'No Safari/Chrome recommendation for source-only fallback');
 assert.equal(b.props['--giftale-x-usable-height'],'575px');
 assert.equal(b.api.telemetry().compact_layout,'yes');
}
for(const screen of ['home','shop']){
 const b=boot(safari,href,'',false,390,580,screen);
 assert.equal(b.root.dataset.giftaleXBrowser,undefined);
 assert.equal(b.api.active(),false);
 assert.equal(b.api.telemetry().compact_layout,'no');
}
const desktop=boot('Desktop Chrome',href+'&x_browser_preview=1','',false,1200,800);
assert.equal(desktop.root.dataset.giftaleXBrowser,undefined);
assert.equal(desktop.root.dataset.giftaleLayoutReason,'normal');
const short=boot(safari,'https://giftale.games/','',false,390,580);
assert.equal(short.root.dataset.giftaleLayoutReason,'short_viewport');
assert.equal(short.props['--giftale-x-avoid-bottom'],'0px');
assert.equal(short.props['--giftale-x-usable-height'],'580px');
assert.equal(short.api.telemetry().x_source,'no');
assert.equal(short.api.active(),false);
const normal=boot(safari,'https://giftale.games/','',false,390,720);
assert.equal(normal.root.dataset.giftaleXBrowser,undefined);
assert.equal(normal.props['--giftale-x-usable-height'],'720px');
assert.equal(normal.api.telemetry().compact_layout,'no');
const active=boot(ios,href);assert.equal(active.root.dataset.giftaleXBrowser,'1');assert.equal(active.root.dataset.giftaleXConfirmed,'1');assert.equal(active.props['--giftale-x-avoid-bottom'],'75px');assert.equal(active.props['--giftale-x-usable-height'],'575px');assert.equal(active.props['--giftale-x-nav-height'],undefined);
assert.equal(boot(safari,'https://giftale-v2-check.poeticanvil18.chatgpt.site/?x_browser_preview=1').root.dataset.giftaleXBrowser,'1');
assert.doesNotMatch(game,/giftaleXBrowser\.mountTitle/);
assert.doesNotMatch(js,/createElement\(|showModal\(|localStorage|sessionStorage|location\.replace|giftaleCloud|supabase|storeCheckout/);
assert.doesNotMatch(js,/ブラウザで冒険を始めよう|このままプレイする/);

assert.match(css,/data-giftale-x-confirmed/);
assert.match(css,/data-screen=battle/);
assert.doesNotMatch(css,/data-screen=home|data-screen=shop/);
assert.match(css,/overflow-y:auto!important/);
assert.match(game,/const scroll=xShell\?app:/);
assert.ok(index.includes('ui/x-browser-guide-20261227-v2.css?v=')&&index.includes('ui/x-browser-guide-20261227-v2.js?v='));
assert.ok(!index.includes('ui/home-layout'));
assert.match(read('ui/x-viewport-safe-20261227-v1.css'),/html body\[data-screen=battle\] dialog\.aw-film\[open\]/);
assert.match(read('ui/x-viewport-safe-20261227-v1.css'),/grid-template-rows:minmax\(0,1fr\) auto/);
assert.deepEqual(m({layoutHeight:650,innerHeight:650,visualHeight:530,reserveX:false}),{avoid:120,usable:530});
assert.deepEqual(m({layoutHeight:650,innerHeight:650,visualHeight:650,reserveX:false}),{avoid:0,usable:650});
const awake=read('ui/awake-journey-viewport-20261227-v1.js');
assert.match(awake,/body.boss&&!body.replay/);
assert.match(awake,/giftaleXBrowser.checkAwakening/);
const version=JSON.parse(read('release-version.json')).version;
const crypto=require('node:crypto');
for(const file of ['index.html','notice-check-20261225-v3.html']){
 const html=read(file);
 assert.equal(html.match(/name="giftale-release-version" content="([^"]+)"/)[1],version);
 for(const asset of ['ui/x-browser-guide-20261227-v2.js','ui/x-browser-guide-20261227-v2.css','ui/early-x-layout-20261227-v2.css','core/ga4-viewport-20261227-v1.js','ui/awake-journey-viewport-20261227-v1.js','ui/x-viewport-safe-20261227-v1.css'])assert.ok(html.includes(asset+'?v='+crypto.createHash('sha256').update(read(asset)).digest('hex').slice(0,12)),asset);
}
console.log('Production viewport layout, legacy UI guard, browser classification and version checks passed.');
{
const prod=read('core/ga4-viewport-20261227-v1.js');
const dev=prod;
function boot(source,consent,href='https://giftale.games/'){
 const events=[],scripts=[];
 const window={addEventListener(){},gtag(...args){events.push(args)}};
 const document={readyState:'complete',referrer:'',head:{append(s){scripts.push(s)}},createElement(){return{}},getElementById(){return null}};
 const context=vm.createContext({window,document,URL,URLSearchParams,location:new URL(href),localStorage:{getItem(){return consent}},giftaleXBrowser:{telemetry(){return{browser_context:'other_browser',x_source:'yes',compact_layout:'yes',layout_reason:'x_source_mobile',viewport_height_band:'550_649',safe_height_band:'450_549',viewport_width_band:'360_399'}}}});
 vm.runInContext(source,context);
 return {events,scripts,window};
}
for(const [source,consent,href] of [[prod,'yes','https://dev.giftale.games/'],[prod,'no','https://giftale.games/'],[prod,null,'https://giftale.games/'],[prod,'yes','https://giftale.games/?code=private']]){
 const b=boot(source,consent,href);
 assert.equal(b.window.giftaleGAViewportEvent('heartbeat','outside_safe_viewport'),false);
 assert.equal(b.events.length,0);assert.equal(b.scripts.length,0);
}
const b=boot(prod,'yes','https://giftale.games/?utm_source=x&utm_medium=cpc&utm_campaign=ad-pay');
assert.equal(b.window.giftaleGAViewportEvent('heartbeat','outside_safe_viewport'),true);
assert.equal(b.window.giftaleGAViewportEvent('heartbeat','outside_safe_viewport'),true);
assert.equal(b.window.giftaleGAViewportEvent('heartbeat','in_safe_viewport'),true);
assert.equal(b.window.giftaleGAViewportEvent('unsafe arbitrary text','in_safe_viewport'),false);
assert.equal(b.window.giftaleGAViewportEvent('heartbeat','private data'),false);
const events=b.events.filter(e=>e[0]==='event'&&e[1]==='tutorial_viewport_check');
assert.equal(events.length,2);
assert.equal(events[0][2].browser_context,'other_browser');
assert.equal(events[0][2].x_source,'yes');
assert.equal(events[0][2].compact_layout,'yes');
assert.equal(events[0][2].tutorial_step,'awakening_heartbeat');
assert.equal(events[0][2].button_visibility,'outside_safe_viewport');
assert.equal(events[0][2].safe_height_band,'450_549');
assert.equal(events[0][2].user_agent,undefined);
assert.equal(b.scripts.length,1);
assert.equal(new URL(events[0][2].page_location).searchParams.get('utm_campaign'),'ad-pay');
console.log('GA viewport checks: consent gate, development suppression, invalid URL rejection, enum-only values and deduplication passed.');

}
