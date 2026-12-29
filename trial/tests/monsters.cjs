// Run with node tests/monsters.cjs from the Site root.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const game=code('game'),release=code('core/release');
const ctx=vm.createContext({assert,checkPng(m){
 const bytes=fs.readFileSync('dist/media/monsters/'+m.file);
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(bytes.readUInt32BE(16),m.width);assert.equal(bytes.readUInt32BE(20),m.height);
 assert.equal(bytes[25],6,'RGBA only');
}});
for (const f of ['data/definitions','core/endgame','data/monster-assets','ui/monster-art','core/boss-art'])vm.runInContext(code(f),ctx);
vm.runInContext(game.slice(game.indexOf('function monsterArt('),game.indexOf('function enemyNumber('))+
 release.slice(release.indexOf('function giftaleAchievementNested('),release.indexOf('function giftaleTitleArt(')),ctx);
vm.runInContext(`
const count=new Set();
for(const m of giftaleMonsterAssets){
 checkPng(m);
 assert.equal(monsterId(m.name),m.giftaleId);
 const src=monsterArt(m.name);
 assert(src.includes('href="media/monsters/'+m.file+'"'),m.name);
 assert.equal(src,monsterArt(m.name,3));
 assert.equal(src,monsterArt(m.giftaleId));
 assert.equal(src,monsterArt(m.id));
 count.add(m.file);
}
assert.equal(count.size,52);
const active=D.flatMap(d=>d[2].flat().map(e=>e[0]));
assert.equal(new Set(active).size,52);
for(const name of active)assert(monsterArt(name).includes('data-monster='),name);
for(const [previous,current] of Object.entries(storyMonsterNames))assert.equal(monsterArt(previous),monsterArt(current));
for(const [name,m] of endgameMonsters)assert.equal(monsterArt(name),monsterArt(m.boss));
assert.equal(monsterArt('ドラゴン'),monsterArt('炎竜'));
assert(monsterArt('初見の新種').startsWith('<svg'));
for(const id of [5,95,96,97,98,99]){
 const name=D[id][2].at(-1)[0][0];
 const image=giftaleMilestoneArt({name,dungeonId:id});
 assert(image.includes('media/monsters/'+giftaleCreatures.resolve(name).file),name);
}
`,ctx);
const demo=vm.runInNewContext(code('ui/awake-examples')+';monsterArt()');
assert.equal(demo,vm.runInContext("monsterArt('スライム')",ctx));
console.log('PASS: unique sprites for all 52 monsters, every encounter and old name, title, demo, milestone cards');
