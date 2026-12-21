// Versioned, bounded character telemetry. Historical missing samples are not reconstructed.
function styleStats(c){if(!c||c.friendGuest)return null;c.achievementStats??={};return c.achievementStats.styleV1??={totals:{},byCore:{},casts:[],runs:[]}}
function stylePush(a,v,max){a.push(v);if(a.length>max)a.splice(0,a.length-max)}
function styleSum(t,e){for(let [k,v] of Object.entries(e))if(typeof v==='number'&&Number.isFinite(v))t[k]=(t[k]||0)+v}
function styleRunState(b,c){b.styleRun??=new Map();if(!b.styleRun.has(c))b.styleRun.set(c,{actions:0,casts:0,minHp:1});return b.styleRun.get(c)}
function styleAction(c,b,kind){if(b.tutorial||!styleStats(c))return;let r=styleRunState(b,c);r.actions++;if(kind==='cast')r.casts++;r.minHp=Math.min(r.minHp,b.hp/Math.max(1,c.hp-(b.hpSacrifice||0)));styleSum(styleStats(c).totals,{actions:1,['action:'+kind]:1})}
// V152: observed attack-form lifetime counts and actual damage; never invent truncated history.
function styleAttackDamageRecord(m,e){
 m.samples++;
 if(!e.attack)return;
 let area=!!e.area,k=area?'area':'single';
 m[k+'Casts']++;m[k+'Damage']+=Math.max(0,Number(e.damage)||0);
}
function styleAttackDamage(s){
 if(s.attackDamageV1?.version===1)return s.attackDamageV1;
 const m={version:1,samples:0,singleCasts:0,areaCasts:0,singleDamage:0,areaDamage:0,complete:(s.casts||[]).length===(s.totals?.casts||0)};
 for(let e of s.casts||[])styleAttackDamageRecord(m,e);
 return s.attackDamageV1=m;
}

function styleCast(c,b,e){if(b.tutorial)return;let t=styleStats(c);if(!t)return;styleAction(c,b,'cast');if(typeof titleRecordCast==='function')titleRecordCast(c,t,e);styleTitleRecord(styleTitleMetrics(t),e);styleAttackDamageRecord(styleAttackDamage(t),e);stylePush(t.casts,e,300);let {core,form,shape,effect,...n}=e;styleSum(t.totals,{...n,casts:1});styleSum(t.byCore[core]??={}, {...n,casts:1,['effect:'+effect]:1,['form:'+form]:1,['shape:'+shape]:1})}
function styleDamage(c,b,t,d,base,mitigated){if(b.tutorial)return;let s=styleStats(c);if(!s)return;styleSum(s.totals,{incomingHits:1,damageTaken:Math.min(t.hp,d),baseDefensePrevented:base,magicDefensePrevented:mitigated});let r=styleRunState(b,c);r.minHp=Math.min(r.minHp,Math.max(0,t.hp-d)/Math.max(1,c.hp-(t.hpSacrifice||0)))}
function styleFinish(p,b,outcome,id){if(b.tutorial)return;for(let [owner,c] of (b.party?b.party.filter(m=>!m.friendUid).map(m=>[m.companion||p,m.character]):[[p,p]])){let s=styleStats(owner);if(!s)continue;let r=b.styleRun?.get(c)||{actions:0,casts:0,minHp:1};let e={id,outcome,level:b.startLevel,party:b.party?.length||1,turns:b.turn,actions:r.actions,casts:r.casts,minHp:r.minHp};if(outcome==='clears'&&r.casts&&typeof titleRecordVictory==='function')titleRecordVictory(s,r.minHp);stylePush(s.runs,e,50);styleSum(s.totals,{completedRuns:1,winningRuns:outcome==='clears'?1:0,winningTurns:outcome==='clears'?b.turn:0,lowHpWins:outcome==='clears'&&r.minHp<=.2?1:0})}}

// Lifetime title event counters; historical samples beyond the retained window are not guessed.
function styleTitleRecord(m,e){
 const attack=!!e.attack, heal=e.heal>0,mana=e.mana>0,allyHeal=e.allyHeal>0,
 defend=['guard','teamguard','shield','nullify','evade','reflect'].includes(e.effect)&&e.buffs>0,
 support=!attack&&(e.buffs>0||allyHeal||e.allyMana>0||e.cleansed>0),
 control=e.debuffs>0||e.movedEnemies>0,
 effectiveArt=!attack&&(e.buffs>0||e.debuffs>0||e.movedEnemies>0||e.cleansed>0||heal||mana);
 const flags={...styleTitleExtraFlags(e),samples:1,heal:+heal,mana:+mana,allyHeal:+allyHeal,defend:+defend,support:+support,control:+control,sacrifice:+(e.hpCost>0),heavy:+(attack&&e.maxHitRatio>=.5),attackArea:+(attack&&e.area>0),hitAttack:+(attack&&e.damage>0),killAttack:+(attack&&e.kills>0),effectiveArt:+effectiveArt};
 styleSum(m.totals,flags);styleSum(m.byCore[e.core]??={},flags);
}
function styleTitleExtraFlags(e){
 return {efficientAttack:+(!!e.attack&&e.damage>0&&e.mp>0&&e.mp<=15),boostSupport:+(!e.attack&&e.buffs>0&&['boost','teamboost','movebuff','rangebuff','regen','manaregen'].includes(e.effect)),position:+(e.movedEnemies>0)};
}
function styleTitleMetrics(s){
 if(s.titleV2?.version===2)return s.titleV2;
 if(s.titleV2?.version===1){
  const m=s.titleV2;
  // Preserve the existing lifetime counters; only reconstruct newly introduced flags from retained samples.
  for(let e of s.casts||[]){let flags=styleTitleExtraFlags(e);styleSum(m.totals,flags);styleSum(m.byCore[e.core]??={},flags)}
  m.version=2;return m;
 }
 const m={version:2,totals:{},byCore:{},complete:(s.casts||[]).length===(s.totals?.casts||0)};
 for(let e of s.casts||[])styleTitleRecord(m,e);
 s.titleV2=m;return m;
}
