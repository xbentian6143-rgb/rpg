'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(require('node:path').join(process.argv[2],f),'utf8'),game=read('game.js'),journey=read('core/first-journey.js');
let queued=[],dialog=null,saved=0,settled=0;
const b={id:0,tutorial:true,floor:0,turn:0,phase:'move'};
const ctx=vm.createContext({screen:'battle',p:{giftaleIntro:'reveal'},b,guideOpen:false,guideQueue:queued,document:{querySelector:()=>dialog,body:{append(d){dialog=d}}},queueGuide:(title,body)=>queued.push([title,body]),esc:String,save(){saved++},showNextGuide(){settled++},giftaleWorkshopSpotlightSchedule(){}});
vm.runInContext(journey,ctx);
ctx.giftaleSlimeIntroGuide();
assert.equal(queued.length,1);assert.equal(queued[0][0],'スライムを魔法で倒そう！');
ctx.giftaleSlimeIntroGuide();assert.equal(queued.length,1);
const events={},next={},d={setAttribute(){},querySelector:()=>next,addEventListener:(name,fn)=>events[name]=fn,showModal(){this.open=true},close(){this.open=false;events.close()},remove(){dialog=null}};
const [title]=queued.shift();ctx.giftaleSlimeIntroDialog(d,title);assert(d.open);assert.match(d.innerHTML,/移動 → 魔法の選択 → 発動地点の選択の3段階/);assert.match(d.innerHTML,/次へ<\/button>/);assert.equal(ctx.guideOpen,true);assert.equal(ctx.p.guideSeen,undefined);
ctx.giftaleSlimeIntroGuide();assert.equal(queued.length,0);next.onclick();assert.equal(ctx.p.guideSeen.slimeBattleIntro,true);assert.equal(ctx.guideOpen,false);assert.equal(saved,1);assert.equal(settled,1);
ctx.giftaleSlimeIntroGuide();assert.equal(queued.length,0);
ctx.p={giftaleIntro:'reveal'};
for(const overrides of [{tutorial:false},{done:true},{busy:true},{turn:1},{phase:'magic'}]){ctx.b={...b,...overrides};ctx.giftaleSlimeIntroGuide();assert.equal(queued.length,0)}
ctx.b=b;ctx.p.introGuideV1={cast:true};ctx.giftaleSlimeIntroGuide();assert.equal(queued.length,0);
assert.match(game,/function startGiftaleTutorial\(\).*?screen='battle';render\(\);giftaleSlimeIntroGuide\(\)/);assert.match(journey,/function giftaleJourneyResume\(\)[\s\S]*?giftaleSlimeIntroGuide\(\)/);
console.log('Intro: modal before step one, explicit acknowledgement, resume and no duplicate.');
