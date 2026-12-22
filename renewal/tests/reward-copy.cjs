'use strict';
const assert=require('node:assert/strict');
const {browser,violations}=require('./google-flow.cjs');
const hidden=/[0-9%％]|冒険者ギルドの記録|魔法使用|基準|回達成|称号まであと|使用率|撃破率/;
const plain=html=>html.replace(/<[^>]+>/g,'');
(async()=>{
 const device=browser(),page=await device.boot();
 await device.draw(page);
 const {run,document}=page;
 run("p.giftaleIntro='done';p.tutorialCompleteV2=true;screen='home';guideQueue.length=0;guideOpen=true");
 const read=expr=>JSON.parse(run('JSON.stringify('+expr+')'));
 const rows=read(`titleCatalog().map(t=>({
   line:giftaleTitleDescription(t),id:t.id,
   elements:learningAttributes.filter(a=>t.prefix?.split('-').includes(a.id)).map(a=>a.name)
 }))`);
 for(const {id,line,elements} of rows){
  assert.match(line,/^[^。]+者。$/,id);
  assert.doesNotMatch(line,hidden,id);
  assert.doesNotMatch(line,/undefined|旅の中で自らの才を見いだした者/,id);
  if(elements.length)assert(line.startsWith(elements.join('と')+'の'),id);
 }
 for(const [id,meaning] of [
  ['v5-1-fire-ranged',/火の魔法.*遠方/],['v5-1-plant-water-ranged',/水と植物の魔法.*遠方/],
  ['v5-600-water-sweep',/水の魔法.*群れ/],['v5-3-plant-water-heal',/水と植物の力.*傷/],
  ['v4-pair-fire-ice-balanced-0',/火と氷の魔法.*攻め/],['v4-special-ally-healer',/仲間の傷/],
  ['v4-palette-10-control-2',/多彩な属性/],['v4-intro-single',/狙い定めた敵/]
 ])assert.match(run('giftaleTitleDescription(titleEntry('+JSON.stringify(id)+'))'),meaning,id);
 // Simulate the two earliest title awards in one pass. Preserve the internal
 // battle journal, but never put the thresholds in a modal, list or share card.
 run(`p.achievementStats={};p.titleUnlocked=[];p.learning.active=['water','plant'];b={done:true};
  for(let i=0;i<100;i++)styleCast(p,b,{core:i%2?'water':'plant',attack:1,reach:'ranged',form:'basic',shape:'point',mp:21,damage:20,kills:0});
  const earned=titleDiscover();
  giftaleCelebration('称号獲得！',earned)`);
 const frozen=run('JSON.stringify(p.achievementStats)');
 assert.equal(run('titleRecord(p,titleBest(p)).to'),100);
 const cards=read('guideQueue[0][1].cards');
 assert.deepEqual(cards.map(c=>c.name),['狩人','翠泉の射手']);
 for(const c of cards)assert(!('sub' in c)&&!('evidence' in c));
 const d=document.testAward=document.createElement('dialog');
 d.insertBefore=el=>d.append(el);
 run('giftaleCelebrationDialog(document.testAward,...guideQueue[0])');
 for(const [i,c] of cards.entries()){
  if(i)run("document.testAward.querySelector('[data-next]').onclick()");
  assert.equal(plain(d.innerHTML.split('</div><button')[0]),c.name+c.description);
  assert.doesNotMatch(d.innerHTML,/honor-proof|celebrate-sub/);
  assert.doesNotMatch(run('giftaleSharePayload("称号獲得！",guideQueue[0][1].cards['+i+'],"").text'),hidden);
 }
 assert(d.children.some(el=>el.textContent==='称号を装備する'));
 run('titleOpen(-1)');
 const list=document.body.children.at(-1).innerHTML;
 assert.match(list,/翠泉の射手/);
 assert.match(list,/水と植物の魔法/);
 assert.doesNotMatch(plain(list),hidden);
 assert.equal(run('JSON.stringify(p.achievementStats)'),frozen);
 run("guideQueue.length=0;giftaleCelebration('称号獲得！',[{...earned[1],owner:'カロリ',ownerIndex:0}])");
 assert.match(run('guideQueue[0][1].cards[0].description'),/水と植物.*カロリに授けられた称号。$/);
 // Identical item, inventory, and stage. Only the internal cause differs.
 assert.equal(run('storyWardrobeDropRate'),.15);
 assert.equal(run('storyWardrobePity'),10);
 const drops=read(`[0,1,2].map(reason=>{
  guideQueue.length=0;p.storyWardrobeLoot=[];p.storyWardrobePity={};
  if(reason===2)for(let i=0;i<9;i++)storyWardrobeGrant(p,2,false,()=>.99);
  const rolls=reason===0?[0,.99]:[.99];
  const items=storyWardrobeGrant(p,2,reason===1,()=>rolls.shift());
  if(!items.length)throw Error('Missing drop');
  storyWardrobeReward(items,2);
  return {title:guideQueue[0][0],line:guideQueue[0][1].cards[0].description,loot:p.storyWardrobeLoot};
 })`);
 for(const drop of drops){
  assert.equal(drop.title,'ドロップ報酬');
  assert.doesNotMatch(drop.line,/保証|確定|贈られ|プレゼント/);
  assert.equal(drop.loot.length,1);
  assert.deepEqual(drop,drops[0]);
 }
 for(const [stage,headline] of [['raid-fire','ドロップ報酬'],['tower-solo-010','希少報酬獲得！'],['flame-ruins','ドロップ報酬']]){
  run(`guideQueue.length=0;guideOpen=true;screen='battle';b={id:dungeonIds.indexOf('${stage}'),turn:18,hp:40,startLevel:p.level};end(true)`);
  assert.equal(run("guideQueue.find(([,body])=>body.cards?.some(c=>c.kind==='loot'))?.[0]"),headline);
 }
 assert.deepEqual(violations,[]);
 console.log('PASS: '+rows.length+' title descriptions, legacy awards, private criteria, share, companion, drop guarantees, raid and tower');
})().catch(err=>{console.error(err);process.exitCode=1});
