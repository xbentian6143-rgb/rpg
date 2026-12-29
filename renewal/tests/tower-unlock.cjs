// Test both first-clear dialogs against the built client with fake accounts.
'use strict';
const assert=require('node:assert/strict');
const {browser,SAVE,violations}=require('./google-flow.cjs');

function modal(){
 const handlers={},attributes={};
 let html,buttons;
 return {
  open:false,handlers,attributes,
  set innerHTML(value){
   html=value;buttons={};
   for(const m of value.matchAll(/<button[^>]* (data-[\w-]+)/g)){
    buttons['['+m[1]+']']={addEventListener(key,cb){this['on'+key]=cb}};
   }
  },
  get innerHTML(){return html},
  querySelector(key){return buttons[key]||null},
  addEventListener(key,cb){handlers[key]=cb},
  setAttribute(key,value){attributes[key]=value},
  remove(){},showModal(){this.open=true},
  close(){assert(this.open);this.open=false;handlers.close()},
  click(key){return this.querySelector('[data-result-'+key+']').onclick()}
 };
}
async function prepare(id){
 const device=browser(),page=await device.boot();
 await device.draw(page);
 page.run(`
  p.giftaleIntro='done';p.tutorialCompleteV2=true;p.returnMap={};
  p.guideSeen={home:true,dungeon:true,book:true};p.postClearGuideSeen={home:true};accountSave.officialXPromptV1=true;
  p.records=Object.fromEntries(dungeonIds.slice(0,${id}).map(k=>[k,{count:1,level:8,turn:11}]));
  guideOpen=true;guideQueue.length=0;screen='dungeon';render();
 `);
 return {device,...page};
}
function display(page){
 const d=modal();
 page.document.testDialog=d;
 page.run("giftaleDungeonResultDialog(document.testDialog,'ダンジョンクリア！',p.returnMap.result)");
 return d;
}
function stored(device){
 const a=device.get(SAVE);
 return a.characters[a.activeCharacterId].progress;
}
function validate(d,mode){
 assert.match(d.className,/tower-unlock/);
 assert.equal((d.innerHTML.match(/<button/g)||[]).length,1);
 assert.match(d.innerHTML,/新コンテンツ解放.*全100階.*10階ごとにボス.*初めて.*装備やオーラ.*探索に戻る/s);
 assert.match(d.innerHTML,/<canvas class="tower-art"/);
 assert.doesNotMatch(d.innerHTML,/魔法書へ|ダンジョンクリア|undefined|NaN/);
 if(mode==='solo')assert.match(d.innerHTML,/無限の塔・ソロ.*一人.*才能.*魔法/s);
 else assert.match(d.innerHTML,/無限の塔・共闘.*三人.*仲間.*ギルド.*NPC.*ほかのプレイヤー.*得意な魔法.*Google連携やフレンド登録をしなくても.*ログイン/s);
 let blocked=false;
 d.handlers.cancel({preventDefault(){blocked=true}});assert(blocked);
}
(async()=>{
 for(const [id,mode] of [[2,'solo'],[4,'party']]){
  const page=await prepare(id),{run,device}=page;
  const first=run("dungeonIds.indexOf('tower-"+mode+"-003')");
  assert(first>=15);
  assert(!run('endgameAvailable('+first+')'));
  // Keep the real result queued until we can bind our test dialog.
  run(`screen='battle';b={id:${id},turn:9,hp:48,startLevel:1};end(true)`);
  assert(run('endgameAvailable('+first+')'));
  assert.equal(run('guideQueue[0][1]===p.returnMap.result'),true);
  assert.equal(run('p.records[dungeonIds['+id+']].count'),1);
  assert.equal(run('p.returnMap.result.towerNotice'),undefined);
  if(id===2)assert(run("guideQueue.some(([_,body])=>body.cards?.some(c=>c.kind==='loot'))"));
  const saved=stored(device),queued=run('guideQueue.shift();guideQueue.length');
  const d=display(page);
  assert.equal((d.innerHTML.match(/<button/g)||[]).length,1);
  assert.match(d.innerHTML,/ダンジョンクリア！.*data-result-forward>次へ/s);
  assert.doesNotMatch(d.innerHTML,/塔・ソロ|塔・共闘|魔法書へ|探索を続ける/);
  // Busy partner, drop, and title notices wait until the player dismisses the tower.
  const next=d.querySelector('[data-result-forward]').onclick;
  next();next();validate(d,mode);
  assert.equal(run('guideQueue.length'),queued);
  assert.equal(stored(device).returnMap.result.towerNotice,mode);
  assert.deepEqual(stored(device).records,saved.records);
  assert.deepEqual(stored(device).storyWardrobeLoot,saved.storyWardrobeLoot);
  await run('giftaleCloudFlush()');
  const restored=await device.boot();
  const dialogs=restored.document.body.children.filter(x=>x.className?.includes('tower-unlock'));
  assert.equal(dialogs.length,1);
  assert.match(dialogs[0].innerHTML,/新コンテンツ解放/);
  assert.deepEqual(stored(device).records,saved.records);
  assert.deepEqual(stored(device).storyWardrobeLoot,saved.storyWardrobeLoot);
  const resumed=display(restored);
  validate(resumed,mode);
  resumed.click('close');
  assert.equal(restored.run('screen'),'dungeon');
  assert(!stored(device).returnMap.result);
  await restored.run('giftaleCloudFlush()');
  const settled=await device.boot();
  assert(!settled.document.body.children.some(x=>x.className?.includes('tower-unlock')));
  settled.run(`guideOpen=true;guideQueue.length=0;screen='battle';b={id:${id},turn:9,hp:48,startLevel:1};end(true)`);
  assert(!settled.run('p.returnMap.result'));
  assert(!settled.run('guideQueue[0][1].story'));
  const repeat=modal();settled.document.testDialog=repeat;
  settled.run("giftaleDungeonResultDialog(document.testDialog,...guideQueue.shift())");
  assert.doesNotMatch(repeat.innerHTML,/塔・ソロ|塔・共闘|次へ|新コンテンツ解放/);
  assert.match(repeat.innerHTML,/探索を続ける/);
  // The art must not alter the road's cached chapter frame.
  const drawn=settled.run(`(()=>{
   const ctx={createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)}},
    getImageData(){return {data:this.frame.data.slice()}},putImageData(image){this.frame=image}};
   const canvas={getContext(){return ctx}},ch=${id===2?1:2};
   giftaleRoadLandscape(canvas,ch);
   const original=ctx.frame.data.slice();
   giftaleTowerUnlockArt(canvas,'${mode}');
   const area=ctx.frame.data.filter((v,i)=>v!==original[i]).length;
   giftaleRoadLandscape(canvas,ch);
   return [area,ctx.frame.data.every((v,i)=>v===original[i])];
  })()`);
  assert(drawn[0]>6000&&drawn[1]);
 }
 assert.deepEqual(violations,[]);
 console.log('PASS: solo/party gates, single CTA, mandatory notices, reloads, preserved rewards, repeats and pixel scenes');
})().catch(e=>{console.error(e);process.exitCode=1});
