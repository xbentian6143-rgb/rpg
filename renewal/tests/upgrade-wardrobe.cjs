// Compare real, generated v77 and v83 clients in an offline mock browser.
// Replays a linked save with a pending wardrobe tab and a separate guest.
'use strict';
const assert=require('node:assert/strict');
const [a,b]=process.argv.slice(2);
if(!a||!b)throw Error('Supply old and new builds');
function client(dir){
 const argv=process.argv,id=require.resolve('./google-flow.cjs');
 try{
  process.argv=[...argv.slice(0,2),dir];delete require.cache[id];return require(id);
 }finally{process.argv=argv}
}
const old=client(a),next=client(b);
const {USER,GUEST,MAIN,SAVE,MARKER}=old;
const perks={traveler:true,dawn:true,claimed:['hat','lower','aura']};
async function upgrade(linked){
 const before=old.browser({perks}),uid=linked?USER:GUEST;
 if(linked)before.put(MAIN,old.session(USER));
 const page=await before.boot();await before.draw(page);
 page.run(`(()=>{
  p.giftaleIntro='done';p.level=11;learningAdvance(p.learning,p.level);
  p.records={'grass-cave':{},'pack-forest':{},'demon-castle':{},'deep-sea-temple':{},'twin-fort':{},'union-sanctuary':{}};
  p.companion={...companionCandidates()[0],joined:3,journeyRole:'apprentice'};
  p.storyWardrobeVersion=3;
  p.storyWardrobeLoot=['story-1-accessory','story-1-legColor','story-1-shoeColor','story-3-legColor'];
  p.avatarAppearance={...playerAvatar(),legColor:'#ded9cb',shoeColor:'#ded9cb',accessory:2};
  p.companion.appearance={...p.companion.appearance,legColor:'#b58b53',shoeColor:'#344c78'};
  if(${linked})Object.assign(p.avatarAppearance,{legColor:'#48433e',shoeColor:'#524136',hat:9001});
  screen='appearance';wardrobeTab=4;save();
 })()`);
 await page.run('giftaleCloudFlush()');
 const row=before.rows.get(uid),cid=row.payload.activeCharacterId;
 assert.equal(row.payload.resume.context.wardrobeTab,4);
 const now=next.browser({perks});
 for(const key of [MAIN,SAVE,MARKER])now.local.setItem(key,before.local.getItem(key));
 now.rows.set(uid,structuredClone(row));
 const expected=linked?'#524136':'#ded9cb';
 for(let i=0;i<2;i++){
  const after=await now.boot();
  assert(after.run('giftaleCloudReady&&!giftaleCloudConflict'));
  assert.equal(after.run('p.storyWardrobeVersion'),4);
  assert.equal(after.run('p.avatarAppearance.footwear'),expected);
  assert.equal(after.run('p.avatarAppearance.earring'),2);
  assert.equal(after.run('p.avatarAppearance.accessory'),0);
  assert.equal(after.run('p.companion.appearance.footwear'),'#8c7650');
  if(linked)assert.equal(after.run('p.avatarAppearance.hat'),9001);
  assert.equal(after.run('wardrobeTab'),3);
  assert.equal(after.run("p.storyWardrobeLoot.filter(x=>x==='story-1-footwear').length"),1);
  await after.run('giftaleCloudFlush()');
  const saved=now.rows.get(uid).payload;
  assert.equal(saved.activeCharacterId,cid);
  assert.equal(saved.account.id,uid);
  assert.deepEqual(now.get(SAVE),saved);
  assert.equal(saved.characters[cid].progress.avatarAppearance.footwear,expected);
 }
}
(async()=>{await upgrade(true);await upgrade(false);
 assert.deepEqual([...old.violations,...next.violations],[]);
 console.log('PASS: v77 to v83 wardrobe, accessory and earring, companion, beta gear, tab and cloud reload for both linked and guest saves');
})().catch(e=>{console.error(e);process.exitCode=1});
