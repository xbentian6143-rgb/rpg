'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const onboarding=fs.readFileSync(process.argv[2]+'/core/onboarding.js','utf8'),mage=fs.readFileSync(process.argv[2]+'/ui/mage-card-home-20261228-v1.js','utf8');
const pick=(src,a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
for(const filename of [process.argv[2]+'/game-home-20261228-v1.js']){
const game=fs.readFileSync(filename,'utf8');
const ctx=vm.createContext({p:{giftaleIntro:'done',records:{'grass-cave':true},learning:{spells:[{id:'new',core:'blast',level:3}],renewalSecondary:'blast'},learningDeck:['new'],memberId:'hero'},renewalOptions:()=>[{},{}],screen:'dungeon',b:{done:true},friendBusy:false,storeBusy:false,giftaleResetting:false,giftaleStoryLocked:()=>false,friendParty:null,learnBookCore:'all',learnBookMode:'all',learnBookQuery:'',endgameTab:'story',save(){},render(){},esc:String,
 giftaleEquipmentMember:()=>null,giftaleTowerUnlockMode:()=>null,giftaleStoryMilestoneMarkup:()=>'',document:{body:{append(){}}},guideOpen:false,showNextGuide(){},giftaleWorkshopDetailMark(){},giftaleWorkshopTrack(){},giftaleTalentPanel:()=>'',giftaleDiversityMarkup:()=>'',giftaleIcons:{icon:()=>''}});
vm.runInContext(onboarding+pick(game,'function giftaleWorkshopMark(','// Spotlight follows')+pick(game,'async function go(s)','function selectAttr')+pick(game,'function giftaleDungeonResultDialog(','function end(win)')+pick(mage,'function giftaleMageFirstMarkup(','function giftaleMageDialog('),ctx);
ctx.p.spellWorkshopV1=ctx.giftaleSpellWorkshopCreate(ctx.p);
assert(ctx.giftaleWorkshopNeedsNav(ctx.p));const r={workshop:true,name:'草原の洞窟',learned:[],turn:3,knockedOut:0,xp:10,start:2,end:3};ctx.p.returnMap={result:r};
const d={open:false,events:{},close(){this.open=false},setAttribute(){},addEventListener(){},showModal(){this.open=true},querySelector(sel){if(sel==='[data-result-close]')return {addEventListener:(evt,fn)=>this.events.close=fn};return null}};
ctx.giftaleDungeonResultDialog(d,'ダンジョンクリア！',r);assert(d.innerHTML.includes('data-result-close>閉じる'));assert(!d.innerHTML.includes('魔法書へ'));d.events.close();assert.equal(ctx.screen,'dungeon');assert.equal(ctx.p.returnMap.result,undefined);assert(ctx.giftaleWorkshopNeedsNav(ctx.p));
for(const s of ['home','shop','lab','dungeon']){ctx.go(s);assert.equal(ctx.screen,'dungeon');assert(ctx.giftaleWorkshopNeedsNav(ctx.p))}
ctx.giftaleWorkshopOpen();assert.equal(ctx.screen,'dungeon');assert(ctx.giftaleWorkshopNeedsNav(ctx.p));
ctx.go('book');assert.equal(ctx.screen,'dungeon','direct book navigation cannot skip member screen');
ctx.go('dex');assert.equal(ctx.screen,'dex');assert(ctx.giftaleWorkshopNeedsNav(ctx.p));assert(!ctx.p.spellWorkshopV1.viewed);
for(const s of ['home','shop','dungeon','lab']){ctx.go(s);assert.equal(ctx.screen,'dex');assert(ctx.giftaleWorkshopNeedsNav(ctx.p))}
ctx.giftaleWorkshopOpen();assert.equal(ctx.screen,'dex');assert(!ctx.p.spellWorkshopV1.viewed);
ctx.go('book');assert.equal(ctx.screen,'book');assert(!ctx.giftaleWorkshopNeedsNav(ctx.p));assert.equal(ctx.p.spellWorkshopV1.viewed,true);assert(!ctx.p.spellWorkshopV1.bookIntroSeen);
ctx.p.tutorialCompleteV2=true;assert(!ctx.giftaleWorkshopNeedsNav(ctx.p));
assert(game.includes("if(giftaleWorkshopNeedsNav(p)){if(screen!=='dex')screen='dungeon';endgameTab='story'}"));
assert(game.includes('[data-workshop-nav-magic]'));assert(game.includes("['dungeon','dex'].includes(screen)&&giftaleWorkshopNeedsNav(p)"));
assert(game.includes("if(screen==='dex'&&giftaleWorkshopNeedsNav(p))return;"));
assert(game.includes('#nav [data-workshop-nav-book]'));assert(game.includes("p.tutorialCompleteV2=true;p.workshopNextHintV1=true;")&&game.includes("giftaleTuneReturn='';screen='home';"));assert(mage.includes("reading?'冒険を続ける':'ホームへ'"));assert(game.includes('data-workshop-nav-inert'));
const markup=ctx.giftaleMageFirstMarkup({name:'土×爆発の魔法使い',mage:{elements:[{id:'earth',color:'gold',spell:'a'},{id:'blast',color:'red',spell:'b'}],portrait:''}},{},false);
assert(markup.includes('あなたの才能は、</span><strong class="mage-title">土×爆発の魔法使い'));
console.log(filename+': result -> dungeon -> member tab -> spellbook; no skip, book intro unchanged, completion gate preserved.');
}
