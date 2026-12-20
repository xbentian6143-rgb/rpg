// Shared combat and research performance model. All values are provisional.
function learningOffsets(shape,stage,dir=[0,-1]){let out=[],h=1+stage; if(shape==='point')return [[0,0]];if(shape==='line'||shape==='fan'){for(let i=1;i<=2+stage;i++)for(let j=-(shape==='fan'?i-1:0);j<=(shape==='fan'?i-1:0);j++)out.push([dir[0]*i-dir[1]*j,dir[1]*i+dir[0]*j]);return out}for(let y=-h;y<=h;y++)for(let x=-h;x<=h;x++){if(shape==='square'||shape==='cross'&&(x===0||y===0)||shape==='diamond'&&Math.abs(x)+Math.abs(y)<=h||shape==='ring'&&Math.max(Math.abs(x),Math.abs(y))===h)out.push([x,y])}return out}
// A pull toward the caster needs at least one cell beyond the adjacent ring.
// Preserve the rolled MP/strength of short pulls. MP recovery always leaves at least 20% of the original HP cap on first use.
function learningLegacyPerformance(state,s,character={}){
 return learningBasePerformance(s,character,state.talents[s.core]);
}
function learningBasePerformance(s,character,t,effectTalent){
 const a=[...learningAttributes,...learningArts].find(x=>x.id===s.core);
 const v=s.stats,attack=learningAttributes.includes(a),self=s.target==='self'&&a.effect!=='dash';
 const baseRange=self||s.form==='aura'?0:s.form==='emission'?1:Math.min(6,1+Math.floor(v.range*(.5+t[2]/100)/1.5));
 const range=s.core==='@pull'&&s.form==='basic'?Math.max(2,baseRange):baseRange;
 const baseStage=s.form==='basic'||s.shape==='point'?0:Math.min(2,Math.floor(v.area*(.5+t[1]/100)/(learningSupport(a)?1:1.5)));
 const stage=s.core==='@pull'&&s.form==='aura'?Math.max(1,baseStage):baseStage;
 const tiles=learningOffsets(s.shape,stage).length,pricedTiles=baseStage===stage?tiles:learningOffsets(s.shape,baseStage).length;
 const uses=character.uses?.[s.core]||0,individual=character.spellUses?.[s.id]||0;
 const prof=(1+.5*uses/(uses+50))*(1+.5*individual/(individual+50));
 // Keep the old operation order for exact rounding and seeded character replay.
 // Both rolls share the spell's upgrades and proficiency. The battle and UI
 // use 'strength' for secondary effects (including healing and barriers).
 const stat=1+(a.effect==='mana'?.14:attack?.22:.18)*v.strength;
 const spread=pricedTiles**(attack?.20:learningSupport(a)?.10:.35);
 const power=(.5+t[0]/100)*stat*prof/spread;
 const strength=effectTalent==null?power:(.5+effectTalent/100)*stat*prof/spread;
 const duration=learningTimedDuration(a,v,s.level),base=a.tier==='basic'?40:a.tier==='advanced'?55:65;
 const mpBase=a.tier==='basic'?12:a.tier==='advanced'?20:28;
 const costFactor=(1.3-.006*t[3])*(1+.15*v.strength)*.87**v.efficiency*pricedTiles**(a.id==='@root'?.60:learningSupport(a)?.35:.5)*(1+(a.id==='@root'?.35:.15)*(duration-1));
 const mana=['mana','supply','manaregen'].includes(a.effect);
 const mp=mana?0:Math.max(1,Math.round(mpBase*costFactor)),maxHP=character.hp??100;
 const hpCost=mana?Math.min(Math.floor(maxHP*.8),Math.max(1,Math.ceil(maxHP*.2*costFactor))):0;
 return {core:s.core,form:s.form,attack,effect:a.effect,range,stage,tiles,duration,strength,
  damage:attack?Math.round(base*power*(character.power??100)/100):0,mp,hpCost,special:learningEffectStrength(a.effect,strength,attack)};
}
// Separate damage from special-effect potency: only attack damage is rebalanced.
function learningPerformance(state,s,character={}){
 const forms=state.talentRules===3&&state.formTalents?.[s.core];
 const v=forms?learningBasePerformance(s,character,learningSpellTalents(state,s),forms[learningFormKey(s)]?.effect)
              :learningLegacyPerformance(state,s,character);
 if(!v.attack||state.balanceVersion!==2)return v;
 const reach=s.form==='basic'?s.reach:null;
 if(reach==='melee'){v.range=1;v.damage=Math.round(v.damage*1.35)}
 else if(reach==='ranged'){v.range=Math.max(2,v.range);v.damage=Math.round(v.damage*.85)}
 else if(s.form==='aura')v.damage=Math.round(v.damage*1.30);
 return v;
}
// Old seeded character books must replay the old candidate scoring exactly.
function learningAcquisitionPerformance(state,s,character={}){
 return state.talentRules===2||state.talentRules===3?learningPerformance(state,s,character):learningLegacyPerformance(state,s,character);
}
// Annotate the original spell, never its tuned copy. A legacy range adjustment
// remains legal, and any formerly ranged spell remains ranged after tuning.
function learningEnableBalance(state){
 if(!state)return;
 state.balanceVersion=2;
 for(const s of state.spells||[]){
  if(s.core.startsWith('@')||s.form!=='basic'||s.reach)continue;
  const patch=state.tuning?.[s.id];
  s.reach=learningLegacyPerformance(state,s).range>1||patch?.delta?.range?'ranged':'melee';
 }
}
function learningTargetCells(s,c,pos,aim,blocked=()=>false){let dx=aim.x-pos.x,dy=aim.y-pos.y,d=Math.abs(dx)+Math.abs(dy),dir=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||-1];if(!Number.isInteger(aim.x)||!Number.isInteger(aim.y)||aim.x<0||aim.x>6||aim.y<0||aim.y>6||d>c.range||s.form==='emission'&&d!==1)return [];let origin=['aura','emission'].includes(s.form)?pos:aim;return learningOffsets(s.shape,c.stage,dir).map(([x,y])=>({x:origin.x+x,y:origin.y+y})).filter(p=>p.x>=0&&p.x<7&&p.y>=0&&p.y<7&&!blocked(p.x,p.y))}
