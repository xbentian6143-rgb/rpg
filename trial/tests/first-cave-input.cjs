// Run with node tests/first-cave-input.cjs. Use the real board, input and spell resolution
// with a deterministic tap clock, stopping each cast at impact before the enemy acts.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8'),game=load('game');
let now=1000,html='',casts=0;
const noop=()=>'',ctx=vm.createContext({
 Date:{now:()=>now},screen:'battle',guideOpen:false,giftaleFlowActive:false,lastTap:null,
 esc:String,learnName:s=>s.core,learnEffectNames:{},giftaleKnownResistance:()=>null,
 giftaleIntroCastMark:noop,giftaleFunnelMark:noop,giftaleCaveBlock:noop,
 endgameResistance:()=>null,endgameDamageFactor:()=>1,achievementAdd:noop,achievementMax:noop,styleCast:noop,
 battleApi:()=>({rememberResistance:ctx.rememberEnemyResistance,save:noop,random:()=>.5}),
 runBattleFlow(iterator){
  casts++;
  while(!ctx.b.fx?.impacts||ctx.b.fx.phase==='charge'||ctx.b.fx.phase==='release'){
   if(iterator.next().done)break;
  }
 },
 render(){html=ctx.battleStage()}
});
for(const name of ['battleBar','statusLine','giftaleAimCaption','terrainGround','terrainObstacle','giftaleImpactClass',
 'giftaleArtUnit','battleAvatarMarkup','monsterArt','battleCellFx','giftaleBattleTrajectory','giftaleCaveHint','enemyCards'])ctx[name]=noop;
for(const file of ['data/learning-catalog','ui/enemy-feedback','core/learning','core/learning-performance','core/learning-tuning',
 'core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/onboarding','ui/journey-polish']){
 vm.runInContext(load(file),ctx,{filename:file+'.js'});
}
const select=(a,z)=>game.slice(game.indexOf(a),game.indexOf(z,game.indexOf(a)));
const lines=game.split('\n').filter(l=>/^(const panel=|const blocked=|function (calc|learnView|battleChar|gridCells|validAim|battleMemberAt|enemyNumber|battleStage|rememberEnemyResistance|resistanceBadge|canCastSelected|cast)\()/.test(l));
vm.runInContext([...lines,select('function aimGrid(','function moveGrid('),
 select('function giftaleInlineSpotlightPrompt(','function giftaleFirstCaveSpotlightPlan(')].join('\n'),ctx);
function start(index=0){
 const p=ctx.p={learning:ctx.learningCreate(53),giftaleIntro:'done',records:{},hp:100,mp:100,power:100,uses:{},spellUses:{}};
 const deck=p.learning.spells.map(s=>s.id);
 const b=ctx.b={id:0,floor:0,phase:'magic',turn:1,hp:80,mp:100,deck,selected:deck[index],pos:{x:3,y:4},aim:{x:1,y:6},
  effects:{},log:[],walls:[],fields:[],enemies:[{id:'slime',name:'スライム',hp:500,max:500,x:3,y:2,effects:{}}]};
 ctx.lastTap=null;casts=0;html='';
 return {p,b};
}
function tap(y,ms=100){now+=ms;ctx.aimGrid(3,y)}
const lesson=/data-spotlight-prompt[^>]*>.*?魔法発動.*?<\/aside>/;
for(const [index,y] of [[0,2],[1,3]]){ // For AoE, the selected tile is empty and the enemy is one tile north.
 const {b,p}=start(index);
 tap(y);
 assert.match(html,lesson);
 assert.match(html,/data-resistance-badge[^>]*>\?\?\?/);
 tap(y);tap(y);tap(y,800);tap(y);
 assert.equal(casts,0);
 assert.equal(b.mp,100);
 assert.equal(b.turn,1);
 assert.match(html,lesson);
 const button=html.match(/<button (?![^>]*disabled)[^>]*onclick="([^"]+)"[^>]*>魔法発動<\/button>/);
 assert.ok(button,'enabled cast button');
 vm.runInContext(button[1],ctx);
 assert.equal(casts,1);
 assert.ok(b.mp<100&&b.enemies[0].hp<500&&p.firstCaveGuideV1.hit);
 b.busy=false;b.fx=null;
 assert.match(ctx.giftaleFirstCaveUtilityPrompt(),/魔物図鑑/);
 tap(y);assert.doesNotMatch(html,lesson);tap(y);
 assert.equal(casts,2,'double tap restored after first hit');
}
for(const changes of [{tutorial:true},{id:1},{floor:2},{}]){
 const {p,b}=start();
 Object.assign(b,changes);
 if(!Object.keys(changes).length)p.records['grass-cave']={};
 tap(2);assert.doesNotMatch(html,lesson);tap(2);
 assert.equal(casts,1,'double tap outside lesson');
}
start(2);tap(4);tap(4);assert.equal(casts,1,'healing still works');
start();tap(0);tap(0);assert.equal(casts,0,'illegal aim');assert.doesNotMatch(html,lesson);
console.log('PASS: first cave single and area casts wait for the button, then restore double tap');
