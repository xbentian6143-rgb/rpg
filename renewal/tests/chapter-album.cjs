'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {browser,SAVE,violations}=require('./google-flow.cjs');
const fill=`
 p.giftaleIntro='done'; p.tutorialCompleteV2=true; p.avatarName='旅人';
 giftaleUnlockSecond(p);p.level=32;learningAdvance(p.learning,p.level);
 p.returnMap={guess:['water','wind'],awakenedHere:true};
 p.guideSeen={home:true,dungeon:true,story:true};p.postClearGuideSeen={home:true};
 const actor=(seed,name,role,ch)=>({seed,name,appearance:avatarData(seed),renewalCandidateVersion:3,
   journeyRole:role,joinedChapter:ch,talentRules:4,attackFormsVersion:2,fixedArtForms:true,personality:'明るく好奇心旺盛'});
 p.companion={...actor(513,'リゼ','apprentice',1),secondAwakened:true,secondLevel:18};
 p.extraCompanions=[actor(634,'ソウ','veteran',3)];
 const reach=n=>{p.records=Object.fromEntries(dungeonIds.slice(0,n).map(k=>[k,{count:1,level:10,turn:5}]))};
 screen='dungeon';endgameTab='story';guideOpen=false;guideQueue.length=0;
 reach(15);giftaleAllyVariation();p.returnMap.honors=giftaleRoadHonors();
`;
if(require.main!==module){module.exports=fill}else (async()=>{
 const device=browser(),page=await device.boot();await device.draw(page);
 const {run,document}=page;
 run(fill);
 for(let i=0;i<=15;i++){
  run('reach('+i+')');
  const html=run('explorationPage()');
  assert(!html.includes('openStory(')&&!html.includes('giftaleReplayStory('));
  assert.equal((html.match(/giftaleRoadBook.albumOpen\(/g)||[]).length,Math.floor(i/3));
  for(let c=1;c<=5;c++)assert.equal(run('giftaleRoadBook.albumPages('+c+').length>0'),i>=3*c);
 }
 for(const c of [0,6,null,3.4,'3'])assert.equal(run('giftaleRoadBook.albumPages('+JSON.stringify(c)+').length'),0);
 for(const [i,key] of [[3,'ふたりで初めての遠征'],[9,'古い絵葉書には'],[12,'世界樹の結晶を求めて旅立つ']]){
  run('reach('+i+')');
  const html=run('giftaleRoadBook.journey()');
  assert.equal(html.split(key).length,2);
  assert(html.includes('start('+i+')'));
  assert(!html.includes('都の灯りを取り戻すため、三人は世界樹へ向かう'));
 }
 run('reach(15);delete p.records[dungeonIds[4]]');
 assert.equal(run('giftaleRoadBook.albumPages(2).length'),0);
 run('reach(15);save()'); await run('giftaleCloudFlush()');
 const snapshot=run('JSON.stringify(accountSave)'),stored=device.get(SAVE);
 const scenes=[];
 for(let ch=1;ch<=5;ch++){
  const data=run('giftaleRoadBook.albumPages('+ch+').map(x=>[x.title,x.art(),x.caption,x.html])');
  const book=data.flat().join('');
  assert.doesNotMatch(book,/undefined|NaN|onclick=|data-guess/);
  assert.equal((book.match(/挑戦前/g)||[]).length,3);
  for(const x of data){
   assert.match(x[1],/map-land/);
   const id=x[1].match(/data-scene="(\d+)"/)?.[1];
   if(id!==undefined){
    scenes.push(Number(id));
    assert.equal(x[3],run('giftaleRoadBook.prose(giftaleRoadStory.after('+id+'))'));
   }
  }
  assert.match(book,[null,/もう一つの才能.*ギルド.*リゼ.*見てたよ/s,/深海神殿.*最後の一段.*天空の塔.*船が帰ってきた.*荷馬車/s,
   /聖域までの約束.*ソウ.*二つ折りの紙.*絵葉書.*歌声.*リーダー/s,/白銀の巨人.*見てたよ.*大事そうに.*魔法灯/s,
   /流れ星.*三つの手形.*黄金色の結晶.*よみがえる灯り.*おかえり.*三人の二つ名.*第一部　完/s][ch]);
 }
 assert.deepEqual(scenes,Array.from({length:15},(_,i)=>i));
 const greeting=run('giftaleAwakeMemory(roster()[1],companionBuild(roster()[1].seed,p.level).learning)');
 assert(run('giftaleRoadBook.albumPages(3)[1].html').includes(greeting));
 // Navigate with the deployed modal, including page jumps and close.
 const create=document.createElement;let dialog;
 document.createElement=tag=>{
  const d=create(tag);
  if(tag==='dialog'){
   dialog=d;
   const handlers={},els={};
   d.querySelector=q=>els[q]??=create('div');
   d.addEventListener=(k,cb)=>handlers[k]=cb;
   d.close=()=>handlers.close();
  }
  return d;
 };
 run('giftaleRoadBook.albumOpen(2)');
 const el=s=>dialog.querySelector(s);
 assert.match(el('article').innerHTML,/深海神殿/);
 el('[data-next]').onclick();assert.match(el('article').innerHTML,/最後の一段/);
 el('[data-prev]').onclick();assert.match(el('article').innerHTML,/深海神殿/);
 el('select').selectedIndex=5;el('select').onchange();assert.match(el('article').innerHTML,/荷馬車/);
 el('[data-next]').onclick();assert.equal(run('guideOpen'),false);
 assert.equal(run('JSON.stringify(accountSave)')===snapshot,true,'replay changed live state');
 assert.deepEqual(device.get(SAVE),stored);
 run("delete p.returnMap.guess;delete p.returnMap.awakenedHere;delete p.companion.starSpell; p.avatarName='<b>x'");
 assert.doesNotMatch(run('giftaleRoadBook.albumPages(3).map(x=>x.title+x.html).join("")'),/二つ折りの紙|<b>x/);
 assert.doesNotMatch(run('giftaleRoadBook.albumPages(4).map(x=>x.title).join("")'),/見てたよ/);
 const webp=fs.readFileSync(path.join(process.argv[2],'media/chapter-scenes.webp'));
 assert.equal(webp.toString('ascii',8,12),'WEBP');
 assert.deepEqual(violations,[]);
 console.log('PASS: 5 chapter locks, leads, all 15 before/after pairs, personal events, navigation, legacy and save isolation');
})().catch(e=>{console.error(e);process.exitCode=1});
