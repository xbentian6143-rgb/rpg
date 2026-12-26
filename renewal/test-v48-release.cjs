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
assert(fs.existsSync(path.join(root,'tokushoho.html')));
if(process.env.GIFTALE_RELEASE_PAYMENTS==='live'){
 const guard=store.match(/^function storeStripeDev\(\).*$/m)[0]+';storeStripeDev()';
 const check=(origin,linked,available)=>vm.runInNewContext(guard,{location:{origin},window:{v2GoogleEnabled:true},giftaleCloudUser:'qa',giftaleLinkKnownUser:'qa',giftaleLinkKnownState:linked?'linked':'guest',storeAvailable:()=>available});
 assert.equal(check('https://giftale.games',true,true),true);
 assert.equal(check('https://giftale.games',false,true),false);
 assert.equal(check('https://example.org',true,true),false);
 assert.equal(check('https://giftale.games',true,false),false);
 assert(!/実際の支払いは発生しません|テスト購入|購入完了演出を確認（開発用）/.test(store));
 assert(store.includes('tokushoho.html'));
 assert(read('tokushoho.html').includes('500円です'));
}else{
 assert.equal(vm.runInNewContext(store.match(/^function storeStripeDev\(\).*$/m)[0]+';storeStripeDev()'),false);
 assert(store.includes('月額パスは販売開始までお待ちください'));
 assert(store.includes("join.hidden=true;status.textContent='販売開始までお待ちください。'"));
}
// Verify real share payloads and URL attribution without contacting any account or payment service.
const functionBefore=(code,start,end)=>code.slice(code.indexOf(start),code.indexOf(end,code.indexOf(start)+start.length));
// Use the complete helper declarations, sliced at the next top-level declaration.
const shareHelpers=release.match(/^function giftaleShareUrl\([\s\S]*?^}/m)[0]+'\n'+release.match(/^function giftaleShareContent\([\s\S]*?^}/m)[0];
const xIntent=release.match(/^function giftaleXIntent\([\s\S]*?^}/m)[0];
const payload=functionBefore(release,'function giftaleSharePayload(','async function giftaleShareSvgImage(');
const mage=functionBefore(read('ui/mage-card.js'),'function giftaleMageCard(','function giftaleMageFirstMarkup(');
const story=store.match(/^function storeStoryShare\(.*$/m)[0];
const beta=release.match(/^function giftaleBetaRecruitText\(.*$/m)[0];
const attribution=functionBefore(read('core/funnel.js'),'function parseXAttribution(','function readFirstTouch(');
let opened='',action=null;
const shareCtx=vm.createContext({URLSearchParams,encodeURIComponent,giftaleAchievementTheme:()=>null,avatarSVG:()=>'<svg/>',playerAvatar:()=>({}),giftaleSecondSpell:c=>c.learning.spells[1],giftaleIcons:{name:id=>id,color:()=>'',},learnName:s=>s.core,storeStoryImage:()=>true,storeInbox:[{}],storeStoryAction:(i,a)=>action=[i,a],window:{open:u=>opened=u}});
vm.runInContext([shareHelpers,xIntent,payload,mage,story,beta,attribution].join('\n'),shareCtx);
function verifySharedUrl(value,content){
 const url=new URL(value);
 assert.equal(url.origin,'https://giftale.games');
 assert.equal(url.pathname,'/');
 assert.deepEqual(Object.fromEntries(url.searchParams),{utm_source:'x',utm_medium:'social',utm_campaign:'player_share',utm_content:content});
 const parsed=vm.runInContext('parseXAttribution('+JSON.stringify(url.search)+')',shareCtx);
 assert.equal(parsed.utm_source,'x');assert.equal(parsed.utm_campaign,'player_share');assert.equal(parsed.utm_content,content);
}
const postUrl=text=>text.split('\n').at(-1);
for(const [title,card,content] of [['最初に目覚めた魔法',{},'first_magic'],['冒険者プロフィール',{},'profile'],['魔法習得',{kind:'magic'},'achievement'],['初回クリア',{kind:'milestone',name:'ソロ塔 20F踏破'},'milestone'],['第一部　物語クリア',{},'story_clear'],['初回踏破',{kind:'milestone',name:'物語クリア'},'story_clear']]){
 const data=shareCtx.giftaleSharePayload(title,card,'');
 verifySharedUrl(postUrl(data.text),content);
 const intent=new URL(shareCtx.giftaleXIntent(data));
 verifySharedUrl(intent.searchParams.get('url'),content);
 assert(!intent.searchParams.get('text').includes('https://giftale.games/'));
}
const card=shareCtx.giftaleMageCard({learning:{renewalPrimary:'fire',spells:[{level:1,core:'fire'},{level:2,core:'ice'}]}});
verifySharedUrl(postUrl(card.text),'talent_card');
verifySharedUrl(new URL(shareCtx.giftaleXIntent(card)).searchParams.get('url'),'talent_card');
assert(card.text.includes('#Giftale #ギフテイル'));
shareCtx.storeStoryShare(0);
assert.deepEqual(action,[0,'x_share']);assert.equal(new URL(opened).searchParams.get('hashtags'),'Giftale,ギフテイル,Giftaleクリア記念企画');
verifySharedUrl(new URL(opened).searchParams.get('url'),'clear_illustration');
verifySharedUrl(postUrl(shareCtx.giftaleBetaRecruitText()),'beta_recruit');
assert.equal(read('core/store-adventure-20261226-v1.js'),store);
assert.equal(read('game-adventure-20261226-v1.js'),game);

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

