// Run against the actual integrated game, with the same isolated account
// simulator as the Google tests. No real users, payments, shares or networking.
'use strict';
const assert=require('node:assert/strict');
const {browser,session,MAIN,SAVE,USER,violations}=require('./google-flow.cjs');
const title='world-tree-arrival',aura=9301;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function start(beta=false){
 const device=browser({perks:beta?{claimed:['hat','aura'],traveler:true,dawn:true,glow:true}:false});
 if(beta)device.put(MAIN,session(USER));
 const page=await device.boot();
 await device.draw(page);await tick();
 page.run(`
   p.giftaleIntro='done';p.tutorialCompleteV2=true;
   p.records=Object.fromEntries(dungeonIds.slice(0,14).map(k=>[k,{count:1,level:12,turn:10}]));
   accountSave.officialXPromptV1=true;p.postClearGuideSeen={home:true};p.guideSeen={home:true,dungeon:true,book:true};
   p.avatarAppearance={...playerAvatar(),aura:24};p.auraAuto=false;p.titleAuto=false;
   p.titleEquipped='';p.returnMap={};guideQueue.length=0;guideOpen=false;screen='home';
   render();
  `);
 return {...page,device};
}
function count(page,field,id){return page.run('(p.'+field+'||[]).filter(i=>i==='+JSON.stringify(id)+').length')}
function earned(page,yes){
 const n=yes?1:0;
 assert.equal(count(page,'titleUnlocked',title),n);
 assert.equal(count(page,'auraUnlocked',aura),n);
 assert.equal(page.run('giftaleAuraIds(p).includes(9301)'),yes);
 assert(!page.run("giftaleAuraIds({records:p.records,auraOwnershipVersion:2,auraUnlocked:[9301]}).includes(9301)"));
}
function dialogs(page){return page.document.body.children.filter(el=>el.className?.includes('tree-reward'))}
function hookClose(doc){
 const create=doc.createElement;
 doc.createElement=tag=>{
  const el=create(tag),handlers={};
  if(tag==='dialog'){
   el.addEventListener=(name,fn)=>{handlers[name]=fn};
   el.close=()=>handlers.close?.();
  }
  return el;
 };
}
(async()=>{
 const demo=await start();
 earned(demo,false);
 assert(!demo.run("giftaleTreeCleared({records:{'world-tree':{count:1}}})"));
 for(const rec of ['{read:true}','{count:0}','false','null','[]','{count:-1}']){
  demo.run("p.records['world-tree']="+rec+";giftaleDiscoverAuras();render()");
  earned(demo,false);
 }
 assert.equal(dialogs(demo).length,0);
 // Use a real dungeon end, including the final record write and save.
 const game=await start();
 const {run}=game;
 hookClose(game.document);
 run(`screen='battle';guideOpen=true;b={id:14,turn:23,hp:0,startLevel:p.level};end(false)`);
 earned(game,false);
 run(`screen='battle';guideOpen=true;guideQueue.length=0;b={id:14,turn:23,hp:42,startLevel:p.level};end(true)`);
 earned(game,true);
 assert.equal(run("p.records['world-tree'].count"),1);
 assert.equal(run('p.returnMap.pending'),'summit');
 assert.equal(run("guideQueue.some(([title,v])=>v.worldTreeReward||JSON.stringify(v).includes('世界樹の木漏れ日'))"),false);
 assert.equal(dialogs(game).length,0);
 assert.equal(run("titleEntry('world-tree-arrival').name"),'世界樹の到達者');
 assert.equal(run("giftaleAuraCatalog().filter(a=>a[0]===9301&&a[1]==='世界樹の木漏れ日').length"),1);
 assert.equal(run("giftaleDawnGrant(p)"),false);
 assert(!run('p.dawnRewardV1'));
 assert(!run("p.titleUnlocked.includes('beta-dawn-pioneer')"));
 assert(!run('giftaleAuraIds(p).includes(100)'));
 // Reloads during the end sequence grant once but don't show on top of it.
 run("delete p.returnMap.result;render();render()");
 assert.equal(dialogs(game).length,0);
 run("delete p.returnMap.pending;guideQueue.length=0;guideOpen=false;screen='dungeon';render();render()");
 assert.equal(dialogs(game).length,1);
 const dialog=dialogs(game)[0];
 assert.match(dialog.innerHTML,/世界樹の木漏れ日/);
 assert.match(dialog.innerHTML,/世界樹の到達者/);
 assert.doesNotMatch(dialog.innerHTML,/βテスト|星光|黎明の開拓者/);
 assert.equal(run("playerAvatar().aura"),24);
 assert.equal(run("p.titleEquipped"),'');
 dialog.querySelector('[data-equip]').onclick();
 assert.equal(run('titleName(p)'),'世界樹の到達者');
 assert.equal(run('playerAvatar().aura'),9301);
 assert.equal(run('friendSafeAvatar(playerAvatar()).aura'),9301);
 assert.equal(run('p.auraAuto||p.titleAuto'),false);
 dialog.querySelector('[data-close]').onclick();
 run("giftaleDiscoverAuras();titleDiscover();render();save()");
 await run('giftaleCloudFlush()');
 earned(game,true);
 const loaded=await game.device.boot();
 earned(loaded,true);
 assert.equal(loaded.run('titleName(p)'),'世界樹の到達者');
 assert.equal(loaded.run('playerAvatar().aura'),9301);
 assert.equal(loaded.run('p.worldTreeRewardPresented'),true);
 assert.equal(dialogs(loaded).length,0);
 // Previously completed V2 adventure, including a linked beta tester.
 const beta=await start(true);
 hookClose(beta.document);
 beta.run(`p.titleEquipped='beta-dawn-pioneer';p.avatarAppearance.aura=100;
 p.records['world-tree']={count:2};guideOpen=false;guideQueue.length=0;render();render()`);
 earned(beta,true);
 assert.equal(dialogs(beta).length,1);
 dialogs(beta)[0].querySelector('[data-close]').onclick();
 beta.run('render();giftaleTreeCheck();giftaleTreeCheck()');
 assert.equal(dialogs(beta).length,1);
 assert.equal(beta.run("titleName(p)"),'黎明の開拓者');
 assert.equal(beta.run("playerAvatar().aura"),100);
 assert(beta.run("giftaleAuraIds(p).includes(100)&&giftaleAuraIds(p).includes(9001)"));
 assert.equal(beta.run("giftaleTreeGrant()"),false);
 assert.deepEqual(violations,[]);
 console.log('PASS world-tree: defeat and reader exclusions, victory, epilogue, equip, save, restore, retroactive awards and beta retention');
})().catch(err=>{console.error(err);process.exitCode=1});
