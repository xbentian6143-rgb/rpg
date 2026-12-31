// Normal story progression uses the actual controller, save owner and battle
// settlement; development scene review is never permitted to unlock territory.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(process.argv[2]||'dist');

// Regression: run the generated theme settings markup with the actual paid
// entitlement gate. Compare all paid themes, including Abyss, for every state.
{
 const html=fs.readFileSync(dir+'/index.html','utf8');
 const game=fs.readFileSync(path.join(dir,html.match(/<script id="giftale-game-script" src="([^?]+)\?/)[1]),'utf8');
 const storePath=html.match(/<script src="(core\/store-[^"?]+)\?v=[^"]+"><\/script>/)[1];
 const code=fs.readFileSync(path.join(dir,storePath),'utf8');
 const extract=(source,starts)=>{const line=source.split('\n').find(s=>s.startsWith(starts));assert(line,starts);return line};
 let owned=new Set(),membershipActive=false,selected='classic';
 const ctx=vm.createContext({storeOwn:k=>owned.has(k),storeMembershipActive:()=>membershipActive,giftaleTheme:()=>selected,giftaleHome:{roomBackground:v=>v+'.webp'},esc:String,btn:()=>''});
 vm.runInContext(['const giftaleWorldThemes=','const membershipThemes=','function storeThemePermanent(','function storeThemeAllowed('].map(s=>extract(code,s)).join('\n')+'\n'+extract(game,'function giftaleThemePage('),ctx);
 function label(v){const markup=vm.runInContext('giftaleThemePage()',ctx);const item=markup.split('</button>').find(s=>s.includes('data-swatch="'+v+'"'));assert(item,v);return item.match(/<small>([^<]*)<\/small>$/)[1]}
 const paid=vm.runInContext('giftaleWorldThemes.map(x=>x[0]).filter(x=>x!=="classic")',ctx);
 selected='';assert.equal(label('classic'),'無料');
 for(const v of paid){assert.equal(label(v),'🔒 ショップへ',v);owned=new Set(['theme-'+v]);assert.equal(label(v),'入手済み',v);owned.clear()}
 membershipActive=true;for(const v of paid)assert.equal(label(v),'会員特典',v);
 owned.add('theme-abyss');assert.equal(label('abyss'),'入手済み');selected='abyss';assert.equal(label('abyss'),'使用中');
 console.log('PASS theme settings: standard free; all paid themes including Abyss use locked, owned, membership and current labels');
}

const R=require(dir+'/territory/rules.js'),T=require(dir+'/territory/chapter6.js'),NPC=require(dir+'/territory/npc.js'),E=require(dir+'/chapter6-battle/engine.js');
const storage=new Map(),localStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null,removeItem:k=>storage.delete(k)};
const element=()=>({open:false,innerHTML:'',className:'',style:{},classList:{remove(){},add(){},toggle(){}},addEventListener(){},setAttribute(){},append(){},querySelector(){return null},showModal(){this.open=true},close(){this.open=false},remove(){}});
const owner={level:27,records:{'world-tree':{level:27,turn:23}},xp:12345,deck:['a'],learningDeck:['a'],guildName:'本物の旅団',entitlements:{cosmetics:['original']},unrelated:{gp:100}};
const account={activeCharacterId:'real-character',characters:{'real-character':{progress:owner}}};
let savedText='',saves=0,party,screen='dungeon',membership={homeSide:'A',side:'A',qualified:false,revision:1},error=null;
const world={console,URL,Date,Math,Promise,localStorage,sessionStorage:localStorage,crypto:{getRandomValues:a=>{a[0]=123;return a}},avatarData:()=>({}),avatarSVG:()=>'<svg/>',document:{createElement:element,body:{append(){}},getElementById:()=>({scrollIntoView(){}})},location:{href:'https://example.test/territory-qa/'},setTimeout:fn=>setImmediate(fn),setInterval:()=>0,requestAnimationFrame:fn=>fn(),p:owner,accountSave:account,ACCOUNT_SAVE_KEY:'adventure-test',screen,endgameTab:'story',go:async s=>{world.screen=s},save:()=>{saves++;savedText=JSON.stringify(world.accountSave)},giftaleDialog:{notice:m=>{error=m}},render(){},giftaleDungeonCard:(record,available,body)=>'<article data-cleared="'+!!record+'" data-available="'+!!available+'">'+body+'</article>',btn:(label,cmd,disabled)=>'<button '+(disabled?'disabled ':'')+'onclick="'+cmd+'">'+label+'</button>',GiftaleTerritoryRules:R,GiftaleChapter6:T,GiftaleTerritoryNPC:NPC,GiftaleSpar:E,GiftaleChapter6Party:()=>party,GiftaleStage1Membership:{storyOptions:async()=>({homeSide:membership.homeSide,reserve:membership.side===null}),current:()=>membership,confirmQualification:async()=>{membership.qualified=true;return membership}},GiftaleSparring:{},addEventListener(){}};
world.window=world;
vm.createContext(world);
party=NPC.create({seed:101,fort:'tutorial',name:'本物の旅団',level:50,portrait:()=>'<svg/>'});party.level=27;
vm.runInContext(fs.readFileSync(dir+'/territory/story-integration.js','utf8'),world);
const S=world.GiftaleChapter6Story, controller=fs.readFileSync(dir+'/territory/training.js','utf8').replace(/\}\)\(\);\s*$/, `window.test={html:()=>dialog?.innerHTML||'',state:()=>state,closed:()=>!dialog,own:()=>own(),click(a){click({target:{closest:()=>({dataset:{tw:a},disabled:false})}})},select(n){click({target:{closest:()=>({dataset:{twNode:n},disabled:false})}})},battle:()=>battleData,frameKind:()=>frameKind,defense:()=>tutorialDefense(),settle(){settle(battleData.id,{result:'win',units:battleData.own.chars.map(c=>({team:0,health:c.hp,maxHP:c.hp,mana:c.mp})).concat([1,2,3].map(()=>({team:1,health:0})))})}};})();`);
vm.runInContext(controller,world);
const api=world.GiftaleChapter6Training,test=world.test,unrelated=JSON.stringify(owner);
const firstDone=owner.records['world-tree'];delete owner.records['world-tree'];assert(!S.status(owner).available);assert.equal(S.access(owner,1),'locked');assert.match(S.section(owner),/第5章クリアで解放/);api.openStory(1);assert(test.closed());owner.records['world-tree']=firstDone;
assert.equal(S.access(owner,1),'start');assert.equal(S.access(owner,2),'locked');assert(!S.status(owner).unlocked);
assert.match(S.section(owner),/第6章：故郷の旗/);assert.match(S.section(owner),/6-1　故郷からの便り/);
(async()=>{
 await api.openStory(2);assert(test.closed());await api.openStory(1);assert.match(test.html(),/故郷セレディア王国/);assert(!test.html().includes('場面確認'));assert.equal(test.own().level,27);assert.equal(test.own().guild,'本物の旅団');
 assert.equal(S.read(owner).chapter,'letter');test.click('tutorial-leave');assert(test.closed());assert.equal(world.endgameTab,'story');
 await api.openStory(1);test.click('tutorial-accept');assert.equal(S.read(owner).chapter,'briefing');test.click('tutorial-leave');
 // Reload the adventure account from its normal save, rather than QA-local state.
 world.accountSave=JSON.parse(savedText);world.p=world.accountSave.characters['real-character'].progress;
 assert.equal(S.access(world.p,1),'resume');await api.openStory(1);assert.match(test.html(),/将軍との面会/);
 test.click('tutorial-training');test.select('first');test.click('tutorial-attack');assert.equal(test.frameKind(),'attack');assert.equal(test.battle().own.level,27);test.settle();
 assert.match(test.html(),/防衛陣地を1つ突破/);assert.equal(S.status(world.p).clears,1);assert(!S.status(world.p).unlocked);test.click('tutorial-capture-next');assert(test.closed());assert.equal(S.access(world.p,1),'review');assert.equal(S.access(world.p,2),'start');
 const before=JSON.stringify(world.p);await api.openStory(1);assert.match(test.html(),/場面確認中/);test.click('tutorial-accept');test.click('tutorial-review-menu');assert.match(test.html(),/回想/);assert(!test.html().includes('本陣との戦闘'));test.click('tutorial-review-return');assert(test.closed());assert.equal(JSON.stringify(world.p),before);
 await api.openStory(2);assert.match(test.html(),/見えない守備隊/);test.select('second');test.click('tutorial-attack');test.settle();assert.equal(test.frameKind(),'between');world.GiftaleTerritoryBattle.chain();assert.equal(test.frameKind(),'attack');test.settle();
 assert.match(test.html(),/砦の占領成功/);assert.equal(S.status(world.p).clears,2);test.click('tutorial-capture-next');assert(test.closed());assert.equal(S.access(world.p,3),'start');assert(!S.status(world.p).unlocked);
 await api.openStory(3);assert.match(test.html(),/占領した砦を守れ/);test.select('second');test.click('tutorial-deploy');await test.defense();assert.match(test.html(),/防衛成功/);test.click('tutorial-prepare');
 test.select('base');test.click('tutorial-attack');for(let i=0;i<3;i++){if(i)world.GiftaleTerritoryBattle.chain();test.settle()}
 assert.equal(S.read(world.p).chapter,'done');assert(S.status(world.p).unlocked);assert.equal(S.status(world.p).clears,3);assert.match(test.html(),/領地戦 解放/);assert.match(test.html(),/これで訓練は終わりだ/);assert(!test.html().includes('今回の戦いは終わりだ'));assert.match(test.html(),/領地戦へ/);test.click('tutorial-territory');assert(test.closed());assert.equal(world.endgameTab,'territory');
 assert.match(S.waiting(world.p),/出兵待ち/);assert(!S.campaign);assert(!api.openCampaign);assert.match(S.waiting(world.p),/所属：セレディア王国/);assert.match(S.waiting(world.p),/累積武勲/);assert(!S.waiting(world.p).includes('検証旅団'));
 const final=JSON.parse(JSON.stringify(world.p));delete final[S.field];assert.deepEqual(final,JSON.parse(unrelated));assert.equal(S.read(world.p).stats.trainee.merit,0);
 assert(!storage.has('giftale-territory-local-qa-v1:chapter6-v1:local'),'normal chapter never alters QA progress');
 membership={...membership,side:null};assert.match(S.waiting(world.p),/配属待ち/);membership={...membership,side:'B'};assert.match(S.waiting(world.p),/ヴァルグレア帝国/);assert.equal(S.status(world.p).homeSide,'A');
 assert.equal(error,null);
 console.log('PASS: production-only training opens after server assignment, progress/reload/isolated review, all three chapters, deployment/defense/chain, waiting only, unchanged original save');
})().catch(e=>{console.error(e);process.exitCode=1});
