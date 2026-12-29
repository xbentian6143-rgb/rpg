// Exercise the live encounter catalogue, enemy turns, board markup and sound dispatch.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync('dist/'+name+'.js','utf8'),noop=()=>'';
const ctx=vm.createContext({
 assert,console,screen:'battle',lastTap:null,esc:String,save:noop,awardBattleKill:noop,
 styleDamage:noop,achievementAdd:noop,achievementMax:noop,effectName:String,
 giftaleCaveResistanceLesson:()=>false,terrainGround:noop,terrainObstacle:noop,
 statusLine:noop,battleAvatarMarkup:noop,monsterArt:noop,giftaleCaveHint:noop,
 giftaleIcons:{color:()=>'#8dffc2'},giftaleImpactDefaults:{},
 end:()=>assert.fail('unexpected battle end')
});
for(const name of ['data/definitions','core/endgame','data/learning-catalog','ui/enemy-feedback','core/geometry',
 'core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/battle',
 'core/effects','core/learning-effects','core/learning-battle','core/enemy-ai','core/turn-flow',
 'core/presentation','ui/art-fx','ui/battle-fx','ui/journey-polish'])vm.runInContext(load(name),ctx,{filename:name});
vm.runInContext(load('game').split('\n').filter(l=>/^(const (partyKeys|blocked)=|function\*? (battleChar|partyLoad|partyStore|partyFinishAction|battleStage|battleBar|battleMemberAt|battleCellFx|enemyNumber|enemyLabel|enemyCards|waitBattle)\()/.test(l)).join('\n'),ctx);
const observe=load('core/audio').split('\n').find(l=>l.includes('function observe(b)'));
vm.runInContext(`
function setTimeout(fn,ms){delay=ms}
let lastBattle,fxRef,fxCells,fxImpact,lastStep,battleSpeed=1,delay=0;
const sounds=[],effect=key=>sounds.push(key);
${observe}
function battleApi(){return {save,end,awardKill:awardBattleKill,tick:()=>tickBattleEffects(p,b,awardBattleKill,effectName)}}
function enemy(name,max,hp=max-500,x=3){return {name,max,hp,x,y:3,range:1,atk:10,pattern:0,turn:0,effects:{}}}
function setup(...enemies){
 p={hp:500,defense:100,power:100,mp:100,uses:{},spellUses:{}};
 b={phase:'enemy',turn:1,id:8,floor:2,hp:500,mp:100,pos:{x:3,y:4},fields:[],walls:[],deck:[],log:[],effects:{},enemies};
 sounds.length=0;
}
function action(){return enemyActionFlow(p,b,b.enemies[0],awardBattleKill,()=>.9)}
function checkStep(iterator,target,gain,core){
 const before=target.hp,step=iterator.next(),f=b.fx;
 assert.equal(f.kind,'enemy-heal');assert.equal(f.core,core);
 assert.equal(target.hp,before+gain);assert(target.hp<=target.max);
 assert.deepEqual(f.impacts,[{x:target.x,y:target.y,heal:gain}]);
 assert.equal(b.log[0],f.message);assert(f.message.includes(target.name));assert(f.message.endsWith('HP +'+gain));
 assert.equal(giftaleImpactClass(f,target.x,target.y,target),'');
 const board=battleStage();
 assert(board.includes(f.message));assert(board.includes('gt-rise-up'));assert(board.includes('gt-hp'));
 assert.equal(board.split('<b>+'+gain+'</b>').length,2);assert.equal(board.split('enemy-recovering').length,2);
 assert.doesNotMatch(board,/enemy-fx|attack-source|giftale-hit|damage-enemy/);
 observe(b);observe(b);assert.deepEqual(sounds,['heal']);
 for(battleSpeed of [.75,1,2,3]){waitBattle(()=>{},step.value);assert(delay>=650);if(battleSpeed===1)assert(delay>=900)}
}
const rates={'聖域の試練主':.03,'忘却の王':.03,'封印門の守護竜':.03,'世界樹の守護者':.03,
 '深淵の海晶竜':.03,'潮鱗の守塔獣':.015,'天輪の聖魔獣':.02};
const found=new Set();
for(const [id,d] of D.entries())for(const [floor,pack] of d[2].entries()){
 for(const [name,max] of renewalStoryEncounters(id,floor,pack)){
  const abilities=endgameMonster(name)?.abilities||enemySpecials[storyLegacyMonster(name)]||[];
  if(!abilities.includes('regen'))continue;
  found.add(name);
  const e=enemy(name,max);
  setup(e);b.id=id;b.floor=floor;
  checkStep(action(),e,Math.round(max*rates[name]),'@regen');
  assert(b.log[0].includes('自己再生'));
  if(name==='聖域の試練主'){assert.equal(max,2250);assert.equal(b.fx.impacts[0].heal,68)}
 }
}
assert.deepEqual([...found].sort(),Object.keys(rates).sort());
// Regeneration is capped and still followed by the normal attack in both turn loops.
for(const party of [false,true]){
 const e=enemy('聖域の試練主',2250,2240);setup(e);
 if(party){
  b.actor=0;b.party=[0,1,2].map(i=>({name:'味方'+i,hp:500,mp:100,character:p,deck:[],pos:{x:3+i,y:4},acted:i!==0,effects:{}}));
 }
 const turn=party?partyFinishAction():enemyPhase(p,b,battleApi());
 checkStep(turn,e,10,'@regen');
 while(!turn.next().done)observe(b);
 assert.equal(e.hp,2250);assert.equal(b.hp,490);assert.equal(b.phase,'move');
 assert.equal(sounds.filter(s=>s==='heal').length,1);assert(sounds.includes('hurt'));
}
for(const status of ['block','seal','full','dead']){
 const e=enemy('聖域の試練主',2250);setup(e);
 if(status==='full')e.hp=e.max;else if(status==='dead')e.hp=0;else e.effects[status]={n:1,q:1};
 const before=e.hp;
 for(const step of action())assert.notEqual(b.fx.kind,'enemy-heal');
 assert.equal(e.hp,before);assert(!b.log.some(s=>s.includes('自己再生')));
}
const bird=enemy('月光鳥',1000,200,2),ally=enemy('古代竜',1000,600);
setup(bird,ally);
const turn=action();checkStep(turn,ally,100,'@cure');
assert.equal(battleCellFx(bird.x,bird.y),'');assert(battleCellFx(ally.x,ally.y).includes('+100'));
assert(b.log[0].includes('月光鳥 1 の治癒'));assert.equal(bird.hp,200);assert(turn.next().done);
ally.effects.block={n:1};setup(bird,ally);action().next();assert.notEqual(b.fx.kind,'enemy-heal');
console.log('PASS: 7 regenerating enemies, Moonbird, actual HP, solo/party turns, prevention, board, sound and speeds');
`,ctx);
