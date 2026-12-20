'use strict';
const {strict:assert} = require('node:assert');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const source = fs.readFileSync(path.join(__dirname, '../web/perks.js'), 'utf8');
const api = vm.createContext({
  screen: 'home', giftaleCloudUser: 'a', giftaleCloudReady: true, giftaleCloudConflict: false,
  giftaleResetting: false, giftaleRestorePending: () => false, render() {}, go(name) { api.screen = name },
  giftaleAccountOwner: a => a.account.id, save() { writes++ },
  window: {v2GoogleEnabled: true},
  roster: () => [api.p.companion, ...(api.p.extraCompanions || [])].filter(Boolean),
  storyWardrobeStarter: ['hat','outfit','legColor','shoeColor','cape','held'].map(kind =>
    ({kind, v:kind.endsWith('Color')?'#344c78':0})),
  storyWardrobeItem: () => null, endgamePart: () => null, cosmeticParts: () => [],
  giftaleCloudReconnect(force) { assert.equal(force,true); reconnects++ },
  titleMigrate(p) { assert.equal(p.titleSchemaVersion, 4); return false }
});
const calls = [];
let writes = 0, session = 'a', guest = false, reconnects = 0;
let reply = async () => ({data:{claimed:['lower','hat','hat','<img>'], traveler:true, dawn:true}});
api.giftaleCloudClient = {
  auth: {getSession: async () => ({data:{session:{user:{id:session,is_anonymous:guest}}}})},
  rpc(...args) { calls.push(args); return reply() }
};
function switchAccount(id) {
  guest = false;
  session = api.giftaleCloudUser = id;
  api.p = {titleSchemaVersion:4, titleUnlocked:['story'], level:1};
  api.accountSave = {
    account:{id}, activeCharacterId:'hero', characters:{hero:{progress:api.p}},
    pioneerV1:{uid:id,claimed:['aura']}, pioneerPreviewV1:{claimed:['held']}
  };
}
vm.runInContext(source, api);
(async () => {
  switchAccount('a');
  assert.equal(api.pioneerVerified(), false);
  assert.equal(api.pioneerCount(), 0);
  assert(!api.pioneerOwned('aura', 9001));
  await api.pioneerOnCloudReady();
  assert.equal(api.pioneerVerified(), true);
  assert.equal(api.pioneerCount(), 2);
  assert.match(api.pioneerHomeCard(), /引き継ぎ済み 5 件/);
  assert.match(api.pioneerPage(), /主人公の称号を選ぶ/);
  assert.match(api.pioneerPage(), /主人公の着せ替え/);
  assert(api.pioneerOwned('hat', 9001));
  assert(api.pioneerOwned('shoeColor', '#524136'));
  assert(api.pioneerOwned('legColor', '#48433e'));
  assert(!api.pioneerOwned('held', 9001));
  assert.match(api.pioneerPage(), /始まりの星光/);
  assert.doesNotMatch(api.pioneerPage(), /<img>|ランタン|原初の灯火/);
  assert.deepEqual(Array.from(api.p.titleUnlocked), ['story','tutorial-original-traveler','beta-dawn-pioneer']);
  assert.equal(api.p.dawnRewardV1.earned, true);
  assert.equal(api.p.level, 1);
  await api.pioneerRefresh();
  assert.equal(writes, 1);
  reply = async () => ({error:'offline'});
  await api.pioneerRefresh();
  assert.match(api.pioneerPage(), /確認できません/);
  assert.match(api.pioneerPage(), /前回確認/);
  assert.equal(api.pioneerCount(), 2);
  assert.equal(writes, 1);
  switchAccount('b');
  assert(!api.pioneerVerified());
  assert(!api.pioneerOwned('hat', 9001));
  assert.doesNotMatch(api.pioneerPage(), /原初の旅人の帽子|始まりの星光/);
  let resolve;
  reply = () => new Promise(cb => { resolve = cb });
  const late = api.pioneerRefresh();
  await new Promise(r => setImmediate(r));
  assert.match(api.pioneerPage(), /確認中/);
  assert.match(api.pioneerPage(), /disabled/);
  const pending = calls.length;
  await api.pioneerRetry();
  assert.equal(calls.length,pending);
  switchAccount('c');
  reply = async () => ({data:{claimed:[], traveler:false, dawn:false}});
  await api.pioneerRefresh();
  resolve({data:{claimed:['hat'], traveler:true, dawn:true}});
  await late;
  assert.equal(api.pioneerVerified(), true);
  assert.match(api.pioneerPage(), /特典はありません/);
  assert.deepEqual(api.p.titleUnlocked, ['story']);
  assert.equal(api.p.dawnRewardV1, undefined);
  assert.equal(writes, 1);
  switchAccount('d');
  session = 'mismatch';
  const prior = calls.length;
  await api.pioneerRefresh();
  assert.equal(prior, calls.length);
  assert.equal(api.pioneerVerified(), false);
  session = 'd';
  reply = async () => ({data:{claimed:['hat'], traveler:'wrong-type', dawn:false}});
  await api.pioneerRefresh();
  assert.equal(api.pioneerCount(), 0);
  assert.equal(writes, 1);
  // Anonymous sessions and incomplete authentication metadata must not
  // overwrite previous rewards. Guests do not even call the beta bridge.
  switchAccount('guest');
  guest = true;
  api.p.avatarAppearance = {outfit:9001, aura:100};
  api.p.titleUnlocked.push('beta-dawn-pioneer');
  api.p.dawnRewardV1 = {earned:true, presented:true};
  const original = JSON.stringify(api.p), beforeGuest = calls.length;
  await api.pioneerOnCloudReady();
  assert.match(api.pioneerPage(), /ゲストでプレイ中/);
  assert.match(api.pioneerPage(), /同じGoogleアカウントでログイン/);
  assert.doesNotMatch(api.pioneerPage(), /特典はありません|黎明の開拓者|始まりの星光/);
  api.window.v2GoogleEnabled = false;
  assert.match(api.pioneerPage(), /ログインが使えません/);
  api.window.v2GoogleEnabled = true;
  guest = undefined;
  await api.pioneerRetry();
  assert.match(api.pioneerPage(), /確認できません/);
  assert.equal(calls.length,beforeGuest);
  assert.equal(JSON.stringify(api.p),original);
  assert.equal(writes,1);
  guest = false;
  reply = async () => ({data:{claimed:['outfit'],traveler:false,dawn:true}});
  await api.pioneerRetry();
  assert.equal(api.pioneerOwned('outfit',9001),true);
  assert.equal(writes,1);
  reply = async () => { guest = true; return {data:{claimed:[],traveler:false,dawn:false}} };
  await api.pioneerRetry();
  assert.equal(api.pioneerVerified(),false);
  assert.match(api.pioneerPage(), /ゲストでプレイ中/);
  assert.equal(JSON.stringify(api.p),original);
  assert.equal(writes,1);

  // Loss of rights must be explicit. Guard against incomplete and malformed
  // responses, even when they resemble an empty list.
  guest = false;
  for (const data of [
    {claimed:[null],traveler:false,dawn:false},
    {claimed:[],traveler:false,dawn:false,glow:'false'},
    {claimed:[],traveler:false}
  ]) {
    reply = async () => ({data});
    await api.pioneerRetry();
    assert.match(api.pioneerPage(), /確認できません/);
    assert.equal(JSON.stringify(api.p),original);
    assert.equal(writes,1);
  }
  api.giftaleCloudReady = false;
  await api.pioneerRetry();
  assert.equal(reconnects,1);
  assert.match(api.pioneerPage(), /クラウドに再接続/);
  api.giftaleCloudReady = true;
  api.giftaleCloudConflict = true;
  assert.match(api.pioneerPage(), /同期が止まっています/);
  assert.match(api.pioneerPage(), /disabled/);
  api.giftaleCloudConflict = false;
  reply = async () => ({data:{claimed:['outfit'],traveler:false,dawn:true}});
  await api.pioneerRetry();
  assert(api.pioneerVerified());
  session = 'another';
  await api.pioneerRetry();
  assert(!api.pioneerVerified());
  assert.equal(JSON.stringify(api.p),original);
  assert.equal(writes,1);

  switchAccount('party');
  Object.assign(api.p, {
    titleUnlocked:['story','beta-dawn-pioneer','tutorial-original-traveler'],
    titleEquipped:'beta-dawn-pioneer', dawnRewardV1:{earned:true,presented:true},
    avatarAppearance:{hat:9001,outfit:9001,legColor:'#48433e',shoeColor:'#524136',aura:100,accessory:21},
    auraUnlocked:[24,100,9001,1234],
    companion:{appearance:{cape:9001, held:2, aura:9001},auraUnlocked:[9001,24]},
    extraCompanions:[{appearance:{hat:1,outfit:2,legColor:'#654321',held:9001,aura:24},auraUnlocked:[24]}]
  });
  // Simulate overlap with an ordinary item. Keep it even if 'lower' is gone.
  api.cosmeticParts = k => k==='shoeColor'?[{v:'#524136'}]:[];
  reply = async () => ({data:{claimed:['hat','cape'],traveler:true,dawn:false}});
  await api.pioneerRetry();
  assert.equal(writes,2);
  assert.deepEqual(Array.from(api.p.titleUnlocked),['story','tutorial-original-traveler']);
  assert.equal(api.p.titleEquipped,'');
  assert.equal(api.p.dawnRewardV1,undefined);
  assert.deepEqual(api.p.avatarAppearance,{hat:9001,outfit:0,legColor:'#344c78',shoeColor:'#524136',aura:0,accessory:21});
  assert.deepEqual(Array.from(api.p.auraUnlocked),[24,1234]);
  assert.deepEqual(api.p.companion,{appearance:{cape:9001,held:2,aura:0},auraUnlocked:[24]});
  assert.deepEqual(api.p.extraCompanions,[{appearance:{hat:1,outfit:2,legColor:'#654321',held:0,aura:24},auraUnlocked:[24]}]);
  await api.pioneerRetry();
  assert.equal(writes,2);
  // Only an equipped costume changes: no title migration or other write.
  switchAccount('clothes');
  api.p.avatarAppearance = {cape:9001,hat:3};
  reply = async () => ({data:{claimed:[],traveler:false,dawn:false}});
  await api.pioneerRetry();
  assert.deepEqual(api.p.avatarAppearance,{cape:0,hat:3});
  assert.equal(writes,3);
  await api.pioneerRetry();
  assert.equal(writes,3);
  // Preserve the combined response while also accepting separately granted
  // title and glow flags. Their names and actions must match the actual items.
  reply = async () => ({data:{claimed:[],traveler:false,dawn:true,glow:false}});
  await api.pioneerRetry();
  assert.match(api.pioneerPage(), /黎明の開拓者/);
  assert.doesNotMatch(api.pioneerPage(), /始まりの星光|主人公の着せ替え/);
  assert.equal(api.p.dawnRewardV1,undefined);
  reply = async () => ({data:{claimed:[],traveler:false,dawn:false,glow:true}});
  await api.pioneerRetry();
  assert.match(api.pioneerPage(), /始まりの星光/);
  assert.doesNotMatch(api.pioneerPage(), /黎明の開拓者|主人公の称号/);
  assert.equal(api.p.dawnRewardV1.earned,true);
  assert.deepEqual(Array.from(api.p.titleUnlocked),['story']);
  assert.equal(writes,5);
  assert(calls.every(args => args.length === 1 && args[0] === 'giftale_v2_perks'));
  console.log('V2 perks: guest, session isolation, retries, stale replies, rewards and selective party gear reconciliation passed.');
})().catch(e => {console.error(e); process.exitCode=1});
