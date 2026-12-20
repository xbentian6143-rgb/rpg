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
  titleMigrate(p) { assert.equal(p.titleSchemaVersion, 4); return false }
});
const calls = [];
let writes = 0, session = 'a';
let reply = async () => ({data:{claimed:['lower','hat','hat','<img>'], traveler:true, dawn:true}});
api.giftaleCloudClient = {
  auth: {getSession: async () => ({data:{session:{user:{id:session}}}})},
  rpc(...args) { calls.push(args); return reply() }
};
function switchAccount(id) {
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
  assert(calls.every(args => args.length === 1 && args[0] === 'giftale_v2_perks'));
  console.log('V2 perks: read-only RPC, allowlist, titles, retries, idempotence, stale response and session isolation passed.');
})().catch(e => {console.error(e); process.exitCode=1});
