// Real combat generators, card markup and cell effects with deterministic encounters.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const load=file=>fs.readFileSync('dist/'+file+'.js','utf8'),noop=()=>'';
const ctx=vm.createContext({assert,console,esc:s=>String(s).replaceAll('<','&lt;'),save:noop,awardBattleKill:noop,
 lastTap:null,styleCast:noop,styleDamage:noop,achievementAdd:noop,achievementMax:noop,effectName:String,learnName:s=>s.core,
 learnEffectNames:{},monsterArt:noop,statusLine:noop,end:()=>assert.fail('unexpected defeat')});
for(const id of ['data/definitions','core/endgame','data/learning-catalog','core/geometry','core/learning',
 'core/learning-performance','core/learning-tuning','core/renewal','core/battle','core/effects','core/learning-effects',
 'core/learning-battle','core/enemy-ai','core/turn-flow','core/spell-icons','core/presentation','ui/art-fx','ui/impact-marks','ui/battle-fx','ui/enemy-feedback'])
 vm.runInContext(load(id),ctx,{filename:id});
vm.runInContext(load('game').split('\n').filter(l=>/^(const partyKeys=|function\*? (battleChar|partyLoad|partyStore|partyFinishAction|partyPanel|battleCellFx|enemyNumber|enemyLabel|enemyCards|waitBattle)\()/.test(l)).join('\n'),ctx);
vm.runInContext(`
let b,p,e,battleSpeed=3;
function setTimeout(fn,ms){delay=ms}
function battleApi(){return {save,end,awardKill:awardBattleKill,tick:()=>{}}}
function setup(name,party=false){
 p={level:20,hp:500,mp:200,power:100,defense:100,uses:{},spellUses:{}};
 e={name,x:3,y:3,hp:2000,max:2000,range:2,atk:30,pattern:0,turn:0,effects:{}};
 b={id:12,phase:'enemy',floor:1,turn:1,hp:500,mp:100,pos:{x:3,y:4},deck:[],log:[],fields:[],walls:[],effects:{},enemies:[e]};
 if(party){
  b.party=['あなた','ジゼル','フェメア'].map((name,i)=>({name,hp:500,mp:100,character:p,
   pos:{x:3+i,y:4},effects:{},acted:i>0,deck:[]}));
  partyLoad(0);
 }
}
function play(random=()=>0){
 for(const ms of enemyActionFlow(p,b,e,awardBattleKill,random)){
  if(b.fx?.special){waitBattle(()=>{},ms);assert(delay>=650)}
 }
}
const notice=()=>enemyFeedback.notice(b);
const tile=()=>battleCellFx(b.pos.x,b.pos.y);
for(const [name,k,label,duration] of [['影蜘蛛','poison','毒',3],['魔導兵','burn','火傷',2],['星界兵','paralyze','麻痺',1]]){
 setup(name,true);play();
 assert.equal(b.effects[k].n,duration);
 assert(notice().includes(name)&&notice().includes('あなた')&&notice().includes(label));
 assert(tile().includes(label));
 if(k!=='paralyze'){
  const hp=b.hp;[...enemyPlayerStatus(p,b)];
  assert(tile().includes('−'+(hp-b.hp)));assert(notice().includes(label));
  b.effects.nullify={n:1,q:1};const now=b.hp;[...enemyPlayerStatus(p,b,()=>0)];
  assert(tile().includes('無効'));assert.equal(now,b.hp);
 }
 setup(name);e.effects.seal={n:2,q:1};play();assert.equal(notice(),'');assert(!b.effects[k]);
}
setup('石像兵');play();assert.deepEqual(b.pos,{x:3,y:5});assert(notice().includes('押し出し'));
assert(battleCellFx(3,4).includes('↓'));assert(tile().includes('移動'));
setup('石像兵');b.walls=[[3,5]];play();assert(!notice());assert.equal(b.pos.y,4);
setup('魔導兵',true);e.pattern=1;play();
assert.equal(e.chargeTarget,0);assert(enemyCards().includes('溜め → あなた'));assert(tile().includes('標的'));
assert.equal(b.log.filter(x=>x.includes('溜めた')).length,1);
b.party[0].hp=0;assert(enemyCards().includes('標的を再選択'));
b.party[0].hp=500;play(()=>.99);assert(notice().includes('溜め攻撃'));assert(!enemyCards().includes('溜め →'));
setup('石像兵');e.chargeTarget=0;b.pos={x:0,y:0};play();
assert(notice().includes('届かない'));assert(tile().includes('回避'));assert.equal(b.hp,500);
setup('星喰いの魔竜');e.pattern=1;e.boss=true;play();
assert(notice().includes('大技予告'));assert(enemyCards().includes('あと1行動'));
const locked=JSON.stringify(e.warning);assert.equal(e.warning.length,25);
b.pos={x:0,y:0};play();assert(!enemyCards().includes('大技まで'));assert(notice().includes('対象なし'));assert.equal(JSON.stringify(b.fx.cells),locked);assert.equal(b.hp,500);
// The next ordinary boss action is an immediate area attack; the same red
// footprint exists before damage and is not stored as a future warning.
setup('星喰いの魔竜',true);e.pattern=1;e.boss=true;e.turn=1;
b.party[2].pos={x:6,y:0};let preview=false;
for(const ms of enemyActionFlow(p,b,e,awardBattleKill,()=>.99)){
 if(b.fx?.special==='areaHit'&&!b.fx.impacts.length){preview=true;assert.equal(b.hp,500);assert.equal(b.fx.cells.length,25);assert.equal(b.fx.rangeCells.length,25)}
}
assert(preview);assert(!e.warning);assert.equal(b.hp,476);assert.equal(b.party[1].hp,476);assert.equal(b.party[2].hp,500);
assert.equal(b.fx.impacts.length,2);assert.equal(b.fx.rangeCells.length,25);
// Charge locks the same footprint and fires on the very next enemy action.
setup('星喰いの魔竜',true);e.pattern=1;e.boss=true;play(()=>.99);
const chargeCells=JSON.stringify(e.warning);b.party[2].pos={x:6,y:0};play(()=>.99);
assert.equal(b.hp,425);assert.equal(b.party[1].hp,425);assert.equal(b.party[2].hp,500);assert.equal(JSON.stringify(b.fx.cells),chargeCells);
assert(!e.warning);assert.equal(e.warningDelay,undefined);
// Seal suppresses the new boss skill, and a normal foe remains single target.
setup('星喰いの魔竜',true);e.boss=true;e.pattern=1;e.turn=1;e.effects.seal={n:2,q:1};play(()=>.99);
assert.equal(b.hp,470);assert.equal(b.party[1].hp,500);
setup('魔導兵',true);play(()=>.99);assert.equal(b.hp,470);assert.equal(b.party[1].hp,500);
setup('星喰いの魔竜',true);e.warning=b.party.map(m=>({...m.pos}));e.warningDelay=1;
b.party[1].mp=3;b.party[1].effects.shield={n:1,q:.2};b.party[2].mp=0;
assert(partyPanel().includes('障壁 1ターン'));
assert(!partyPanel().includes('最大15'));
play();
assert(notice().includes('ジゼル 15軽減'));
assert(notice().includes('障壁消費'));
assert(!partyPanel().includes('障壁 1ターン'));
const shieldFx={shields:[{name:'<本人>',amount:45,turns:2},{name:'仲間',amount:18,turns:2}]};
assert.match(enemyFeedback.notice({fx:shieldFx}),/障壁付与 2ターン.*&lt;本人>.*仲間/);
assert(!enemyFeedback.notice({fx:shieldFx}).includes('最大'));
assert.equal(enemyFeedback.notice({fx:{shields:[]}}),'');
assert.deepEqual(b.fx.impacts.map(h=>h.mpLost||0),[10,3,0]);
assert(notice().includes('2人 合計 MP−13'));assert(tile().includes('MP−10'));
assert(battleCellFx(4,4).includes('MP−3'));assert(battleCellFx(4,4).includes('gt-blocked'));
assert(!battleCellFx(5,4).includes('ef-loss'));
setup('星喰いの魔竜');b.effects.nullify={n:1,q:1};play();
assert.equal(b.mp,100);assert(!notice().includes('吸収'));
for(const count of [1,2,3]){
 setup('星界兵',true);
 e.effects.freeze={n:2,q:1};
 for(const [i,m] of b.party.entries()){
  if(i===1||count===3)m.effects.paralyze={n:1,q:1};
  if(count===1&&i!==1)m.hp=b.hp=0;
 }
 let rally=false;
 for(const step of partyFinishAction())if(b.fx?.special==='rally')rally=notice().includes('行動可能');
 assert.equal(rally,count!==2);
 assert.equal(partyPanel().includes('麻痺で行動不能'),count===2);
 assert.equal(b.log.some(s=>s.includes('麻痺で行動不能')),count===2);
 assert.equal(b.party[1].acted,count===2);
 assert(!JSON.stringify(b.party).includes('paralyze'));
 settlePartyEffects(b);
 assert(!partyParalysisSkips.has(b.party[1]));
}
setup('石像兵');b.id=D.findIndex((d,i)=>endgameStage(i)?.type==='tower');
assert(b.id>=0);e.effects.freeze={n:3,q:1};b.effects.paralyze={n:1,q:1};
let skips=0;
for(const ms of enemyPhase(p,b,battleApi()))if(b.fx?.special==='skip'){
 assert(notice().includes('麻痺で行動不能'));assert(tile().includes('麻痺'));skips++;
}
assert.equal(skips,1);assert.equal(b.phase,'move');assert.equal(b.turn,2);
for(const blocked of [false,true]){
 setup('塔覇竜アストラル');e.hp=1001;
 if(blocked)e.effects.seal={n:1,q:1};
 p.learning=learningCreate(53);const s=p.learning.spells[0];b.deck=[s.id];b.phase='magic';b.aim={x:e.x,y:e.y};
 [...learningResolveCast(p,b,s.id,{awardKill:awardBattleKill,random:()=>.99})];
 assert(e.hp<=1000);assert.equal(endgameDamageFactor(e),1);
 assert.equal(notice().includes('30%軽減'),!blocked);
 assert.equal(battleCellFx(e.x,e.y).includes('ef-armor'),!blocked);
}
console.log('PASS: statuses, timing, push, charge, warnings, AOE drain, paralysis and pre-hit armor');
`,ctx);
