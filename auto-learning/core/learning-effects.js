// Learned spell effects for the solo grid. Team targets can be added later.
function learningApplyEffect(p,b,s,c,targets,cells,api){const {blocked,occupied,random=Math.random}=api,q=c.strength,n=c.duration,e=c.effect,hitSelf=cells.some(v=>v.x===b.pos.x&&v.y===b.pos.y),origin=s.form==='emission'||s.form==='aura'?b.pos:b.aim;
if(b.party&&s.target!=='self'){for(let [i,m] of b.party.entries()){if(i===b.actor||!m.hp||!cells.some(v=>v.x===m.pos.x&&v.y===m.pos.y))continue;let k={teamboost:'boost',teamguard:'guard'}[e]||e;m.effects??={};if(['heal','cure','life'].includes(e))m.hp=Math.min(m.character.hp-m.hpSacrifice,m.hp+Math.round((e==='cure'?40:30)*p.power/100*q));if(['mana','supply'].includes(e))m.mp=Math.min(m.character.mp,m.mp+Math.round(p.mp*.15*q));if(['clean','life'].includes(e))for(let k of ['burn','poison','freeze','paralyze','blind','seal','weak','break','erode','block','slow','root'])delete m.effects[k];if(e==='life')k='regen';if(['regen','manaregen','boost','guard','evade','shield','reflect','nullify','mpbuff','rangebuff','movebuff','effectbuff'].includes(k))m.effects[k]={q,n};}}
b.effects??={};const status=(t,k,value=q,turns=n)=>{t.effects??={};t.effects[k]={q:value,n:turns,...(['break','erode'].includes(k)?{fresh:true}:{})}};
const heal=amount=>{b.hp=Math.min(Math.max(1,p.hp-(b.hpSacrifice||0)),b.hp+Math.round(amount))};
const mana=amount=>{b.mp=Math.min(p.mp,b.mp+Math.round(amount))};
const clean=()=>{for(const k of ['burn','poison','freeze','paralyze','blind','seal','weak','break','erode','block','slow','root'])delete b.effects[k]};
const shift=(t,center,sign,distance)=>{for(let i=0;i<distance;i++){let dx=t.x-center.x,dy=t.y-center.y;if(!dx&&!dy)break;let x=t.x+Math.sign(dx)*sign,y=t.y+Math.sign(dy)*sign;if(blocked(x,y)||occupied(x,y))break;t.x=x;t.y=y}};
if(e==='push'||e==='pull'){for(let t of [...targets].sort((a,b)=>(e==='pull'?1:-1)*(Math.max(Math.abs(a.x-origin.x),Math.abs(a.y-origin.y))-Math.max(Math.abs(b.x-origin.x),Math.abs(b.y-origin.y)))))shift(t,origin,e==='push'?1:-1,c.special.distance||1);return}
if(e==='freeze'||e==='time'){for(let t of targets)if(!t.effects?.freeze&&!t.effects?.ccCooldown&&random()<c.special.chance){status(t,'freeze',1,1);status(t,'ccCooldown',1,2)}return}
if(e==='interrupt'){for(let t of targets)if(t.warning&&random()<c.special.chance)delete t.warning;return}
if(e==='field'||e==='wall'||e==='gravity'){for(let v of cells){if(e==='wall'&&occupied(v.x,v.y))continue;let old=b.fields.find(f=>f.kind===e&&f.x===v.x&&f.y===v.y);let f={...v,kind:e,n,q,hp:Math.max(1,Math.round(p.hp*.4*q)),origin:{...origin}};if(old)Object.assign(old,f);else b.fields.push(f)}if(e==='gravity')for(let t of targets){shift(t,origin,-1,q>=2.5?3:q>=1.5?2:1);status(t,'slow',q,n)}return}
if(e==='dash'){if(!blocked(b.aim.x,b.aim.y)&&!occupied(b.aim.x,b.aim.y))b.pos={...b.aim};return}
if(e==='swap'){let t=targets[0];if(t){let pos={...b.pos};b.pos={x:t.x,y:t.y};Object.assign(t,pos)}return}
if(e==='space'){return} // destination selection requires a separate UI
if(e==='heal'||e==='cure'||e==='life'){if(hitSelf){heal((e==='cure'?40:30)*p.power/100*q);if(e==='life'){clean();status(b,'regen')}}return}
if(e==='mana'||e==='supply'){if(hitSelf)mana(p.mp*.15*q);return}
if(e==='clean'){if(hitSelf)clean();return}
let buff={teamboost:'boost',teamguard:'guard'}[e]||e;
if(['regen','manaregen','boost','guard','evade','shield','reflect','nullify','mpbuff','rangebuff','movebuff','effectbuff'].includes(buff)){if(hitSelf)status(b,buff);return}
if(['weak','break','slow','root','blind','seal','erode','block','poison'].includes(e))for(let t of targets)status(t,e,e==='blind'?c.special.rate/.3:e==='poison'?c.special.rate/.05:q);
}
function learningDamage(c,res){return Math.max(0,Math.round(c.damage*(c.effect==='pierce'?res+(Math.max(1,res)-res)*c.special.rate:res)))}
