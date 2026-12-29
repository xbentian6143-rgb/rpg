function clearFloor(b,api){b.busy=false;b.fx=null;if(b.tutorial||b.floor===(D[b.id]?.[2]?.length||3)-1){api.end(true);return}b.phase='stairs';b.fields=[];b.log.unshift('階層クリア！次の階層へ進めます。');api.save();api.showGrowth?.(b)}
function decayAllyEffects(b,unit){
 const expiring=unit.effects?.shield?.n===1;
 decayEnemyPhaseEffects(unit.effects);
 if(expiring)b.log.unshift((unit===b?combatActor(b):unit.name)+'の障壁が消えた（持続ターン終了）');
}
// Run all ongoing effects exactly once, then show the results together
// before any enemy can move, heal, attack or leave the board.
function* ongoingBattleEffects(b,tick){
 let labels;
 beginEnemyPhase(b,()=>{
  labels=tick()||[];
  if(!b.party)return;
  partyStore();
  for(const member of b.party){
   if(member===b.party[b.actor]||!member.hp)continue;
   for(const key of ['regen','manaregen'])tickRegeneration(b,member.character,member,member.name,key,labels);
  }
 });
 if(labels.length){
  b.fx={kind:'notice',cells:[],impacts:[],labels};
  yield 850;
  b.fx=null;
 }
}
function* enemyPhase(p,b,api){
 const endgameSolo=!!endgameStage(b.id)&&!b.party;
 do{
  decayAttackDebuffs(b.enemies);b.phase='enemy';b.busy=true;
  if(endgameSolo){yield* enemyPlayerStatus(p,b);for(let k of ['poison','burn'])if(b.effects?.[k]&&--b.effects[k].n<=0)delete b.effects[k];if(!b.hp){b.busy=false;api.end(false);return}}
  yield* ongoingBattleEffects(b,api.tick);
  if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0;return}
  for(let e of b.enemies){yield* enemyActionFlow(p,b,e,api.awardKill);if(!b.hp){b.busy=false;api.end(false);return}}
  finishEnemyPhaseFields(b);
  if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0;return}
  if(endgameSolo)for(let k of ['poison','burn','paralyze'])if(b.effects?.[k])b.effects[k].n++;
  learningResetAcceleration(b);decayAllyEffects(b,b);for(let e of b.enemies)decayEnemyPhaseEffects(e.effects);
  if(endgameSolo&&b.effects?.paralyze){delete b.effects.paralyze;b.turn++;b.log.unshift(combatActor(b)+' は麻痺で行動不能');b.fx={kind:'enemy',cells:[{...b.pos}],impacts:[],special:'skip',message:combatActor(b)+'は麻痺で行動不能'};yield 400;continue}
  b.busy=false;b.fx=null;b.phase='move';b.moveOrigin=null;api.save();yield 0;return
 }while(true)
}
function* playerCast(p,b,i,api){if(!resolveCast(p,b,i,api.calc,api.discover,api.applyEffect,api.xp))return;api.save();yield 650;b.fx=null;if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0}else yield* enemyPhase(p,b,api)}

// Only record the reason for a skipped action during the current party turn.
// This display state must never enter a resume snapshot.
const partyParalysisSkips=new WeakSet();
function settlePartyEffects(b){
 const stunned=[];
 for(const m of b.party){
  m.acted=false;
  partyParalysisSkips.delete(m);
  learningResetAcceleration(m);
  for(const key of ['poison','burn','paralyze'])if(m.effects?.[key])m.effects[key].n++;
  decayAllyEffects(b,m);
  if(m.effects?.paralyze){
   delete m.effects.paralyze;
   if(m.hp)stunned.push(m);
  }
 }
 // Preserve the existing fallback if nobody would be able to act.
 if(stunned.length&&stunned.length===b.party.filter(m=>m.hp).length){
  const message='生存者全員が麻痺したため、今回は行動できます';
  b.log.unshift(message);
  return {kind:'notice',special:'rally',message,cells:stunned.map(m=>({...m.pos})),impacts:[]};
 }
 for(const m of stunned){
  m.acted=true;
  partyParalysisSkips.add(m);
  b.log.unshift(m.name+' は麻痺で行動不能');
 }
}
