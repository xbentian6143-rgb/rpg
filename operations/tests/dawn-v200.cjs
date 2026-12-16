const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const game=fs.readFileSync('auto-learning/game.js','utf8'),titles=fs.readFileSync('auto-learning/core/titles.js','utf8');
let saved=0,queue=[],ctx=vm.createContext({location:{hostname:'develop.rpg-7gh.pages.dev'},p:null,MVP_DEBUG:true,dungeonIds:[],giftaleAuraElements:[],endgameAuraData:[],endgameAuraUnlocked:()=>[],save:()=>saved++,queueGuide:(...a)=>queue.push(a)});
const block=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
vm.runInContext(block(game,'function giftaleDawnDev()','function giftaleDawnPartyArt()')+block(game,'function giftaleAuraCatalog()','function giftaleDiscoverAuras()')+block(titles,'function titleMigrate(c)','function titleDiscoverFor(c)'),ctx);
ctx.giftaleBetaProduction=()=>['giftale.games','rpg-7gh.pages.dev'].includes(ctx.location.hostname);
function set(p){ctx.p=p;return p}
let incomplete=set({records:{},titleSchemaVersion:4,titleUnlocked:['existing'],auraOwnershipVersion:2,auraUnlocked:[1]});
assert.equal(ctx.giftaleDawnGrant(incomplete),false);assert.equal(incomplete.dawnRewardV1,undefined);
let cleared=set({records:{'world-tree':{count:1}},titleSchemaVersion:4,titleUnlocked:['existing'],auraOwnershipVersion:2,auraUnlocked:[1],titleEquipped:'existing',avatarAppearance:{aura:1}});
ctx.giftaleDawnCheck();ctx.giftaleDawnCheck();assert.equal(queue.length,1);assert.equal(saved,1);assert.deepEqual(Array.from(cleared.titleUnlocked),['existing','beta-dawn-pioneer']);assert.deepEqual(Array.from(cleared.auraUnlocked),[1,100]);assert.equal(cleared.avatarAppearance.aura,1);assert.equal(cleared.titleEquipped,'existing');
assert.equal(ctx.giftaleDawnGrant(cleared),false);
assert.ok(ctx.giftaleAuraIds(cleared).includes(100));assert.ok(!ctx.giftaleAuraIds({auraOwnershipVersion:2,auraUnlocked:[100]}).includes(100));
cleared.dawnRewardV1.presented=true;ctx.giftaleDawnCheck();assert.equal(queue.length,1);
let previous=set({records:{'world-tree':{count:1}},titleSchemaVersion:3,auraOwnershipVersion:1});assert.ok(ctx.giftaleDawnGrant(previous));assert.ok(previous.titleUnlocked.includes('beta-dawn-pioneer'));assert.ok(previous.auraUnlocked.includes(100));
ctx.location.hostname='giftale.games';let prod=set({records:{'world-tree':{count:1}}});assert.equal(ctx.giftaleDawnGrant(prod),true);assert.equal(prod.dawnRewardV1.earned,true);assert.equal(ctx.giftaleDawnGrant(prod),false);let notCleared=set({records:{}});assert.equal(ctx.giftaleDawnGrant(notCleared),false);assert.equal(notCleared.dawnRewardV1,undefined);ctx.location.hostname='unknown.example';assert.equal(ctx.giftaleDawnGrant({records:{'world-tree':{count:1}}}),false);
ctx.location.hostname='giftale.games';let len=queue.length;ctx.giftaleDawnPreview();assert.equal(queue.length,len);ctx.location.hostname='develop.rpg-7gh.pages.dev';ctx.giftaleDawnPreview();assert.equal(queue.at(-1)[1].preview,true);assert.equal(notCleared.dawnRewardV1,undefined);
let art=[];ctx.giftaleDawnAuraArt(()=>{},()=>{},art);assert.match(art.join(''),/dawn-aura/);
assert.match(game,/giftaleFinalScene\(\)\}if\(win&&dungeonIds\[b.id\]==='world-tree'\)giftaleDawnCheck\(\)/);
assert.match(titles,/id:'beta-dawn-pioneer',name:'黎明の開拓者'/);
for (const f of ['auto-learning/index.html','auto-learning/sw.js']){const s=fs.readFileSync(f,'utf8');assert.match(s,/game\.js\?v=202-dev/);assert.match(s,/core\/titles\.js\?v=200-dev/)}
console.log('Dawn: eligibility, legacy saves, replay, idempotency, ownership, production gate, preview, art and version passed');
