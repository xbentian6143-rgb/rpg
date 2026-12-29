function battleMaxHP(p,b){return Math.max(1,p.hp-(b.hpSacrifice||0))}
function canPayHP(p,b,c){return (c.hpCost||0)<battleMaxHP(p,b)}
const battleBlocked=(b,x,y)=>!inside(x,y)||b.walls.some(w=>w[0]===x&&w[1]===y)||b.fields.some(w=>w.x===x&&w.y===y&&w.kind==='wall');
const battleOccupied=(b,x,y)=>b.enemies.some(e=>e.hp&&e.x===x&&e.y===y)||b.pos.x===x&&b.pos.y===y||!!b.party?.some((m,i)=>i!==b.actor&&m.hp&&m.pos.x===x&&m.pos.y===y);
function battleWallOccupied(b,x,y){
 return battleOccupied(b,x,y)||!!b.party?.some((m,i)=>i!==b.actor&&m.pos?.x===x&&m.pos?.y===y);
}
function battleValidAim(b,s,a){let d=dist(b.pos,a);return directional(s)?d===1:d<=rangeOf(s)+(b.effects?.rangebuff?Math.max(1,Math.round(b.effects.rangebuff.q)):0)}
function clearRay(b,from,to){let dx=to.x-from.x,dy=to.y-from.y,n=Math.max(Math.abs(dx),Math.abs(dy));for(let i=1;i<=n;i++)if(battleBlocked(b,Math.round(from.x+dx*i/n),Math.round(from.y+dy*i/n)))return false;return true}
function battleCells(b,s,aim=b.aim){let dx=aim.x-b.pos.x,dy=aim.y-b.pos.y,dir=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||-1];return offsets(s,dir).map(([x,y])=>({x:aim.x+x,y:aim.y+y})).filter(v=>inside(v.x,v.y)&&!battleBlocked(b,v.x,v.y)&&(!(directional(s)||rangeOf(s)<2)||clearRay(b,b.pos,v)))}
function moveReach(b,origin,limit){let q=[{...origin,steps:0,path:[]}],seen=new Set([origin.x+','+origin.y]);for(let i=0;i<q.length;i++){let c=q[i];if(c.steps>=limit)continue;for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let x=c.x+dx,y=c.y+dy,k=x+','+y;if(seen.has(k)||battleBlocked(b,x,y)||battleOccupied(b,x,y))continue;seen.add(k);q.push({x,y,steps:c.steps+1,path:[...c.path,{x,y}]})}}return q.slice(1)}
function moveLimit(base,effects){return effects?.root?0:Math.max(0,base+(effects?.movebuff?learningArtDistance(effects.movebuff.q):0)-(effects?.slow?learningArtDistance(effects.slow.q):0))}
function playerReach(b){return moveReach(b,b.pos,moveLimit(2,b.effects))}
function combatActor(b){return b.party?.[b.actor]?.name||'主人公'}
function combatEnemy(b,e){return e.name+' '+(b.enemies.indexOf(e)+1)}
function resolveMove(b,dx,dy){if(b.busy||b.done||b.phase!=='move')return;let x=b.pos.x+dx,y=b.pos.y+dy;if(!playerReach(b).some(v=>v.x===x&&v.y===y))return;b.moveOrigin={...b.pos};b.pos={x,y};b.phase='magic';b.log.unshift(combatActor(b)+'は移動した');return true}
function resolveCast(p,b,i,calc,discover,applyEffect,xp){if(!b||b.done||b.busy||b.phase!=='magic'||!b.deck.includes(i))return;let s=spellById(p,i), live=b.enemies.filter(e=>e.hp>0), c=calc(s,live.length);if(!c||c.mp>b.mp||!canPayHP(p,b,c))return;if(!battleValidAim(b,s,b.aim))return;let cells=battleCells(b,s);if(c.e==='wall'){if(battleWallOccupied(b,b.aim.x,b.aim.y))return;cells=cells.filter(v=>!battleWallOccupied(b,v.x,v.y));if(!cells.length)return}let targets=live.filter(e=>cells.some(v=>v.x===e.x&&v.y===e.y));if(c.e==='dash'&&(battleBlocked(b,b.aim.x,b.aim.y)||battleOccupied(b,b.aim.x,b.aim.y)))return;discover(s,c,live.length,p.level,'戦闘・耐性なし換算');b.busy=true;b.fx={attr:+c.k[0],hits:{},message:s.name+' が発動！'};b.mp-=c.mp;if(c.hpCost){b.hpSacrifice=(b.hpSacrifice||0)+c.hpCost;b.hp=Math.min(b.hp,battleMaxHP(p,b));b.log.unshift('最大HP −'+c.hpCost+'（残り '+battleMaxHP(p,b)+'）')}b.turn++;applyEffect(c,targets,cells);let earned=0, base=Math.round(rewards[D[b.id][1]-1]*[.2,.3,.5][b.floor]), size=b.enemies.length;for(let e of targets){let res=resistance(e,c.k);if(c.e==='pierce')res=Math.max(res,.7);let d=calc(s,Math.max(1,targets.length),res).d;if(s.core)continue;if(c.e==='gravity')d+=Math.round(e.hp*.2);if(e.effects?.break)d=Math.round(d*(1+.25*e.effects.break.q));if(e.effects?.erode)d=Math.max(d,Math.round(c.d*.5));if(b.effects?.boost)d=Math.round(d*(1+.25*b.effects.boost.q));e.hp=Math.max(0,e.hp-d);b.fx.hits[b.enemies.indexOf(e)]=d;b.log.unshift(s.name+' → '+e.name+' '+d+'ダメージ');if(!e.hp){p.seen[e.id].kills++;let idx=b.enemies.indexOf(e);earned+=Math.floor(base*(idx+1)/size)-Math.floor(base*idx/size)}}p.uses[c.k]=(p.uses[c.k]||0)+1;p.spellUses[spellKey(s)]=(p.spellUses[spellKey(s)]||0)+1;xp(earned);return true}
// Resistance v3: fixed species profiles in percent. Unlisted attributes are neutral.
const resistanceVersion=3;
const resistanceBasicCores=Object.freeze(['fire','water','wind','earth','thunder']);
const resistanceSteps=Object.freeze([0,35,60,80,100,120,150,180,200,240,300]);
function resistanceCore(k){const key=String(k);return /^[0-4]$/.test(key)?resistanceBasicCores[Number(key)]:key}
// The first cave guardian deliberately blocks all basic elements to trigger the
// scripted awakening. Every non-basic attack is neutral against that species.
// All other story profiles have meaningful but surmountable affinities;
// in particular no more than one basic element is below 80% in chapter 1–5.
const storyResistanceProfiles=Object.freeze({
 slime:{},
 goblin:{fire:120,water:80,wind:120,earth:80,poison:120,light:120},
 golem:{fire:0,water:0,wind:0,earth:0,thunder:0},
 wolf:{fire:120,wind:80,earth:120,ice:60,plant:120,poison:150,sound:120},
 spider:{fire:150,water:150,wind:150,earth:150,thunder:150,ice:80,plant:80,dark:80,poison:80,crystal:80},
 forest_lord:{fire:150,water:100,wind:100,earth:100,thunder:100,ice:150,lava:180,plant:60,poison:80,light:120,life:80,sound:120},
 fire_lizard:{fire:60,water:150,wind:120,earth:120,ice:180,lava:35,plant:80,poison:120},
 flame_soldier:{fire:35,water:180,wind:100,earth:150,thunder:80,blast:80,ice:200,lava:35,plant:60,crystal:120},
 flame_dragon:{fire:35,water:240,wind:120,earth:150,thunder:80,ice:200,lava:35,plant:60,blast:80,gravity:120,crystal:120},
 water_spirit:{fire:80,water:35,wind:120,earth:120,thunder:180,ice:150,plant:120,lava:80,poison:60,life:120},
 sea_serpent:{fire:80,water:60,wind:100,earth:120,thunder:180,ice:150,lava:80,plant:120,poison:80,sound:120},
 sea_king:{fire:80,water:35,wind:120,earth:150,thunder:240,ice:180,lava:60,plant:120,poison:80,crystal:80,gravity:150,sound:120},
 thunder_bird:{fire:120,water:120,wind:80,earth:150,thunder:35,ice:150,magnet:180,gravity:150,plant:80,sound:120},
 storm_knight:{fire:120,water:150,wind:80,earth:180,thunder:35,magnet:200,blast:120,gravity:150,crystal:80},
 sky_dragon:{fire:120,water:150,wind:60,earth:180,thunder:80,ice:150,magnet:120,gravity:240,sound:150,plant:80},
 demon_knight:{fire:120,water:80,wind:100,earth:150,thunder:120,light:180,dark:35,poison:60,magnet:180,crystal:80,gravity:120},
 ancient_dragon:{fire:60,water:120,wind:150,earth:80,thunder:120,ice:180,lava:35,plant:100,light:120,gravity:150,sound:120},
 demon_king:{fire:180,water:80,wind:150,earth:60,thunder:80,blast:120,ice:80,lava:150,plant:100,light:240,dark:35,poison:60,crystal:120,magnet:200,sound:80,gravity:120,time:150,life:80,void:150},
 '双星の守護竜':{fire:80,water:120,wind:150,earth:80,thunder:60,ice:150,lava:80,light:60,dark:180,crystal:180,magnet:150,gravity:180,time:120,life:80,void:240},
 '幻影の魔王':{fire:120,water:80,wind:180,earth:60,thunder:120,blast:80,light:240,dark:35,poison:60,crystal:120,sound:200,gravity:120,void:150},
 '終焉の魔王':{fire:150,water:80,wind:80,earth:120,thunder:60,ice:120,light:180,dark:180,crystal:80,sound:120,gravity:150,time:150,life:60,void:240},
 '骸骨兵':{fire:150,water:100,wind:120,earth:120,thunder:80,light:240,dark:35,poison:60,blast:180,sound:150,life:150},
 '魔導兵':{fire:120,water:150,wind:100,earth:80,thunder:120,crystal:60,magnet:180,sound:150,light:80,dark:120,void:150},
 '石像兵':{fire:80,water:150,wind:120,earth:60,thunder:80,blast:180,plant:150,magnet:80,gravity:150,crystal:60,sound:180},
 '氷狼':{fire:180,water:80,wind:120,earth:100,thunder:120,ice:35,lava:240,poison:120,plant:80},
 '白銀の巨人':{fire:180,water:80,wind:80,earth:60,thunder:150,blast:150,ice:35,lava:240,plant:80,crystal:80,magnet:200,gravity:150,sound:180},
 '影蜘蛛':{fire:150,water:120,wind:100,earth:80,thunder:120,light:240,dark:35,poison:35,ice:120,plant:80,sound:150},
 '月光鳥':{fire:120,water:80,wind:60,earth:150,thunder:120,ice:150,light:35,dark:180,gravity:200,sound:120,life:60},
 '月影の魔王':{fire:120,water:80,wind:150,earth:80,thunder:60,ice:120,light:240,dark:35,poison:60,crystal:150,sound:180,time:150,void:150},
 '黒騎士':{fire:150,water:80,wind:80,earth:120,thunder:150,blast:120,light:240,dark:35,poison:60,magnet:180,gravity:120},
 '忘却の王':{fire:150,water:120,wind:80,earth:150,thunder:80,blast:180,light:300,dark:35,poison:35,crystal:120,sound:150,time:60,life:180,void:150},
 '星狼':{fire:80,water:120,wind:120,earth:150,thunder:60,ice:150,light:60,dark:150,sound:150,gravity:180,time:120},
 '星界兵':{fire:120,water:80,wind:120,earth:150,thunder:80,light:60,dark:150,crystal:35,magnet:180,sound:120,gravity:150,void:180},
 '虚空竜':{fire:80,water:120,wind:150,earth:60,thunder:100,light:180,dark:80,poison:60,crystal:150,gravity:180,time:180,life:120,void:35},
 '星界の巨人':{fire:80,water:120,wind:80,earth:150,thunder:60,blast:150,light:60,dark:150,crystal:35,magnet:180,gravity:240,sound:150,void:180},
 '虚空の守護竜':{fire:80,water:150,wind:120,earth:60,thunder:80,ice:120,light:180,dark:80,gravity:240,time:180,crystal:150,life:150,void:35},
 // Keep the World Tree guardian's existing resistant / weak element identities.
 '境界の魔王':{fire:80,blast:80,ice:80,lava:150,earth:120,light:150,dark:120,poison:120,crystal:80,sound:80,gravity:80,time:150}
});
function resistance(e,k){
 const core=resistanceCore(k),special=endgameResistance(e,core);
 if(special!==null)return special;
 const id=e.id||monsterId(e.name);
 const profile=Object.hasOwn(storyResistanceProfiles,id)?storyResistanceProfiles[id]:null;
 return (profile&&Object.hasOwn(profile,core)?profile[core]:100)/100;
}
function enemyRange(name){return endgameMonster(name)?.range??(({goblin:2,flame_soldier:4,thunder_bird:3,storm_knight:2,demon_knight:1,魔導兵:4,星界兵:4,月光鳥:3})[monsterId(name)]||1)}
function enemyAttack(name,atk){return Math.max(1,Math.round(atk*[0,1,.8,.65,.5][enemyRange(name)]))}
const terrainRules=[[1,3,0],[4,7,0],[3,5,1],[4,6,2],[0,2,0],[4,6,3],[3,5,3],[4,7,0],[2,4,2],[3,5,0],[4,6,0],[5,8,2],[0,2,0],[3,5,1],[2,4,3]];
function generateBattleLayout(id,enemies,count,r=Math.random){let [lo,hi,mode]=terrainRules[id]||terrainRules[0],all=Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)})),key=c=>c.y*7+c.x,dist2=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);for(let attempt=0;attempt<300;attempt++){let used=new Set(),pick=pool=>{let a=pool.filter(c=>!used.has(key(c)));if(!a.length)return null;let c=a[Math.floor(r()*a.length)];used.add(key(c));return {...c}},cx=2+Math.floor(r()*3),allies=Array.from({length:count},()=>pick(all.filter(c=>c.y>=4&&Math.abs(c.x-cx)<=2)));let foes=enemies.map(e=>pick(all.filter(c=>c.y<= (e.boss||e.range>=3?1:3)&&(!e.boss||c.x>=2&&c.x<=4)&& (e.boss||e.range>=3||c.y>=1)&&allies.every(a=>dist2(a,c)>=3))));if(foes.some(c=>!c))continue;let n=lo+Math.floor(r()*(hi-lo+1)),walls=[];while(walls.length<n){let pool=all.filter(c=>c.y>=1&&c.y<=4&&!used.has(key(c))&&(mode!==1||c.y>=2)&&(mode!==2||c.x===1||c.x===5||c.x===2||c.x===4));if(mode===3&&walls.length+1<n)pool=pool.filter(c=>c.x!==3&&!used.has(key({x:6-c.x,y:c.y})));let c=pick(pool);if(!c)break;walls.push(c);if(mode===3&&walls.length<n&&c.x!==3&&!used.has(key({x:6-c.x,y:c.y}))){let m={x:6-c.x,y:c.y};used.add(key(m));walls.push(m)}}if(walls.length!==n)continue;let blocked=new Set(walls.map(key)),seen=new Set([key(allies[0])]),q=[allies[0]];for(let i=0;i<q.length;i++){let c=q[i];for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let v={x:c.x+dx,y:c.y+dy};if(v.x<0||v.x>6||v.y<0||v.y>6||blocked.has(key(v))||seen.has(key(v)))continue;seen.add(key(v));q.push(v)}}if(seen.size!==49-walls.length)continue;return {allies,foes,walls:walls.map(c=>[c.x,c.y])}}return {allies:Array.from({length:count},(_,i)=>({x:[2,4,0,6][i],y:6})),foes:enemies.map((e,i)=>({x:[3,1,5,3,0,6,2,4][i],y:[1,2,2,0,1,1,0,0][i]})),walls:[[1,3],[5,3]]}}
function clearEnemyCharge(e){
 delete e.warning;delete e.warningDelay;delete e.warningPower;delete e.chargeTarget;
}
// Range-based ATK scaling belongs to the species, not the boss's extra reach.
// A golem in the tower can still be an ordinary one-tile enemy.
function applyBossRange(e){if(e.boss)e.range=Math.max(2,e.range||1)}
function initializeBattleFloor(p,b){
 learningResetAcceleration(b);
 const floors=D[b.id][2],stage=endgameStage(b.id);
 const bossFloor=b.floor===floors.length-1&&(!stage||stage.boss);
 b.enemies=renewalStoryEncounters(b.id,b.floor,floors[b.floor]).map(([name,hp,atk,pattern],i)=>{
  const e={id:monsterId(name),name,hp,max:hp,atk:enemyAttack(name,atk),pattern,turn:0,range:enemyRange(name),boss:!!bossFloor&&i===0};
  applyBossRange(e);
  return e;
 });
 b.pos={x:3,y:6};b.phase='move';b.stairs={x:3,y:0};b.moveOrigin=null;b.walls=[[1,3],[5,3]];b.fields=[];b.aim={x:3,y:4};b.selected=b.deck[0];let layout=generateBattleLayout(b.id,b.enemies,b.party?.length||1);b.spawnAllies=layout.allies;b.pos={...layout.allies[0]};b.aim={x:b.pos.x,y:b.pos.y-1};b.walls=layout.walls;b.enemies.forEach((e,i)=>Object.assign(e,layout.foes[i]));b.effects={};for(let e of b.enemies)p.seen[e.id]={hp:e.max,kills:p.seen[e.id]?.kills||0};}
function finishBattle(p,b,win){if(b.busy)return;b.done=true;b.win=win;if(win){let r=p.records[dungeonIds[b.id]]||{count:0,level:b.startLevel,turn:b.turn};r.count++;r.level=Math.min(r.level,b.startLevel);r.turn=Math.min(r.turn,b.turn);if(endgameStage(b.id)?.type==='raid'&&b.raidLayoutVersion===2){let v=r.raidV2??={count:0,level:b.startLevel,turn:b.turn};v.count++;v.level=Math.min(v.level,b.startLevel);v.turn=Math.min(v.turn,b.turn)}p.records[dungeonIds[b.id]]=r}return true}
function beginEnemyPhase(b,tick){for(let e of b.enemies)if(e.hp&&b.fields.some(f=>f.kind==='field'&&f.x===e.x&&f.y===e.y)){e.effects??={};e.effects.burn={n:1,q:b.fields.find(f=>f.kind==='field'&&f.x===e.x&&f.y===e.y).q}}tick();b.fields=b.fields.filter(f=>f.kind==='wall'||--f.n>0);}
function finishEnemyPhaseFields(b){b.fields=b.fields.filter(f=>f.kind!=='wall'||--f.n>0)}
