const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2],host='https://giftale-v2-check.poeticanvil18.chatgpt.site';
const legacy=fs.readFileSync(root+'/google-check.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const gate=fs.readFileSync(root+'/index.html','utf8').match(/<script>(window\.v2GoogleEnabled=[^<]+)<\/script>/)[1];
assert.doesNotMatch(gate+legacy,/sessionStorage|localStorage|giftale-v2-google-test/);
for(const origin of [host,'https://giftale.games','https://beta.giftale.games','https://giftale-v2-check.example',host+'.example','http://'+host.slice(8)]){
 const nav=[],ctx=vm.createContext({window:{},location:{origin,replace:x=>nav.push(x)}});
 vm.runInContext(gate,ctx);
 assert.equal(ctx.window.v2GoogleEnabled,origin===host);
 vm.runInContext(legacy,ctx);
 assert.deepEqual(nav,origin===host?['./']:[]);
}
console.log('PASS: direct Google access on the exact development origin and old bookmark redirect');
