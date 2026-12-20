// Bridge between learned spells and the existing dungeon/turn engine.
function learningInitCharacter(p,seed=Math.floor(Math.random()*4294967296),talentRules=4){if(!p.learning)p.learning=learningCreate(seed,false,3,talentRules);else renewalUpgradeCharacter(p);p.uses??={};p.spellUses??={};learningAdvance(p.learning,p.level);learningEnableBalance(p.learning);p.learningDeck??=p.learning.spells.slice(0,6).map(s=>s.id);return p.learning}
function learningGrantExperience(p,x,random=Math.random){grantExperience(p,x,random);return learningAdvance(p.learning,p.level)}
function learningBattlePreview(p,b,id,aim=b.aim){let s=learningEffectiveSpell(p.learning,id),c=learningPerformance(p.learning,s,p);if(b.effects?.rangebuff&&c.range>0&&s.form!=='emission'&&s.reach!=='melee')c.range=Math.min(6,c.range+learningArtDistance(b.effects.rangebuff.q));let cells=learningTargetCells(s,c,b.pos,aim,(x,y)=>battleBlocked(b,x,y));if(s.form==='emission'||c.range===1&&c.effect!=='dash')cells=cells.filter(v=>clearRay(b,b.pos,v));
 if(c.effect==='wall'){
  if(['basic','area','placement'].includes(s.form)&&battleWallOccupied(b,aim.x,aim.y))cells=[];
  else cells=cells.filter(v=>!battleWallOccupied(b,v.x,v.y));
 }
 return {s,c,cells}}
// Give every elemental impact its own beat before numbers appear.
// Arts and gravity's second hit keep the standard readout.
function learningImpactDuration(fx){
 if(fx?.ward)return 1300;
 return fx?.contactMs ? fx.contactMs+530 : 650;
}
// Record only outcomes for the current art. Keep collision, cleansing and
// target selection in learningApplyEffect, including party members and swaps.
function learningArtOutcomes(b,s,c,cells,subjects){
 const fx=b.fx;
 fx.results=[];
 fx.moves=[];
 for(const {t,x,y,hp,mp,fx:prior} of subjects){
  if(hp<=0)continue;
  const to={x:t.pos?.x??t.x,y:t.pos?.y??t.y};
  if(!Number.isFinite(to.x)||!Number.isFinite(to.y))continue;
  if(to.x!==x||to.y!==y)fx.moves.push({from:{x,y},to});
  if(!cells.some(v=>v.x===x&&v.y===y))continue;
  const enemy=b.enemies.includes(t),status=t.effects?.[c.effect];
  if(['push','pull','dash'].includes(c.effect)){
   if(c.effect!=='dash'&&!enemy)continue;
   const steps=Math.max(Math.abs(to.x-x),Math.abs(to.y-y));
   if(steps||c.effect!=='dash')fx.results.push({...to,steps});
  }else if(c.effect==='clean'&&!enemy){
   fx.results.push({...to,cleared:Object.keys(JSON.parse(prior)).filter(k=>!t.effects?.[k])});
  }else if(['heal','cure','mana','supply'].includes(c.effect)&&!enemy&&(s.target!=='self'||t===b)){
   fx.results.push({...to,heal:Math.max(0,t.hp-hp),mana:Math.max(0,t.mp-mp)});
  }else if(status&&enemy===(s.target==='enemy')){
   fx.results.push({...to,turns:status.n});
  }
 }
 if(c.effect==='wall')for(const {x,y} of cells){
  const wall=b.fields.find(f=>f.kind==='wall'&&f.x===x&&f.y===y);
  if(wall)fx.results.push({x,y,hp:wall.hp});
 }
}
function* learningResolveCast(p,b,id,api){if(!b||b.done||b.busy||b.phase!=='magic'||!b.deck.includes(id))return false;let {s,c,cells}=learningBattlePreview(p,b,id);if(!cells.length||c.mp>b.mp||!canPayHP(p,b,c))return false;if(c.effect==='space')return false;if(c.effect==='dash'&&(s.form==='basic'?battleOccupied(b,b.aim.x,b.aim.y):!learningValidateTeleport(b,cells,b.teleportPlan,(x,y)=>battleBlocked(b,x,y))))return false;let activeBuffs=actionBuffSnapshot(b.effects);achievementAdd(p,'casts');achievementAdd(p,'mpSpent',c.mp);achievementAdd(p,'hpSacrificed',c.hpCost);achievementAdd(p,'form:'+s.form);achievementAdd(p,'effect:'+c.effect);achievementAdd(p,'shape:'+s.shape);if(b.moveOrigin)achievementAdd(p,'tilesMoved',dist(b.moveOrigin,b.pos));let targets=b.enemies.filter(e=>e.hp>0&&cells.some(v=>v.x===e.x&&v.y===e.y));b.busy=true;b.turn++;b.mp-=c.mp;b.hpSacrifice=(b.hpSacrifice||0)+c.hpCost;b.hp=Math.min(b.hp,battleMaxHP(p,b));b.fx={kind:'magic',core:s.core,cells:cells.map(v=>({...v})),impacts:[],hits:{},message:([...learningAttributes,...learningArts].find(a=>a.id===s.core)?.name||'魔法')+' 発動'};if(learningAttributes.some(a=>a.id===s.core)){b.fx.contactMs=360;if(s.form==='aura')b.fx.auraOrigin={...b.pos}}let sample={core:s.core,form:s.form,shape:s.shape,effect:c.effect,attack:+c.attack,area:+(c.tiles>1),tiles:c.tiles,mp:c.mp,hpCost:c.hpCost,damage:0,hits:0,kills:0,oneShots:0,maxHit:0,maxHitRatio:0,heal:0,mana:0,allyHeal:0,allyMana:0,movedEnemies:0,cleansed:0,buffs:0,debuffs:0};let gravityHits=new Map();if(c.effect==='gravity'){for(let e of targets){let before=e.hp,d=Math.round(before*c.special.rate),actual=Math.min(before,d);gravityHits.set(e,{before,actual});e.hp-=actual;b.fx.impacts.push({x:e.x,y:e.y,damage:actual});b.log.unshift(combatActor(b)+'：'+combatEnemy(b,e)+'に'+actual+' 割合ダメージ（耐性無視）')}yield learningImpactDuration(b.fx);b.fx.impacts=[];b.fx.followUp=true;delete b.fx.contactMs;delete b.fx.auraOrigin;}let key=['fire','water','wind','earth','thunder'].indexOf(s.core);for(let e of targets){if(!c.attack)continue;let res=resistance(e,key<0?s.core:String(key)),armor=endgameDamageFactor(e),d=Math.round(learningDamage(c,res,e)*armor),effectiveRes=learningResistance(c,res,e);if(armor<1)b.log.unshift(combatEnemy(b,e)+'：外殻で直接ダメージを'+Math.round((1-armor)*100)+'%軽減');api.rememberResistance?.(e,s.core,res);if(e.effects?.break)d=Math.round(d*(1+learningArtCurve(e.effects.break.q,.5)));if(b.effects?.boost)d=Math.round(d*(1+learningArtCurve(b.effects.boost.q,1)));if(d>0&&e.effects?.resonance){d=Math.round(d*(1+e.effects.resonance.q));delete e.effects.resonance;b.log.unshift(combatEnemy(b,e)+'：音の共鳴でダメージ増幅')}let prior=gravityHits.get(e),normal=Math.min(e.hp,d),actual=normal+(prior?.actual||0),before=prior?.before??e.hp;sample.damage+=actual;sample.hits+=+(actual>0);sample.maxHit=Math.max(sample.maxHit,actual);sample.maxHitRatio=Math.max(sample.maxHitRatio,actual/Math.max(1,e.max));if(actual===before){sample.kills++;if(before===e.max)sample.oneShots++}achievementAdd(p,'directDamage',actual);achievementMax(p,'maxDirectHit',actual);achievementAdd(p,'enemyHits');if(actual===before)achievementAdd(p,'directKills:'+e.id);e.hp=Math.max(0,e.hp-d);b.fx.hits[b.enemies.indexOf(e)]=d;const hit={x:e.x,y:e.y,damage:d};if(armor<1){hit.armorPct=Math.round((1-armor)*100);b.fx.special='armor'}b.fx.impacts.push(hit);b.log.unshift(combatActor(b)+'の「'+(typeof learnName==='function'?learnName(s,p.learning):s.core)+'」：'+combatEnemy(b,e)+'に'+d+'ダメージ（属性倍率×'+effectiveRes+'）');if(!e.hp)api.awardKill(e)}let subjects=[{t:b,name:combatActor(b)},...b.enemies.map(t=>({t,name:combatEnemy(b,t)})),...(b.party||[]).filter((m,i)=>i!==b.actor).map(t=>({t,name:t.name}))].map(o=>({...o,hp:o.t.hp,mp:o.t.mp,x:o.t.pos?.x??o.t.x,y:o.t.pos?.y??o.t.y,fx:JSON.stringify(o.t.effects||{})}));learningApplyEffect(p,b,s,c,targets.filter(e=>e.hp),cells,{blocked:(x,y)=>battleBlocked(b,x,y),occupied:(x,y)=>battleOccupied(b,x,y),random:api.random||Math.random});if(s.core.startsWith('@'))learningArtOutcomes(b,s,c,cells,subjects);
 // A recast can replace an identical shield. Record recipients independently
 // from the status diff, which is still used for achievements and statistics.
 if(c.effect==='shield'){
  b.fx.shields=learningShieldTargets(p,b,s,c,cells);
  for(const v of b.fx.shields)b.log.unshift(combatActor(b)+'の「'+learnName(s,p.learning)+'」で'+v.name+'に障壁（次の一撃を最大'+v.amount+'軽減・'+v.turns+'ターン）');
 }
 for(let o of subjects){let t=o.t,changes=[],enemy=b.enemies.includes(t);if(!enemy){sample.heal+=Math.max(0,t.hp-o.hp);sample.mana+=Math.max(0,t.mp-o.mp);if(t!==b){sample.allyHeal+=Math.max(0,t.hp-o.hp);sample.allyMana+=Math.max(0,t.mp-o.mp)}}else if(t.x!==o.x||t.y!==o.y)sample.movedEnemies++;if(t.hp>o.hp&&!b.enemies.includes(t))achievementAdd(p,'magicHpRestored',t.hp-o.hp);if(t.mp>o.mp&&!b.enemies.includes(t))achievementAdd(p,'magicMpRestored',t.mp-o.mp);if(!enemy&&(t.hp>o.hp||t.mp>o.mp)){let x=t.pos?.x??t.x,y=t.pos?.y??t.y;if(Number.isFinite(x)&&Number.isFinite(y))b.fx.impacts.push({x,y,heal:Math.max(0,t.hp-o.hp),mana:Math.max(0,t.mp-o.mp)})}if(t.hp>o.hp)changes.push('HPが'+(t.hp-o.hp)+'回復');if(t.mp>o.mp)changes.push('MPが'+(t.mp-o.mp)+'回復');if((t.pos?.x??t.x)!==o.x||(t.pos?.y??t.y)!==o.y)changes.push('位置が変化');let before=JSON.parse(o.fx);for(let [k,v] of Object.entries(t.effects||{}))if(JSON.stringify(before[k])!==JSON.stringify(v)){if(k!=='ccCooldown'){if(enemy)sample.debuffs++;else sample.buffs++;}achievementAdd(p,'statusApplied:'+k);if(k!=='shield')changes.push((learnEffectNames[k]||k)+'を付与（'+v.n+'ターン）')}for(let k of Object.keys(before))if(!t.effects?.[k]){if(!enemy)sample.cleansed++;changes.push((learnEffectNames[k]||k)+'を解除')}if(changes.length)b.log.unshift(combatActor(b)+'の「'+learnName(s,p.learning)+'」：'+o.name+'の'+changes.join('、'));}sample.multiHit=+(sample.hits>=2);sample.multiKill=+(sample.kills>=2);sample.tripleKill=+(sample.kills>=3);styleCast(p,b,sample);consumeActionBuffs(b.effects,activeBuffs);if(!p.friendGuest){p.uses[s.core]=(p.uses[s.core]||0)+1;p.spellUses[id]=(p.spellUses[id]||0)+1;}return true}
function* magicPrelude(p,b,id){if(b.busy||b.done||b.phase!=='magic'||!b.deck.includes(id))return;let {s,c,cells}=learningBattlePreview(p,b,id);if(!cells.length||c.mp>b.mp||!canPayHP(p,b,c)||c.effect==='space'||c.effect==='dash'&&(s.form==='basic'?battleOccupied(b,b.aim.x,b.aim.y):!learningValidateTeleport(b,cells,b.teleportPlan,(x,y)=>battleBlocked(b,x,y))))return;b.busy=true;b.fx={kind:'magic',core:s.core,form:s.form,source:{...b.pos},aim:{...b.aim},pathCells:cells.map(v=>({...v})),cells:[],impacts:[],phase:'charge'};yield 300;b.fx.cells=cells;b.fx.phase='release';yield 300;b.busy=false;}
function* learningPlayerCast(p,b,id,api){yield* magicPrelude(p,b,id);if(!(yield* learningResolveCast(p,b,id,api)))return;api.save();yield learningImpactDuration(b.fx);b.fx=null;if(b.blockedByWard&&api.awaken?.()){yield 0;return}if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0}else if(b.timeRepeatPending){delete b.timeRepeatPending;b.busy=false;b.phase='move';b.moveOrigin=null;yield 0}else yield* enemyPhase(p,b,api)}
