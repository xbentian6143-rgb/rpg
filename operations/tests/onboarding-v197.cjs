const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync('auto-learning/core/onboarding.js','utf8'),ctx);
const b={tutorial:true,phase:'move',turn:0,deck:['fire','water']},p={giftaleIntro:'reveal',records:{}};
const step=(valid=false)=>ctx.giftaleTutorialGuideStep(p,b,valid);
assert.equal(step(),'move');
b.phase='magic';assert.equal(step(true),'spell');
b.tutorialGuide={picked:true};assert.equal(step(true),'aim');
b.tutorialGuide.aimed=true;assert.equal(step(false),'aim');assert.equal(step(true),'cast');
b.tutorialGuide={picked:true,aimed:false};assert.equal(step(true),'aim'); // changing spell resets aim
b.phase='move';assert.equal(step(),'move'); // undo
b.busy=true;assert.equal(step(),null);b.busy=false;
b.tutorial=false;assert.equal(step(),null);b.tutorial=true;
p.introGuideV1={cast:true};assert.equal(step(),null);b.phase='magic';assert.equal(step(true),null);
p.giftaleIntro='done';const entry=screen=>ctx.giftaleIntroEntryStep(p,screen);
assert.equal(entry('home'),'explore');assert.equal(entry('dungeon'),'cave');assert.equal(entry('book'),null);
p.introGuideV1.dismissed=true;assert.equal(entry('home'),null);assert.equal(step(true),null);
p.introGuideV1.dismissed=false;
p.achievementStats={dungeons:{'grass-cave':{attempts:1}}};assert.equal(entry('home'),null);assert.equal(entry('dungeon'),null);
delete p.achievementStats;p.records['grass-cave']={level:3};assert.equal(entry('home'),null);
delete p.records['grass-cave'];delete p.introGuideV1;assert.equal(entry('dungeon'),'cave'); // old save before first dungeon
assert.deepEqual(JSON.parse(JSON.stringify(ctx.giftaleTutorialNearestCell({enemies:[{x:3,y:2,hp:35}]},[{x:3,y:6},{x:3,y:3},{x:2,y:5}]))),{x:3,y:3});
const game=fs.readFileSync('auto-learning/game.js','utf8');
assert.ok(!game.includes('giftaleHint('));assert.ok(!game.includes('おすすめのマス'));assert.ok(game.includes('if(b.tutorial)giftaleIntroCastMark()'));
assert.ok(game.includes("targets=get('.battle-deck .battle-spell')"));
assert.ok(game.includes("targets=get('.home-primary')"));
assert.ok(game.includes("button[onclick=\"start(0)\"]"));
assert.ok(game.includes("giftaleWorkshopDismiss()")); // existing workshop remains
console.log('Intro controls, skipping, retry, existing saves, first-dungeon transitions and workshop continuity passed');
