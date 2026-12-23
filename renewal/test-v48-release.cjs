const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=process.argv[2];assert(root);
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const index=read('index.html'),game=read('game.js'),store=read('core/store.js'),release=read('core/release.js');
assert(index.includes('https://hyofjttopgcaroabclpt.supabase.co'));
assert(!index.includes('nzwlwmeqlpbqkkadvuua')&&!game.includes('nzwlwmeqlpbqkkadvuua'));
assert(index.includes('window.v2GoogleEnabled=location.origin==="https://giftale.games"'));
assert(!index.includes('新版テスト'));
assert(game.includes('const giftaleProduction=true'));
assert(read('storage/account.js').includes('const v2DevOrigin=false'));
assert(read('recovery.html').includes('const v2DevOrigin=false'));
assert(!fs.existsSync(path.join(root,'google-check.html')));
assert(!fs.existsSync(path.join(root,'perks-check.html')));
for (const f of ['journey.html','postman.html','worldtree.html','ui/reader.js'])assert(!fs.existsSync(path.join(root,f)),f);
assert(game.includes('const giftaleReading=false;'));
assert(!index.includes('ui/reader.js'));
assert(!release.includes('story=1'));
assert(!read('ui/awake-journey.js').includes('story=1'));
assert.equal(vm.runInNewContext(store.match(/^function storeStripeDev\(\).*$/m)[0]+';storeStripeDev()'),false);
assert(store.includes('月額パスは販売開始までお待ちください'));
assert(store.includes("join.hidden=true;status.textContent='販売開始までお待ちください。'"));
assert(release.includes("function giftaleShareUrl(){return 'https://giftale.games/'}"));
assert(release.includes('function giftaleBetaProduction(){ return false }')); // Not the legacy beta.
assert(release.includes('giftaleHosted()&&giftaleBetaAccepted()'));
assert(read('core/ga4.js').includes("PROD=location.origin==='https://giftale.games'"));
const guard=index.match(/<script>(if\(location\.origin!==[\s\S]+?)<\/script>/)[1];
function run(search,flow,tab,origin='https://giftale.games'){
 let redirect=null,scrub=false;
 const ctx={location:{origin,search,hash:'',pathname:'/',replace:x=>redirect=x},localStorage:{getItem:()=>JSON.stringify(flow)},sessionStorage:{getItem:()=>tab},history:{replaceState:()=>scrub=true}};
 try{vm.runInNewContext(guard,ctx)}catch(e){}
 return {redirect,scrub};
}
assert.deepEqual(run('?code=old',null,null),{redirect:'/beta-rescue/?interrupted=1',scrub:true});
assert.deepEqual(run('?code=new',{mode:'switch',transfer:true,tab:'a'},'a'),{redirect:null,scrub:false});
assert.deepEqual(run('?code=new',{mode:'link',tab:'a'},'b'),{redirect:'/beta-rescue/?interrupted=1',scrub:true});
assert.deepEqual(run('?code=old',null,null,'https://example.org'),{redirect:'https://giftale.games/',scrub:false});
if(process.env.FULL_RELEASE==='1'){
 assert(!fs.existsSync(path.join(root,'NOT-FOR-DEPLOYMENT.txt')));
 assert(fs.existsSync(path.join(root,'beta-rescue/play/index.html')));
 assert(fs.existsSync(path.join(root,'beta-rescue/local/index.html')));
 assert(fs.existsSync(path.join(root,'contact.html')));
 assert(fs.existsSync(path.join(root,'analytics-info.html')));
 assert(!read('beta-rescue/index.html').includes('<div class="test">'));
}
console.log('V48 RELEASE CHECKS OK');
