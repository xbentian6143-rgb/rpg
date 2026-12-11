const experienceNeeded=p=>Math.round(100*1.15**Math.max(0,p.level-3));
const baseStatKeys=['hp','mp','power','defense'];
function drawGrowthWeights(random=Math.random,character=null){let q=random(),tier=q<.2?0:q<.65?1:q<.95?2:3,[lo,hi]=[[.8,1.2],[.3,2],[.1,4],[.05,8]][tier];if(character)character.growthTier=tier;let g=baseStatKeys.map(()=>lo+random()*(hi-lo));if(tier>=2){let i=Math.floor(random()*4),others=g.reduce((s,v,j)=>s+(i===j?0:v),0);g[i]=Math.max(g[i],others*(tier===2?.45/.55:.65/.35))}return g}
function growBaseStats(p,points,random=Math.random){let sum=p.g.reduce((a,b)=>a+b,0);for(let i=0;i<points;i++){let r=random()*sum,j=0;while(j<3&&r>=p.g[j])r-=p.g[j++];p[baseStatKeys[j]]++}}
function rebuildBaseStats(p,random=Math.random){p.g=drawGrowthWeights(random,p);for(let k of baseStatKeys)p[k]=100;growBaseStats(p,12*(p.level-1),random);p.baseGrowthVersion=2;return p}
function migrateBaseStats(p){if(p.baseGrowthVersion!==2)rebuildBaseStats(p);return p}
function grantExperience(p,x,random=Math.random){migrateBaseStats(p);p.xp+=x;while(p.xp>=experienceNeeded(p)){p.xp-=experienceNeeded(p);p.level++;growBaseStats(p,12,random)}}