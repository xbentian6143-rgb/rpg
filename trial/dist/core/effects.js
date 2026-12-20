function applyBattleEffect(p,b,c,targets,cells,fieldCells,blocked,occupied){let e=c.e,q=c.strength||1;if(!e)return;b.effects??={};if(e==='swap'){let t=targets[0];if(t){let pos={...b.pos};b.pos={x:t.x,y:t.y};Object.assign(t,pos)}return}if(e==='dash'){if(!blocked(b.aim.x,b.aim.y)&&!occupied(b.aim.x,b.aim.y))b.pos={...b.aim};return}if(e==='field'||e==='wall'){for(let v of fieldCells())if(e!=='wall'||!battleWallOccupied(b,v.x,v.y)&&!blocked(v.x,v.y))b.fields.push({...v,kind:e,n:c.duration,q,hp:Math.max(1,Math.round(p.hp*.4*q))});return}if(e==='push'||e==='pull'){for(let t of targets){let dx=Math.sign(t.x-b.pos.x),dy=Math.sign(t.y-b.pos.y);if(dx&&dy)dy=0;let k=e==='push'?1:-1,x=t.x+dx*k,y=t.y+dy*k;if(!blocked(x,y)&&!occupied(x,y)){t.x=x;t.y=y}}return}if(['heal','mana','clean','regen','boost','guard','evade','shield','manaregen','reflect','nullify','mpbuff','rangebuff','movebuff','effectbuff'].includes(e)&&!cells.some(v=>v.x===b.pos.x&&v.y===b.pos.y))return;if(e==='heal'){let old=b.hp;b.hp=Math.min(battleMaxHP(p,b),b.hp+Math.round(30*p.power/100*q));b.log.unshift('治癒：HP '+(b.hp-old)+' 回復');if(c.k==='013')b.effects={};return}if(e==='mana'){let gain=gainBattleMana(p,b,Math.round(p.mp*.15*q));b.log.unshift('魔力回復：MP '+gain+' 回復');return}if(e==='clean'){for(let k of ['burn','poison','freeze','paralyze','blind','seal','weak','break','erode','block','slow','root'])delete b.effects[k];return}if(['regen','boost','guard','evade','shield','manaregen','reflect','nullify','mpbuff','rangebuff','movebuff','effectbuff'].includes(e)){b.effects[e]={n:c.duration,q};return}for(let t of targets){t.effects??={};t.effects[e]={n:e==='freeze'?1:c.duration,q}}}
function gainBattleMana(p,b,amount){let gain=Math.max(0,Math.min(amount,p.mp-b.mp));b.mp+=gain;return gain}
// Show only the amount the target actually gained, including the HP cost cap.
function tickRegeneration(b,ch,unit,name,key,labels){
 const status=unit.effects?.[key];
 if(!status)return;
 const mana=key==='manaregen',resource=mana?'MP':'HP';
 const amount=status.amount??Math.round((mana?ch.mp*.05:12*ch.power/100)*status.q);
 let gain;
 if(mana)gain=gainBattleMana(ch,unit,amount);
 else{
  const before=unit.hp;
  unit.hp=Math.min(battleMaxHP(ch,unit),before+amount);
  gain=unit.hp-before;
 }
 if(gain>0){
  labels.push({...unit.pos,text:resource+'再生 ＋'+gain,tone:mana?'mana':'good'});
  b.log.unshift(name+'の'+resource+'再生で'+resource+'が'+gain+'回復');
 }
}
function tickBattleEffects(p,b,awardKill){
 const labels=[];
 tickRegeneration(b,p,b,combatActor(b),'manaregen',labels);
 for(const e of b.enemies){
  if(!e.hp)continue;
  for(const key of ['burn','poison']){
   const effect=e.effects?.[key];
   if(!effect)continue;
   const raw=key==='burn'&&Number.isFinite(effect.rate)?e.max*effect.rate:(key==='poison'?e.max*.05:8)*effect.q;
   const damage=Math.min(e.hp,Math.round(raw));
   if(!damage)continue;
   e.hp-=damage;
   const label=key==='burn'?'火傷':'毒';
   labels.push({x:e.x,y:e.y,text:label+' −'+damage,tone:'harm'});
   b.log.unshift(combatEnemy(b,e)+'は'+label+'で'+damage+'ダメージ');
   if(!e.hp){awardKill(e);break}
  }
 }
 tickRegeneration(b,p,b,combatActor(b),'regen',labels);
 return labels;
}
function decayEffects(o){for(let k of Object.keys(o||{}))if(--o[k].n<=0)delete o[k]}

const actionBuffKeys=new Set(['boost','rangebuff','movebuff','mpbuff','effectbuff']);
function actionBuffSnapshot(o){return Object.entries(o||{}).filter(([k])=>actionBuffKeys.has(k))}
function consumeActionBuffs(o,snapshot){for(let [k,v] of snapshot)if(o?.[k]===v&&--v.n<=0)delete o[k]}
function decayEnemyPhaseEffects(o){for(let k of Object.keys(o||{}))if(!actionBuffKeys.has(k)&&k!=='break'&&k!=='erode'&&k!=='voidWeak'&&k!=='resonance'&&--o[k].n<=0)delete o[k]}
function decayAttackDebuffs(enemies){for(let e of enemies)for(let k of ['break','erode','voidWeak','resonance']){let v=e.effects?.[k];if(!v)continue;if(v.fresh){delete v.fresh;continue}if(--v.n<=0)delete e.effects[k]}}
