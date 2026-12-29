// Synthetic browser and database; exercise real v2 callbacks without contacting Google.
'use strict';
const assert=require('node:assert/strict');
const {browser,session,SAVE,MAIN,TEMP,MARKER,CONSENT,USER,GUEST,violations}=require('./google-flow.cjs');
const pending='giftale-v2-oauth-pending-v2';
const timeout=setTimeout(()=>{throw Error('Google recovery timed out')},15000);
(async()=>{
 const another=browser();
 another.put(MAIN,session(USER));
 await another.draw(await another.boot());
 const adventure=another.rows.get(USER);
 const source=async()=>{
  const x=browser(),page=await x.boot();
  await x.draw(page);
  x.rows.set(USER,structuredClone(adventure));
  return {x,page};
 };

 // Expired authentication must never manufacture another guest or overwrite an adventure.
 {
  const {x}=await source();
  x.put(MAIN,session(GUEST));
  const cloud=structuredClone(x.rows.get(GUEST));
  x.local.removeItem(MAIN);
  const count=x.writes.length,p=await x.boot();
  assert(p.run('giftaleCloudConflict'));assert.equal(x.get(MAIN),null);
  assert(p.controls().some(c=>c.textContent==='Googleアカウントを選び直す'));
  await p.click('Googleアカウントを選び直す');
  assert(x.get(pending).recovery);
  x.put(TEMP,session(GUEST));
  const callback=await x.boot();
  await callback.click('この冒険に切り替える');
  assert(callback.reloaded());assert.equal(x.get(MAIN).user.id,GUEST);
  assert.equal(x.get(SAVE).activeCharacterId,cloud.payload.activeCharacterId);
  assert.equal(x.writes.length,count);
 }

 // Back from Google's account chooser can restore the failed callback page
 // from BFCache. No temporary session was granted on either attempt.
 {
  const x=browser();x.put(MAIN,session(USER));
  const page=await x.boot();await x.draw(page);await x.begin(page);
  const keys=[SAVE,MAIN,MARKER,pending],snapshot=()=>keys.map(k=>x.local.getItem(k));
  const before=snapshot(),count=x.writes.length,callback=await x.boot();
  assert(callback.run('giftaleCloudConflict'));
  for(let attempt=1;attempt<=2;attempt++){
   await callback.click('別のGoogleアカウントを選ぶ');
   assert.equal(x.redirects.length,attempt+1);assert.equal(x.get(TEMP),null);
   // The VM has no navigation events. Run the persisted pageshow path on
   // this same page so the previous failure's conflict flag is preserved.
   assert(callback.run('!giftaleReading&&!giftaleResetting&&giftaleRestorePending()'));
   await callback.run('v2ResumeLogin()');
   await callback.run('giftaleCloudInitTask');
   await new Promise(resolve=>setImmediate(resolve));
   assert(callback.run('giftaleCloudConflict&&!giftaleCloudReady&&!giftaleAuthActionBusy'));
   assert.deepEqual(snapshot(),before);assert.equal(x.writes.length,count);
   for(const label of ['元の冒険に戻る','別のGoogleアカウントを選ぶ']){
    assert(callback.controls().some(c=>c.tag==='button'&&c.textContent===label&&!c.disabled&&typeof c.onclick==='function'),
     'BFCache return after retry '+attempt+' must offer '+label);
   }
  }
  await callback.click('元の冒険に戻る');
  assert(callback.reloaded());assert.equal(x.get(pending),null);
  assert.deepEqual(snapshot().slice(0,3),before.slice(0,3));assert.equal(x.writes.length,count);
 }

 // A pagehide event on the old tab must not replace a newly installed account.
 for(const fault of ['other user','other tab','paused']){
  const {x,page}=await source(),count=x.writes.length;
  if(fault==='other user')x.put(SAVE,adventure.payload);
  if(fault==='other tab')x.put(MARKER,{user:GUEST,revision:99});
  if(fault==='paused')page.run('giftalePausePlay()');
  const snapshot=x.local.getItem(SAVE),marker=x.local.getItem(MARKER);
  page.run('p.avatarName="古いタブ";save()');
  await page.run('giftaleCloudFlush()');
  assert.equal(x.local.getItem(SAVE),snapshot);
  assert.equal(x.local.getItem(MARKER),marker);
  assert.equal(x.writes.length,count);assert(page.run('giftaleCloudConflict'));
 }

 // Another tab cannot consume a pending OAuth operation, nor can a stale dialog
 // install an account after its flow was canceled or replaced elsewhere.
 {
  const {x,page}=await source();
  await x.begin(page);x.put(TEMP,session(USER));
  const t='giftale-v2-oauth-restore',id=x.tab.getItem(t);
  assert(id);x.tab.removeItem(t);
  const other=await x.boot();
  assert(!other.controls().some(c=>c.textContent==='この冒険に切り替える'));
  assert(x.get(pending));assert.equal(x.get(MAIN).user.id,GUEST);
  x.tab.setItem(t,id);
  const callback=await x.boot();
  x.local.removeItem(pending);
  await callback.click('この冒険に切り替える');
  assert.equal(x.get(MAIN).user.id,GUEST);assert.equal(x.get(SAVE).account.id,GUEST);
 }

 // Restoring a save is all-or-nothing even if the local revision cannot be stored.
 for(const fault of ['revision','verification']){
  const {x,page}=await source();
  await x.begin(page);x.put(TEMP,session(USER));
  const count=x.writes.length,local=x.local.getItem(SAVE),marker=x.local.getItem(MARKER);
  const callback=await x.boot();
  if(fault==='verification')callback.run('giftaleAuthClient().auth.getUser=async()=>({error:Error("offline")})');
  const set=x.local.setItem;
  x.local.setItem=(k,v)=>{
   if(fault==='revision'&&k===MARKER&&JSON.parse(v).user===USER)throw Error('quota');
   set(k,v);
  };
  await callback.click('この冒険に切り替える');
  assert(!callback.reloaded());
  assert.equal(x.get(MAIN).user.id,GUEST);
  assert.equal(x.local.getItem(SAVE),local);
  assert.equal(x.local.getItem(MARKER),marker);
  assert.equal(x.writes.length,count);assert(x.backups.size>0);
  await callback.click('元の冒険に戻る');
  assert(callback.reloaded());assert.equal(x.get(SAVE).account.id,GUEST);
 }

 // Losing consent or connectivity during callback never leaves a spinner-only screen.
 {
  const {x,page}=await source();await x.begin(page,true);
  x.local.removeItem(CONSENT);
  const callback=await x.boot();
  assert(callback.controls().some(c=>c.textContent==='保存内容を確認'));
  callback.run('navigator.onLine=false;localStorage.setItem("giftale-v2-consent-v1","accepted");v2ResumeLogin()');
  assert(callback.controls().some(c=>c.textContent==='再読み込み'));
  callback.run('navigator.onLine=true;window.supabase=undefined;v2ResumeLogin()');
  assert(callback.controls().some(c=>c.textContent==='再読み込み'));
  assert.equal(x.get(SAVE).account.id,GUEST);
 }
 assert.deepEqual(violations,[]);
 console.log('PASS: expired login, stale saves and tabs, recovery rollback, consent and offline callbacks');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(timeout));
