// Use the active unit's live position. Its party entry can still be at the
// position it occupied before moving. Other units use their own HP and tiles.
function learningHitAllies(b,s,cells){
 if(!b.party||s.target==='self')return [];
 return b.party.filter((m,i)=>i!==b.actor&&m.hp>0&&cells.some(v=>v.x===m.pos.x&&v.y===m.pos.y));
}
function learningShieldAmount(ch,q){return Math.round(ch.hp*.15*q)}
function learningShieldTargets(p,b,s,c,cells){
 const allies=learningHitAllies(b,s,cells);
 if(b.hp>0&&cells.some(v=>v.x===b.pos.x&&v.y===b.pos.y))
  allies.unshift({name:combatActor(b),pos:b.pos,character:p});
 return allies.map(({name,pos,character})=>({x:pos.x,y:pos.y,name,amount:learningShieldAmount(character,c.strength),turns:c.duration}));
}
function learningApplyEffect(p,b,s,c,targets,cells,api){const {blocked,occupied,random=Math.random}=api,q=c.strength,n=c.duration,e=c.effect,hitSelf=cells.some(v=>v.x===b.pos.x&&v.y===b.pos.y);
// Blast and magnet act along the caster-to-enemy direction even at the
// aimed tile. Area push/pull arts still radiate from their selected center.
const fromCaster=s.core==='blast'||s.core==='magnet'||s.form==='emission'||s.form==='aura'||(s.form==='basic'&&['@push','@pull'].includes(s.core));
const origin=fromCaster?b.pos:b.aim;
for(const m of learningHitAllies(b,s,cells)){let k={teamboost:'boost',teamguard:'guard'}[e]||e;m.effects??={};if(['heal','cure','life'].includes(e))m.hp=Math.min(m.character.hp-m.hpSacrifice,m.hp+Math.round((e==='cure'?40:30)*p.power/100*q));if(['mana','supply'].includes(e))m.mp=Math.min(m.character.mp,m.mp+Math.round(p.mp*.15*q));if(['clean','life'].includes(e))for(let k of ['burn','poison','freeze','paralyze','blind','seal','weak','break','erode','block','slow','root'])delete m.effects[k];if(['regen','manaregen','boost','guard','evade','shield','reflect','nullify','mpbuff','rangebuff','movebuff','effectbuff'].includes(k))m.effects[k]={q,n,...(k==='regen'?{amount:Math.round(12*p.power/100*q)}:k==='manaregen'?{amount:Math.round(p.mp*.05*q)}:{})};}
b.effects??={};const status=(t,k,value=q,turns=n)=>{t.effects??={};t.effects[k]={q:value,n:turns,...(['break','erode','voidWeak','resonance'].includes(k)?{fresh:true}:{})}};
const heal=amount=>{b.hp=Math.min(Math.max(1,p.hp-(b.hpSacrifice||0)),b.hp+Math.round(amount))};
const mana=amount=>{b.mp=Math.min(p.mp,b.mp+Math.round(amount))};
const clean=()=>{for(const k of ['burn','poison','freeze','paralyze','blind','seal','weak','break','erode','block','slow','root'])delete b.effects[k]};
const shift=(t,center,sign,distance)=>{for(let i=0;i<distance;i++){let dx=t.x-center.x,dy=t.y-center.y;if(!dx&&!dy)break;let x=t.x+Math.sign(dx)*sign,y=t.y+Math.sign(dy)*sign;if(blocked(x,y)||occupied(x,y))break;t.x=x;t.y=y}};
if(e==='push'||e==='pull'){for(let t of [...targets].sort((a,b)=>(e==='pull'?1:-1)*(Math.max(Math.abs(a.x-origin.x),Math.abs(a.y-origin.y))-Math.max(Math.abs(b.x-origin.x),Math.abs(b.y-origin.y)))))shift(t,origin,e==='push'?1:-1,c.special.distance||1);return}
if(e==='freeze'){for(let t of targets)if(!t.effects?.freeze&&!t.effects?.ccCooldown&&random()<c.special.chance){status(t,'freeze',1,n);status(t,'ccCooldown',1,n+1)}return}
if(e==='time'){learningAccelerate(b,c,cells,random);return}
if(e==='pierce'||e==='erode'){for(let t of targets)status(t,'voidWeak',Math.max(t.effects?.voidWeak?.q||0,c.special.floor),Math.max(t.effects?.voidWeak?.n||0,n));return}
if(e==='resonance'){for(let t of targets)status(t,'resonance',Math.max(t.effects?.resonance?.q||0,c.special.rate),1);return}
if(e==='interrupt'){for(let t of targets)if(t.warning&&random()<c.special.chance)delete t.warning;return}
if(e==='field'||e==='wall'){for(let v of cells){if(e==='wall'&&(battleWallOccupied(b,v.x,v.y)||blocked(v.x,v.y)))continue;let old=b.fields.find(f=>f.kind===e&&f.x===v.x&&f.y===v.y);let f={...v,kind:e,n,q,hp:Math.max(1,Math.round(p.hp*.4*q)),origin:{...origin}};if(old)Object.assign(old,f);else b.fields.push(f)}return}
if(e==='dash'){if(s.form==='basic'){if(!blocked(b.aim.x,b.aim.y)&&!occupied(b.aim.x,b.aim.y))b.pos={...b.aim}}else learningApplyTeleport(b,cells,b.teleportPlan,blocked);delete b.teleportPlan;return}
if(e==='swap'){let t=targets[0];if(t){let pos={...b.pos};b.pos={x:t.x,y:t.y};Object.assign(t,pos)}return}
if(e==='space'){return} // destination selection requires a separate UI
if(e==='heal'||e==='cure'||e==='life'){if(hitSelf||s.core==='light'||s.core==='life'){heal((e==='cure'?40:30)*p.power/100*q);if(e==='life')clean()}return}
if(e==='mana'||e==='supply'){if(hitSelf)mana(p.mp*.15*q);return}
if(e==='clean'){if(hitSelf)clean();return}
let buff={teamboost:'boost',teamguard:'guard'}[e]||e;
if(['regen','manaregen','boost','guard','evade','shield','reflect','nullify','mpbuff','rangebuff','movebuff','effectbuff'].includes(buff)){if(hitSelf){status(b,buff);if(buff==='regen')b.effects[buff].amount=Math.round(12*p.power/100*q);if(buff==='manaregen')b.effects[buff].amount=Math.round(p.mp*.05*q)}return}
if(['weak','break','slow','root','blind','seal','block','poison','burn'].includes(e))for(let t of targets){status(t,e,e==='blind'?c.special.rate/.3:e==='poison'||e==='burn'?c.special.rate/.05:q);if(e==='burn')t.effects.burn.rate=c.special.rate;if(e==='seal'){delete t.warning;delete t.warningDelay;delete t.chargeTarget;}}
}
function learningResistance(c,res,enemy){return res<=1?Math.max(res,enemy?.effects?.voidWeak?.q||0,c.effect==='pierce'?c.special.floor:0):res}
function learningDamage(c,res,enemy){return Math.max(0,Math.round(c.damage*learningResistance(c,res,enemy)))}
function learningAccelerate(b,c,cells,random=Math.random){const attempt=(m,name,self)=>{if(m.timeExtraGranted||random()>=c.special.chance)return;m.timeExtraGranted=true;if(self)m.timeRepeatPending=true;else m.acted=false;b.log.unshift(name+'：時間加速で再行動可能！')};if(!b.party){if(b.hp>0)attempt(b,combatActor(b),true);return}for(let [i,m] of b.party.entries()){if(i===b.actor){if(b.hp>0)attempt(m,m.name,true)}else if(m.hp>0&&m.acted&&cells.some(v=>v.x===m.pos.x&&v.y===m.pos.y))attempt(m,m.name,false)}}
function learningFinishMemberAction(m){m.acted=!m.timeRepeatPending;delete m.timeRepeatPending}
function learningResetAcceleration(m){delete m.timeExtraGranted;delete m.timeRepeatPending}

// Teleportation moves each affected living unit independently, all moves applied atomically.
function learningTeleportUnits(b,cells){let inside=(x,y)=>cells.some(v=>v.x===x&&v.y===y),units=[];if(b.hp>0&&inside(b.pos.x,b.pos.y))units.push({key:'self',name:b.party?.[b.actor]?.name||'自分',x:b.pos.x,y:b.pos.y,ally:true});for(let [i,m] of (b.party||[]).entries())if(i!==b.actor&&m.hp>0&&inside(m.pos.x,m.pos.y))units.push({key:'a'+i,name:m.name,x:m.pos.x,y:m.pos.y,ally:true});for(let [i,e] of b.enemies.entries())if(e.hp>0&&inside(e.x,e.y))units.push({key:'e'+i,name:e.name,x:e.x,y:e.y,ally:false});return units}
function learningValidateTeleport(b,cells,plan,blocked){if(!plan||typeof plan!=='object')return false;let units=learningTeleportUnits(b,cells),keys=new Set(units.map(u=>u.key)),used=new Set(),fixed=[];if(!units.length||Object.keys(plan).length!==units.length)return false;if(b.hp>0&&!keys.has('self'))fixed.push(b.pos);for(let [i,m] of (b.party||[]).entries())if(i!==b.actor&&m.hp>0&&!keys.has('a'+i))fixed.push(m.pos);for(let [i,e] of b.enemies.entries())if(e.hp>0&&!keys.has('e'+i))fixed.push(e);for(let u of units){let v=plan[u.key];if(!v||!Number.isInteger(v.x)||!Number.isInteger(v.y)||!cells.some(c=>c.x===v.x&&c.y===v.y)||blocked(v.x,v.y)||fixed.some(c=>c.x===v.x&&c.y===v.y)||used.has(v.x+','+v.y))return false;used.add(v.x+','+v.y)}return true}
function learningApplyTeleport(b,cells,plan,blocked){if(!learningValidateTeleport(b,cells,plan,blocked))return false;for(let u of learningTeleportUnits(b,cells)){let v=plan[u.key];if(u.key==='self')b.pos={...v};else if(u.ally)b.party[Number(u.key.slice(1))].pos={...v};else Object.assign(b.enemies[Number(u.key.slice(1))],v)}return true}
