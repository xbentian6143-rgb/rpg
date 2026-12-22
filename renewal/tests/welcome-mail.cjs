'use strict';
const assert=require('node:assert/strict');
const {browser,session,MAIN,SAVE,USER,violations}=require('./google-flow.cjs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const subject='βテストに参加してくださった皆さまへ';
async function start(perks=false){
  const device=browser({perks});
  if(perks)device.put(MAIN,session(USER));
  const page=await device.boot();
  assert.equal(page.app.innerHTML.match(/beta-rescue\//g)?.length,1);
  await device.draw(page);
  await tick();
  page.run(`p.giftaleIntro='done';p.tutorialCompleteV2=true;
    p.postClearGuideSeen={home:true};p.guideSeen={home:true,dungeon:true,book:true};
    guideQueue.length=0;guideOpen=false;screen='home';render()`);
  return {...page,device};
}
function checkHome(page,unread){
  const html=page.app.innerHTML;
  assert.doesNotMatch(html,/βテスター特典|βテストに参加|pioneerOpen\(|beta-rescue\/|star-beta|引き継ぎ状況を確認/);
  assert.match(html,/リリースキャンペーン[\s\S]*公式X[\s\S]*フリーゲーム夢現/);
  assert.match(html,new RegExp('id="giftale-mail-badge"'+(unread?'':' hidden')+' aria-label="'+unread+'件"'));
}
async function openLetter(page){
  await page.run('storeOpen("inbox")');
  assert.equal(page.app.innerHTML.split(subject).length-1,1);
  assert.doesNotMatch(page.app.innerHTML,/お知らせはありません|storeClaim\(|引き継ぎ状況を確認/);
  assert.match(page.app.innerHTML,/v2ReadWelcome\(\)/);
  page.run('v2ReadWelcome()');
  assert.match(page.app.innerHTML,/Googleで始める・つづきから[\s\S]*自動で引き継がれます[\s\S]*引き継ぎ状況を確認[\s\S]*beta-rescue\//);
  assert.match(page.app.innerHTML,/β版でGoogle連携をしていない方へ/);
  assert.doesNotMatch(page.app.innerHTML,/storeClaim\(|store-unread|ゲスト/);
}
(async()=>{
  for(const perks of [false,{claimed:[],traveler:false,dawn:false,glow:false},
      {claimed:['hat','aura'],traveler:true,dawn:true,glow:true}]){
    const page=await start(perks),{device,run,app}=page;
    checkHome(page,1);
    const before=run('JSON.stringify(pioneerItems(pioneerState()))');
    assert.equal(JSON.parse(before).length,perks?.dawn?5:0);
    await run('storeOpen("inbox")');
    assert.match(app.innerHTML,/未読 1 件 \/ 未受取 0 件/);
    assert(!device.get(SAVE).betaWelcomeReadV1);
    await openLetter(page);
    assert.equal(device.get(SAVE).betaWelcomeReadV1,true);
    assert.match(app.innerHTML,/未読 0 件 \/ 未受取 0 件/);
    run('pioneerOpen()');await tick();
    assert.match(app.innerHTML,/← お知らせ/);
    assert.match(app.innerHTML,perks?.dawn?/引き継ぎ済み 5 件/:perks?/引き継げる特典はありません/:/ゲストでプレイ中/);
    assert.equal(run('JSON.stringify(pioneerItems(pioneerState()))'),before);
    run("go('inbox')");
    assert.match(app.innerHTML,/引き継ぎ状況を確認/);
    run("storeOpened=null;render();go('home')");
    checkHome(page,0);
    await run('giftaleCloudFlush()');
    assert.equal(device.rows.get(device.get(MAIN).user.id).payload.betaWelcomeReadV1,true);
    const again=await device.boot();
    again.run("screen='home';render()");
    checkHome(again,0);
    await openLetter(again);
    assert.equal(device.redirects.length,0);
  }
  const offline=await start();
  offline.run('navigator.onLine=false;window.v2GoogleEnabled=false');
  await openLetter(offline);
  assert.equal(offline.run('v2InboxUnread()'),0);
  const stale=await start();
  await stale.run('storeOpen("inbox")');
  const updated={...stale.device.get(SAVE),officialXPromptV1:true};
  stale.device.put(SAVE,updated);
  stale.run('v2ReadWelcome()');
  assert(stale.controls().some(el=>el.textContent==='最新の状態を読み込む'));
  assert.deepEqual(stale.device.get(SAVE),updated);
  const mix=await start();
  mix.run(`screen='inbox';storeOpened=null;storeSummary={unread:2,unclaimed:1};
    storeInbox=[{id:'other',title:'別のお知らせ',category:'info',gift_id:'sample',published_at:'2026-01-01'}];
    const mailBadge={setAttribute(){}},prevGet=document.getElementById;
    document.getElementById=id=>id==='giftale-mail-badge'?mailBadge:prevGet(id);
    render();storePaintBadges()`);
  assert.equal(mix.run('mailBadge.textContent'),3);
  assert.match(mix.app.innerHTML,/未読 3 件 \/ 未受取 1 件/);
  mix.run('v2ReadWelcome()');
  assert.equal(mix.run('mailBadge.textContent'),2);
  assert.match(mix.app.innerHTML,/未読 2 件 \/ 未受取 1 件/);
  assert.match(mix.app.innerHTML,/別のお知らせ[\s\S]*storeRead\(0\)/);
  assert(!mix.run('storeInbox[0].read'));
  assert.deepEqual(violations,[]);
  console.log('PASS: one welcome letter, no home beta links, guest, linked, beta, offline, save/reload, mixed inbox and badges');
})().catch(error=>{console.error(error);process.exitCode=1});
