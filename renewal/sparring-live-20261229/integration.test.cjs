const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.argv[2],read=f=>fs.readFileSync(path.join(root,f),'utf8');
const h=read('index.html'),g=read('game-sparring-release-20261229-v1.js'),prior=read('game-raid-levels-20261229-v1.js');
assert.equal(g.replace('window.GiftaleGuildOnboarding?.schedule();',''),prior);
assert(h.includes('ui/guild-ranking-live-20261229-v1.js'));assert(h.includes('core/store-rewards-release-20261229-v1.js'));
assert(h.includes('core/sparring-live-20261229-v1.js'));assert(h.includes('ui/guild-onboarding.js'));
const ui=read('sparring/ui.js'),bridge=read('core/sparring-live-20261229-v1.js'),frame=read('sparring/index.html'),headers=read('_headers');
assert(!/GiftaleDev|dev-fixture|territory|陣地戦|localStorage|fixture/i.test(ui));
assert.match(ui,/!bridge\|\|!bridge.online/);
assert.match(ui,/GiftaleSparReplay.initial\(info.party,parties\[opponent\],info.seed\)/);
assert.match(ui,/OPPONENT/);assert.match(bridge,/giftaleCloudFlush\(\)/);
assert.match(bridge,/giftale-sparring-live-v1/);
assert.match(bridge,/function unlocked[\s\S]*?records\?\.\['demon-castle'\]/);
assert.match(headers,/X-Frame-Options: DENY/);
assert.match(headers,/\/sparring\/index.html\n  ! X-Frame-Options\n  X-Frame-Options: SAMEORIGIN/);
for(const m of frame.matchAll(/(?:src|href)="((?:\.\.\/)?[\w/-]+\.(?:js|css))\?v=([a-f0-9]+)"/g)){
 const file=m[1].startsWith('../')?m[1].slice(3):'sparring/'+m[1];
 const bytes=fs.readFileSync(path.join(root,file));assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex').slice(0,12),m[2],file);
}
for(const f of ['core/sparring-live-20261229-v1.js','sparring/ui.js','sparring/engine.js','sparring/replay.js','ui/guild-ranking-live-20261229-v1.js','ui/guild-onboarding.js','core/sparring-receipt-20261229-v1.js'])new vm.Script(read(f),{filename:f});
const unlock=bridge.slice(bridge.indexOf('function unlocked('),bridge.indexOf('function scene('));
const scope=vm.createContext({});vm.runInContext(unlock,scope);
assert(!scope.unlocked({records:{}},2));assert(!scope.unlocked({records:{'demon-castle':true}},1));
assert(scope.unlocked({records:{'demon-castle':{count:1}}},2));

assert(!bridge.includes('visitorMarkup'));assert(!ui.includes('visitorMarkup'));
const visit=ui.slice(ui.indexOf('function visit(){'),ui.indexOf('function attrLabel'));
const visitScope=vm.createContext({parties:[{level:4},{guild:'QA rival',theme:'abyss',level:5,chars:[{name:'A'},{name:'B'},{name:'C'}]}],opponent:1,starting:false,serverError:'',refreshRecord(){},themeKey:t=>t,esc:x=>String(x),portrait:()=>'/portrait',visitStats:()=>'<p>stats</p>',btn:(t,a,off)=>'<button data-action="'+a+'"'+(off?' disabled':'')+'>'+t+'</button>'});
vm.runInContext(visit,visitScope);
const view=visitScope.visit();
assert(view.includes('QA rival')&&view.includes('模擬戦する')&&view.includes('相手の詳細')&&view.includes('data-action="list"')&&view.includes('data-action="detail"'));
assert(!/undefined|onclick|giftaleHome\.|設定|ショップ/.test(view));
visitScope.starting=true;assert.match(visitScope.visit(),/data-action="start" disabled/);
visitScope.starting=false;visitScope.serverError='通信失敗';assert(visitScope.visit().includes('通信失敗'));

assert.equal(JSON.parse(read('release-version.json')).version,h.match(/name="giftale-release-version" content="([a-f0-9]+)"/)[1]);
console.log('PASS integrated render diff; existing game/auth/saves unchanged; real auth transport, server replay, 2-3 unlock, same-origin-only frame, no fixture/territory/offline settlement, script versions.');
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'visit-loading.test.cjs'),root],{stdio:'inherit'});
