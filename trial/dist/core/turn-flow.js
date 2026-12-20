function clearFloor(b,api){b.busy=false;b.fx=null;if(b.tutorial||b.floor===(D[b.id]?.[2]?.length||3)-1){api.end(true);return}b.phase='stairs';b.fields=[];b.log.unshift('階層クリア！次の階層へ進めます。');api.save()}
function* enemyPhase(p,b,api){
 const endgameSolo=!!endgameStage(b.id)&&!b.party;
 do{
  decayAttackDebuffs(b.enemies);b.phase='enemy';b.busy=true;
  if(endgameSolo){yield* enemyPlayerStatus(p,b);for(let k of ['poison','burn'])if(b.effects?.[k]&&--b.effects[k].n<=0)delete b.effects[k];if(!b.hp){b.busy=false;api.end(false);return}}
  beginEnemyPhase(b,api.tick);
  if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0;return}
  for(let e of b.enemies){yield* enemyActionFlow(p,b,e,api.awardKill);if(!b.hp){b.busy=false;api.end(false);return}}
  finishEnemyPhaseFields(b);
  if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0;return}
  if(endgameSolo)for(let k of ['poison','burn','paralyze'])if(b.effects?.[k])b.effects[k].n++;
  learningResetAcceleration(b);decayEnemyPhaseEffects(b.effects);for(let e of b.enemies)decayEnemyPhaseEffects(e.effects);
  if(endgameSolo&&b.effects?.paralyze){delete b.effects.paralyze;b.turn++;b.log.unshift(combatActor(b)+' は麻痺で行動不能');b.fx={kind:'enemy',cells:[{...b.pos}],impacts:[],message:'麻痺で行動不能'};yield 400;continue}
  b.busy=false;b.fx=null;b.phase='move';b.moveOrigin=null;api.save();yield 0;return
 }while(true)
}
function* playerCast(p,b,i,api){if(!resolveCast(p,b,i,api.calc,api.discover,api.applyEffect,api.xp))return;api.save();yield 650;b.fx=null;if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0}else yield* enemyPhase(p,b,api)}
