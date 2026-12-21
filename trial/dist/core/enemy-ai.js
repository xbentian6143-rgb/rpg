// Feedback is tied to the actual resolution, not a second roll or a preview.
function enemyTriggerLabel({x,y},text){return {x,y,text,tone:'good'}}
function* preventedEnemyEffect(b,target,label,detail){
 const message=combatEnemy(b,target)+'：'+detail;
 b.log.unshift(message);
 b.fx={kind:'notice',cells:[],impacts:[],message,labels:[enemyTriggerLabel(target,label)]};
 yield 650;
}
// The center moves with the marked member. The fast attack only uses the current tile.
const enemyAttackPatterns=[[1],[0,1],[0,0,1],[.4,1],[.4,0,1]];
function bossAttackArea(b,e,pos=b.pos){
 const radius=endgameWarning(e)?.radius??(b.id>=12?2:1);
 return Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)})).filter(v=>radius>=2?Math.abs(v.x-pos.x)<=radius&&Math.abs(v.y-pos.y)<=radius:dist(v,pos)<=radius);
}
function bossInstantArea(b,e){
 if(!e.boss||b.tutorial||e.effects?.seal||e.warning||e.chargeTarget!=null)return null;
 const seq=enemyAttackPatterns[e.pattern]||enemyAttackPatterns[0],hit=seq[e.turn%seq.length];
 // With a separate quick sweep, the full-power slot stays a single strike.
 return hit>0&&!(hit===1&&seq.includes(.4))?bossAttackArea(b,e):null;
}
function enemyBaseMove(e){
 return endgameMonster(e.name)?.move??(/スライム|ゴーレム|石像兵|魔導兵|星界兵/.test(e.name)?1:/狼|蜘蛛|鳥/.test(e.name)?3:2);
}
function enemyStopped(e,random){
 return e.effects?.freeze||e.effects?.paralyze&&random()<.3;
}
// Resolve the same center and footprint for the board, wind-up preview and hit.
function bossWarningState(b,e){
 if(!e.hp||!e.warning||e.effects?.seal)return null;
 const index=e.chargeTarget;
 // Warnings saved before tracking was introduced finish on their original tiles.
 if(index==null)return {cells:e.warning};
 const member=b.party?.[index];
 // Before partyStore (including a move preview or undo), b is authoritative.
 const target=index===(b.actor??0)?b:member;
 const name=member?.name||combatActor(b);
 if(!target?.hp)return {index,name,reason:'標的が戦闘不能',cells:[]};
 // moveReach is breadth-first. Stop at the first clear firing tile, never
 // walking through walls or occupied tiles or pursuing a nearer party member.
 const aim=target.pos,range=e.range||1;
 const canFire=cell=>dist(cell,aim)<=range&&clearRay(b,cell,aim);
 let path=[];
 if(!canFire(e)){
  const steps=moveLimit(enemyBaseMove(e),e.effects);
  const spot=steps&&moveReach(b,e,steps).find(canFire);
  if(!spot)return {index,name,reason:dist(e,aim)>range?'射程外':'障害物で遮断',cells:[]};
  path=spot.path;
 }
 return {index,name,path,cells:bossAttackArea(b,e,aim)};
}
function resolveEnemyAction(p,b,e,awardKill,random=Math.random,warning){
 if(!e.hp)return false;
 // The animated path has already checked incapacitation and walked the route.
 // Standalone resolutions perform the same checks once, without animation.
 if(warning===undefined){
  if(enemyStopped(e,random)){b.log.unshift(e.name+' は行動不能');return false}
  warning=bossWarningState(b,e);
  if(warning?.path?.length)Object.assign(e,warning.path.at(-1));
 }
 const pending=warning?.cells,power=e.warningPower,instant=bossInstantArea(b,e);
 const charged=!warning&&!e.effects?.seal&&e.chargeTarget!=null;
 if(e.warning||e.chargeTarget!=null)clearEnemyCharge(e);
 if(warning?.reason){
  const message=combatEnemy(b,e)+'の大技は不発（'+warning.reason+'）';
  b.log.unshift(message);
  b.fx={kind:'enemy',source:{x:e.x,y:e.y},cells:[],impacts:[],damage:0,special:'bigMiss',message};
  return true;
 }
 if(!pending&&!charged&&(dist(e,b.pos)>(e.range||1)||!clearRay(b,e,b.pos))){if(!e.effects?.root&&(!e.effects?.slow||b.turn%2===0)){let opts=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:e.x+dx,y:e.y+dy})).filter(v=>!battleBlocked(b,v.x,v.y)&&!battleOccupied(b,v.x,v.y)).sort((a,c)=>dist(a,b.pos)-dist(c,b.pos));let wall=b.fields.find(f=>f.kind==='wall'&&dist(e,f)===1&&dist(f,b.pos)<dist(e,b.pos));if(wall&&(!opts.length||dist(opts[0],b.pos)>=dist(e,b.pos))){wall.hp-=e.atk;b.log.unshift(e.name+' が壁を攻撃');if(wall.hp<=0)b.fields=b.fields.filter(f=>f!==wall)}else if(opts.length){e.x=opts[0].x;e.y=opts[0].y}}return false}
 const seq=enemyAttackPatterns[e.pattern]||enemyAttackPatterns[0];
 let mult=e.effects?.seal?1:pending?(power||1.8):charged?1.5:seq[e.turn++%seq.length];
 if(!pending&&!charged&&mult===0){
  e.chargeTarget=b.actor??0;
  if(e.boss){
   const special=endgameWarning(e);
   e.warning=bossAttackArea(b,e);
   e.warningDelay=1;
   e.warningPower=special?.power??(b.id>=12?2.5:1.8);
   b.log.unshift(combatEnemy(b,e)+'が'+combatActor(b)+'を狙って大技を溜めた（移動後に射程'+e.range+'マス）');
  }else b.log.unshift(combatEnemy(b,e)+'は'+combatActor(b)+'を狙って力を溜めた');
  return true;
 }
 const area=!!(pending||instant);
 if(instant)mult=Math.min(mult,.8);
 let cells=pending||instant||[{...b.pos}],hits=[],total=0,kind=pending?'ため範囲攻撃':instant?'範囲攻撃':charged?'溜め攻撃':'通常攻撃',actor=b.actor??0;
let victims=b.party?b.party.map((m,i)=>({m,i})).filter(({m,i})=>(i===actor?b.hp:m.hp)>0&&(area?cells.some(v=>v.x===(i===actor?b.pos:m.pos).x&&v.y===(i===actor?b.pos:m.pos).y):i===actor)):[{m:null,i:actor}].filter(()=>!area||cells.some(v=>v.x===b.pos.x&&v.y===b.pos.y));
let missed=e.effects?.blind&&random()<Math.min(.8,.3*e.effects.blind.q);
const labels=[];
let weakened=false;
for(let {m,i} of victims){let active=i===actor,t=active?b:m,ch=active?p:m.character,name=m?.name||combatActor(b),raw=e.atk*mult*(1-learningArtCurve(e.effects?.weak?.q||0,.8)),def=100/Math.max(100,ch.defense||100),reduced=Math.round(raw)-Math.round(raw*def),d=Math.round(raw*def*(1-learningArtCurve(t.effects?.guard?.q||0,.8)));
let beforeMagic=Math.round(raw*def),evaded=false,defense=beforeMagic>d?{art:'@guard',saved:beforeMagic-d}:null;
const guardSaved=beforeMagic-d;
const outOfReach=!missed&&charged&&(dist(e,t.pos)>(e.range||1)+2||!clearRay(b,e,t.pos));
if(missed||outOfReach||t.effects?.evade&&random()<learningArtCurve(t.effects.evade.q,.6)){
 d=0;evaded=true;defense=outOfReach?null:{art:missed?'@blind':'@evade'};
}
if(d&&t.effects?.reflect&&e.hp){let reflected=Math.round(d*learningArtCurve(t.effects.reflect.q,.8));defense={art:'@reflect',returned:Math.min(e.hp,reflected)};delete t.effects.reflect;d=0;e.hp=Math.max(0,e.hp-reflected);b.log.unshift(name+'：攻撃を無効化し'+reflected+'ダメージ反射');if(!e.hp)awardKill(e)}else if(d&&t.effects?.nullify&&random()<learningArtCurve(t.effects.nullify.q,.8)){defense={art:'@nullify',saved:d};d=0;b.log.unshift(name+'：攻撃を無効化')}if(d&&t.effects?.shield){const prior=d;d=Math.max(0,d-learningShieldAmount(ch,t.effects.shield.q));defense={art:'@shield',saved:prior-d};delete t.effects.shield}
// An evaded or cancelled attack is not also credited to guard. A barrier,
 // however, absorbs only what remains after guard, even when it absorbs all.
 const proc=defense?.art;
 if(!evaded&&proc!=='@reflect'&&proc!=='@nullify'){
  if(e.effects?.weak&&Math.round(e.atk*mult*def)>beforeMagic)weakened=true;
  if(guardSaved>0)labels.push(enemyTriggerLabel(t.pos,!d&&proc==='@guard'?'防御強化':'防御 '+guardSaved+'軽減'));
 }
 if(proc==='@shield')labels.push(enemyTriggerLabel(t.pos,d?'障壁 '+defense.saved+'軽減':'障壁'));
 else if(proc==='@evade')labels.push(enemyTriggerLabel(t.pos,'回避'));
 else if(proc==='@nullify')labels.push(enemyTriggerLabel(t.pos,'無効化'));
 else if(proc==='@reflect')labels.push(enemyTriggerLabel(t.pos,'反射'));
styleDamage(ch,b,t,d,evaded?0:Math.max(0,reduced),evaded?0:Math.max(0,beforeMagic-d));achievementAdd(ch,'attackDamageTaken',Math.min(t.hp,d));achievementMax(ch,'maxDamageTaken',Math.min(t.hp,d));if(d===0)achievementAdd(ch,'zeroDamageHits');if(d>=t.hp)achievementAdd(ch,'knockouts');t.hp=Math.max(0,t.hp-d);const hit={...t.pos,damage:d,...(defense?{defense}:{})};if(defense?.art==='@shield')hit.victim=name;if(outOfReach)hit.outOfReach=true;hits.push(hit);total+=d;b.log.unshift(combatEnemy(b,e)+'の'+kind+'：'+name+'に'+d+'ダメージ'+(defense?.art==='@shield'?'（障壁で'+defense.saved+'軽減・障壁消費）':'')+(typeof MVP_DEBUG!=='undefined'&&MVP_DEBUG&&d?'（防御力で'+reduced+'軽減）':'') );if(d>0&&t.hp>0&&e.hp&&!e.effects?.seal&&endgameBossAbilities(e).includes('drain')){let lost=Math.min(t.mp,Math.max(1,Math.round(ch.mp*.05)));t.mp-=lost;if(lost>0){hit.mpLost=lost;hit.victim=name;b.log.unshift(combatEnemy(b,e)+'の魔力吸収：'+name+'のMP −'+lost)}}if(!t.hp)b.log.unshift(name+'は戦闘不能になった');
}
if(!victims.length)b.log.unshift(combatEnemy(b,e)+'の'+kind+'は誰にも命中しなかった');
b.fx={kind:'enemy',source:{x:e.x,y:e.y},cells,impacts:hits,damage:hits.find(v=>v.x===b.pos.x&&v.y===b.pos.y)?.damage||0,message:kind,...(area?{rangeCells:cells,rangeLabel:combatEnemy(b,e)+'：'+kind}: {})};
// Source-wide effects are shown once, even when a warning hits three allies.
if(missed&&hits.length)labels.push(enemyTriggerLabel(e,'暗闇'));
if(weakened)labels.push(enemyTriggerLabel(e,'攻撃低下'));
if(e.effects?.seal&&seq[e.turn%seq.length]===0)labels.push(enemyTriggerLabel(e,'溜め封印'));
if(labels.length)b.fx.labels=labels;
if(area||charged||hits.some(h=>h.mpLost)){
 b.fx.special=hits.some(h=>h.mpLost)?'drain':pending?'bigHit':instant?'areaHit':'chargedHit';
}
return true}


const enemySpecials={'幻影の魔王':['paralyze'],'終焉の魔王':['regen'],'魔導兵':['burn'],'石像兵':['push'],'影蜘蛛':['poison'],'月光鳥':['heal'],'忘却の王':['regen'],'星界兵':['paralyze'],'虚空竜':['burn'],'星界の巨人':['push'],'虚空の守護竜':['regen'],'境界の魔王':['regen','push']};
// Recovery precedes the next action. Use the actual HP gained, including the cap.
function* enemyRecovery(b,caster,target,rate){
 const heal=Math.min(target.max-target.hp,Math.round(target.max*rate));
 if(heal<=0)return;
 target.hp+=heal;
 const self=caster===target,cell={x:target.x,y:target.y};
 const message=combatEnemy(b,caster)+(self?' の自己再生':' の治癒 → '+combatEnemy(b,target))+'　HP +'+heal;
 b.log.unshift(message);
 b.fx={kind:'enemy-heal',core:self?'@regen':'@cure',source:{x:caster.x,y:caster.y},
       cells:[cell],impacts:[{...cell,heal}],message};
 yield 950;
}
function* enemyActionFlow(p,b,e,awardKill,random=Math.random){
 if(!e.hp)return;
 const native=endgameMonster(e.name)?endgameBossAbilities(e):(enemySpecials[storyLegacyMonster(e.name)]||[]);
 const sealed=!!e.effects?.seal,abilities=sealed?[]:native;
 const show=(message,cells,impacts=[])=>{b.log.unshift(message);b.fx={kind:'enemy',source:{x:e.x,y:e.y},cells,impacts,message}};
 b.fx=null;
 if(native.includes('regen')){
  const rate=endgameMonster(e.name)?.regen??.03;
  if(!sealed&&!e.effects?.block)yield* enemyRecovery(b,e,e,rate);
  else if(e.hp<e.max&&Math.round(e.max*rate)>0)
   yield* preventedEnemyEffect(b,e,sealed?'再生封印':'回復阻害',sealed?'封印で再生を阻止':'回復阻害で再生を阻止');
 }
 if(enemyStopped(e,random)){
  const label=e.effects.freeze?'凍結':'麻痺';
  show(e.name+' は'+label+'で行動不能',[{x:e.x,y:e.y}]);
  b.fx.labels=[enemyTriggerLabel(e,label+'で停止')];
  yield 350;return
 }
 if(native.includes('heal')){
  const choices=b.enemies.filter(t=>t!==e&&t.hp&&t.hp/t.max<=.7&&dist(e,t)<=3&&clearRay(b,e,t)).sort((a,c)=>a.hp/a.max-c.hp/c.max);
  const t=choices.find(t=>!t.effects?.block);
  if(sealed&&t)yield* preventedEnemyEffect(b,e,'治癒封印','封印で治癒を阻止');
  else if(!sealed){
   // If another ally can be healed the healer still uses the original fallback.
   if(choices[0]?.effects?.block)yield* preventedEnemyEffect(b,choices[0],'回復阻害','回復阻害で治癒を阻止');
   if(t){yield* enemyRecovery(b,e,t,.1);return}
  }
 }
 let hadWarning=!!e.warning;
 show(combatEnemy(b,e)+'の行動',[]);yield 200;
 if(!hadWarning&&e.chargeTarget==null&&(dist(e,b.pos)>(e.range||1)||!clearRay(b,e,b.pos))){
 const base=enemyBaseMove(e);
 let opts=moveReach(b,e,moveLimit(base,e.effects)).sort((a,c)=>dist(a,b.pos)-dist(c,b.pos)||a.steps-c.steps);
 // Find a complete path to a legal attack position, even if a detour initially increases distance.
 let queue=[{x:e.x,y:e.y,path:[]}],seen=new Set([e.x+','+e.y]),route=null;
 for(let i=0;i<queue.length;i++){let v=queue[i];if(v.path.length&&dist(v,b.pos)<=(e.range||1)&&clearRay(b,v,b.pos)){route=v.path;break}for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let x=v.x+dx,y=v.y+dy,k=x+','+y;if(seen.has(k)||battleBlocked(b,x,y)||battleOccupied(b,x,y))continue;seen.add(k);queue.push({x,y,path:[...v.path,{x,y}]})}}
 let best=route&&moveLimit(base,e.effects)>0?{path:route.slice(0,moveLimit(base,e.effects))}:opts.find(v=>dist(v,b.pos)<dist(e,b.pos));
 if(e.effects?.root&&(route||moveReach(b,e,base).some(v=>dist(v,b.pos)<dist(e,b.pos))))
  yield* preventedEnemyEffect(b,e,'拘束','拘束で移動できない');
 if(best){for(let v of best.path){e.x=v.x;e.y=v.y;show(combatEnemy(b,e)+'が移動',[v]);yield 350}}
 else{let wall=b.fields.find(f=>f.kind==='wall'&&dist(e,f)===1);if(wall){wall.hp-=e.atk;if(wall.hp<=0)b.fields=b.fields.filter(f=>f!==wall);show(combatEnemy(b,e)+'が壁を攻撃',[wall]);b.fx.labels=[enemyTriggerLabel(wall,wall.hp>0?'壁で防御':'壁破壊')];yield 600;return}}
 if(dist(e,b.pos)>(e.range||1)||!clearRay(b,e,b.pos))return;
 }
 const warning=bossWarningState(b,e);
 if(warning&&e.warningDelay>1){
  e.warningDelay--;show(combatEnemy(b,e)+'は大技を準備中',warning.cells);
  b.fx.special='warning';b.fx.count=e.warningDelay;yield 500;return;
 }
 // Use exactly the route projected by the red tiles. Movement and the
 // strike share one enemy action, including on the last movement step.
 for(const cell of warning?.path||[]){
  e.x=cell.x;e.y=cell.y;
  show(combatEnemy(b,e)+'が'+warning.name+'を追って移動',[cell]);
  yield 350;
 }
 // A lost target consumes the action without flashing a different member's tile.
 if(!warning?.reason){
  const instant=bossInstantArea(b,e),area=warning?.cells||instant;
  const reach=(e.range||1)+(!warning&&e.chargeTarget!=null?2:0);
  const rangeCells=area||Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)})).filter(v=>dist(e,v)>0&&dist(e,v)<=reach&&!battleBlocked(b,v.x,v.y)&&clearRay(b,e,v));
  const label=instant?'範囲攻撃':warning?(warning.name?'追尾大技 → '+warning.name:'ため範囲攻撃'):(e.chargeTarget!=null?'溜め攻撃':'攻撃')+' 射程 '+reach+'マス';
  const cells=area||[{...b.pos}];
  show(combatEnemy(b,e)+(instant?'の範囲攻撃！':'の攻撃準備'),cells);
  b.fx.rangeCells=rangeCells;b.fx.rangeLabel=combatEnemy(b,e)+'：'+label;
  if(instant)b.fx.special='areaHit';
  yield 650;
  b.fx={kind:'enemy',source:{x:e.x,y:e.y},cells,impacts:[],rangeCells,rangeLabel:b.fx.rangeLabel,...(instant?{special:'areaHit'}:{})};
  yield 300;
 }
 b.fx=null;
 if(!resolveEnemyAction(p,b,e,awardKill,random,warning))return;
 if(!b.fx){
  // resolveEnemyAction has already logged this charge. Do not duplicate the line.
  const area=!!e.warning;
  b.fx={kind:'enemy',source:{x:e.x,y:e.y},cells:area?e.warning:[{...b.pos}],impacts:[],
   special:area?'warning':'charge',count:e.warningDelay,message:b.log[0]};
 }
 // A seal suppresses guaranteed skill triggers. Never roll a blocked status
 // just to guess whether a random secondary effect would have fired.
 if(sealed&&e.hp&&b.hp&&b.fx.damage&&!b.fx.labels?.some(v=>v.text==='溜め封印')){
  const x=b.pos.x+Math.sign(b.pos.x-e.x),y=b.pos.y+Math.sign(b.pos.y-e.y);
  if(native.includes('drain')&&b.mp>0||native.includes('push')&&!battleBlocked(b,x,y)&&!battleOccupied(b,x,y))
   (b.fx.labels??=[]).push(enemyTriggerLabel(e,native.includes('drain')?'吸収封印':'押出封印'));
 }
 yield 600;
 if(!b.hp||!e.hp||!b.fx?.damage)return;
 for(let k of abilities){let chance={poison:.5,burn:.5,paralyze:.2}[k];if(chance&&random()<chance){b.effects??={};b.effects[k]={n:k==='poison'?3:k==='burn'?2:1,q:1,enemyInflicted:true};show(combatEnemy(b,e)+'は'+combatActor(b)+'に'+({poison:'毒',burn:'火傷',paralyze:'麻痺'}[k])+'を付与した',[{...b.pos}]);b.fx.special=k;yield 400}
 if(k==='push'){let x=b.pos.x+Math.sign(b.pos.x-e.x),y=b.pos.y+Math.sign(b.pos.y-e.y);if(!battleBlocked(b,x,y)&&!battleOccupied(b,x,y)){const from={...b.pos};b.pos={x,y};show(combatEnemy(b,e)+'は'+combatActor(b)+'を1マス押し出した',[{x,y}]);b.fx.special='push';b.fx.from=from;yield 400}}}
}
function* enemyPlayerStatus(p,b,random=Math.random){for(let k of ['poison','burn'])if(b.hp&&b.effects?.[k]){if(b.effects?.nullify&&random()<learningArtCurve(b.effects.nullify.q,.8)){const message=combatActor(b)+'：'+(k==='poison'?'毒':'火傷')+'ダメージを無効化';b.log.unshift(message);b.fx={kind:'notice',special:k,prevented:true,message,cells:[{...b.pos}],impacts:[]};yield 400;continue}let d=Math.max(1,Math.round(p.hp*(k==='poison'?.05:.03)));achievementAdd(p,'statusDamageTaken',Math.min(b.hp,d));if(d>=b.hp)achievementAdd(p,'knockouts');b.hp=Math.max(0,b.hp-d);let message=combatActor(b)+'は'+(k==='poison'?'毒':'火傷')+'で'+d+'ダメージを受けた';b.log.unshift(message);b.fx={kind:'enemy',cells:[{...b.pos}],impacts:[{...b.pos,damage:d}],special:k,message};yield 400}}
