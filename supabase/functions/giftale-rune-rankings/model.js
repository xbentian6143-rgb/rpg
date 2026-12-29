// Auto-learning experiment: independent catalog, not yet wired to battle.
const learningAttributes=[
['fire','火','🔥','basic',''],['water','水','💧','basic',''],['wind','風','🌪️','basic',''],['earth','土','🪨','basic',''],['thunder','雷','⚡','basic',''],
['blast','爆発','💥','advanced','push'],['ice','氷','❄️','advanced','freeze'],['lava','溶岩','🌋','advanced','burn'],['plant','植物','🌿','advanced','root'],['light','光','☀️','advanced','heal'],['dark','闇','🌑','advanced','blind'],['poison','毒','☠️','advanced','poison'],['crystal','結晶','💎','advanced','shield'],['magnet','磁力','🧲','advanced','pull'],['sound','音','🔊','advanced','resonance'],
['gravity','重力','🌀','rare','gravity'],['time','時間','⏳','rare','time'],['space','空間','🌌','rare','space'],['life','生命','🌱','rare','life'],['void','虚無','🔆','rare','pierce']
].map(([id,name,icon,tier,effect])=>({id,name,icon,tier,effect}));
const learningArts=[
['heal','HP回復','basic',2,'self'],['mana','MP回復','basic',2,'self'],['guard','防御強化','advanced',4,'ally'],['boost','威力強化','advanced',6,'ally'],['weak','攻撃弱体','advanced',7,'enemy'],
['cure','治癒','advanced',5,'ally'],['supply','魔力供給','advanced',5,'ally'],['regen','再生','advanced',5,'ally'],['manaregen','魔力再生','advanced',5,'ally'],['clean','浄化','advanced',5,'ally'],['shield','障壁','advanced',5,'ally'],['wall','壁生成','advanced',5,'tile'],['evade','回避強化','advanced',6,'ally'],['movebuff','移動強化','advanced',6,'ally'],['rangebuff','射程強化','advanced',6,'ally'],['effectbuff','効果強化','advanced',6,'ally'],['break','防御弱体','advanced',7,'enemy'],['slow','鈍足','advanced',7,'enemy'],['root','拘束','advanced',7,'enemy'],['blind','暗闇','advanced',7,'enemy'],['block','回復阻害','advanced',7,'enemy'],['push','押し出し','advanced',8,'enemy'],['pull','引き寄せ','advanced',8,'enemy'],['dash','空間','advanced',8,'self'],
['reflect','反射','rare',5,'ally'],['nullify','無効化','rare',5,'ally'],['seal','封印','rare',7,'enemy'],['erode','耐性弱体','rare',7,'enemy'],['swap','位置交換','rare',8,'enemy'],['teamboost','戦意強化','rare',6,'ally'],['teamguard','集団防御','rare',6,'ally'],['mpbuff','消費軽減','rare',6,'ally']
].map(([id,name,tier,level,target])=>({id:'@'+id,name,tier,level,target,effect:id}));
const learningLegacyArts=learningArts.map(a=>({...a}));
const learningRetiredArts=new Set(['@effectbuff','@swap','@teamboost','@teamguard','@mpbuff']);
for(const a of learningArts){if(learningRetiredArts.has(a.id))a.retired=true;if(a.id==='@dash'){a.tier='rare';a.target='tile'}}
function learningArtCurve(q,cap){return cap*(1-(1-Math.min(1,Math.max(0,q)/6))**2)}
function learningArtDistance(q){return Math.max(1,Math.min(3,Math.round(q)))}
function learningSupport(a){return a.id.startsWith('@')&&a.tier!=='basic'&&!['wall','push','pull'].includes(a.effect)}
function learningFormCost(a,form){return learningSupport(a)?({basic:0,emission:1,area:1,aura:1,placement:1}[form]):({basic:0,emission:2,area:3,aura:2,placement:3}[form])}
function learningTimedDuration(a,v,spellLevel=1){if(a.id==='@root')return spellLevel>=50&&v.duration>=5?4:1+Math.floor(Math.min(5,Math.max(0,v.duration))/2);if(a.id==='life')return 1;if(a.id.startsWith('@')&&a.tier!=='basic'&&a.effect!=='wall'){let cap=['reflect','seal'].includes(a.effect)?2:['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?3:6;return Math.min(cap,1+Math.max(0,v.duration))}return 1+Math.floor(v.duration/(a.id==='plant'?3:2))}
function learningAvailableArt(a){return !a.retired}
function learningNormalizeArts(state){let arts=state.arts.filter(id=>learningArts.some(a=>a.id===id&&!a.retired)),r=learningRandom(state.seed^0x116a733d);for(let id of state.arts){if(!learningRetiredArts.has(id)||id==='@effectbuff')continue;let old=learningLegacyArts.find(a=>a.id===id),pool=learningArts.filter(a=>!a.retired&&a.tier===old?.tier&&!arts.includes(a.id)&&!giftalePromotedArts.includes(a.id));if(!pool.length)pool=learningArts.filter(a=>!a.retired&&a.tier!=='basic'&&!arts.includes(a.id)&&!giftalePromotedArts.includes(a.id));if(pool.length)arts.push(learningPick(pool,()=>1,r).id)}state.arts=[...new Set(arts)];return state}
const learningForms=['basic','emission','area','aura','placement'];
function learningPick(pool,weight,random){let r=random()*pool.reduce((s,x)=>s+weight(x),0);for(const x of pool){r-=weight(x);if(r<0)return x}return pool[pool.length-1]}
function learningCount(random){let r=random();return r<.7?1:r<.93?2:r<.99?3:r<.999?4:5}
function learningDrawAttributes(random=Math.random){let pool=learningAttributes.filter(x=>x.tier!=='basic'),out=learningAttributes.filter(x=>x.tier==='basic').map(x=>x.id),n=learningCount(random);for(let i=0;i<n;i++){let tier=random()<.1?'rare':'advanced',choices=pool.filter(x=>x.tier===tier);if(!choices.length)choices=pool;let x=learningPick(choices,()=>1,random);out.push(x.id);pool=pool.filter(y=>y!==x)}return out}
function learningBudget(level,random=Math.random){return Math.max(1,Math.round(10+2.3*Math.sqrt(Math.max(0,level-1))+(random()+random()-1)*4+(random()<.01?8:0)))}
function learningEffectStrength(effect,q,attack=true){q=Math.max(0,q);switch(effect){case 'freeze':return {chance:Math.min(.6,.15*q)};case 'push':case 'pull':return {distance:q>=2.5?3:q>=1.5?2:1};case 'interrupt':return {chance:Math.min(.9,.6*q)};case 'time':return {chance:Math.min(.8,.15*q),extraActions:1};case 'gravity':return {rate:Math.min(.3,.05*q)};case 'blind':return {rate:attack?Math.min(.8,.15*q):learningArtCurve(q,.8)};case 'burn':case 'poison':return {rate:Math.min(.12,.04*q)};case 'pierce':case 'erode':return {floor:1+Math.min(1,.15*q)};case 'boost':return {rate:learningArtCurve(q,1)};case 'guard':case 'weak':case 'reflect':case 'nullify':return {rate:learningArtCurve(q,.8)};case 'break':return {rate:learningArtCurve(q,.5)};case 'evade':return {rate:learningArtCurve(q,.6)};case 'movebuff':case 'rangebuff':case 'slow':return {distance:learningArtDistance(q)};case 'resonance':return {rate:Math.min(.75,.25*q)};default:return {strength:q}}}

// Pure deterministic acquisition model. No UI or battle dependencies.
function learningRandom(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)>>>0;let t=Math.imul(x^(x>>>15),1|x);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296}}
const learningMean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function learningCreate(seed){const r=learningRandom(seed),active=learningDrawAttributes(r),pool=learningLegacyArts.filter(a=>a.tier!=='basic'&&!giftalePromotedArts.includes(a.id)),arts=learningArts.filter(a=>a.tier==='basic'||giftalePromotedArts.includes(a.id)).map(a=>a.id);let q=r(),n=q<.7?3:q<.9?4:q<.97?5:q<.995?6:q<.9995?7:8;for(let i=0;i<n;i++){let a=learningPick(pool,x=>x.tier==='rare'?20:100,r);arts.push(a.id);pool.splice(pool.indexOf(a),1)}let talents;do{talents=Object.fromEntries([...learningAttributes,...learningArts].map(a=>[a.id,Array.from({length:4},()=>Math.floor(r()*101))]))}while([0,1,2,3].some(i=>!active.some(k=>learningAttributes.find(a=>a.id===k).tier!=='rare'&&talents[k][i]>=90))||['basic','advanced','rare'].some(t=>{let a=active.filter(k=>learningAttributes.find(x=>x.id===k).tier===t).flatMap(k=>talents[k]);return a.length&&learningMean(a)<45}));let state={version:1,magicRevision:2,seed:seed>>>0,active,arts,talents,processedLevel:1,discoveryIntro:1,spells:learningAttributes.filter(a=>a.tier==='basic').map((a,i)=>({id:'learn-1-'+i,core:a.id,level:1,form:'basic',shape:'point',budget:10,stats:{strength:0,efficiency:0,range:0,area:0,duration:0},target:'enemy'}))};let pool1=learningAttributes.filter(a=>active.includes(a.id)&&a.tier!=='basic'&&!['space','life'].includes(a.effect));if(!pool1.length)pool1=learningAttributes.filter(a=>a.tier==='basic');for(let i=0;i<100;i++){let a=learningPick(pool1,a=>1+learningMean(talents[a.id]),r),spell=learningCandidate(state,a,1,r,true);if(spell){spell.id='learn-1-5';state.spells.push(spell);break}}migratePromotedArts({learning:state});learningNormalizeArts(state);return state}
function learningAllowedForms(a,level){if(a.effect==='dash')return ['area','aura'];if(a.target==='self'||a.tier==='basic'&&a.target==='enemy')return ['basic'];let f=['basic'];{if(!['gravity','life','cure','supply','regen','manaregen'].includes(a.effect))f.push('emission');f.push('area')}f.push('aura');if(['field','burn','gravity','life','regen','wall'].includes(a.effect))f.push('placement');return f}
const learningShape={basic:['point'],emission:['line','fan'],area:['cross','square','diamond','ring'],aura:['cross','square','diamond'],placement:['point','cross','square']};
function learningCandidate(state,a,level,r,initial=false){let t=state.talents[a.id],form=learningPick(learningAllowedForms(a,level).filter(f=>!initial||!learningAttributes.includes(a)||f!=='basic'||learningAllowedForms(a,level).length===1),f=>learningSupport(a)?(f==='basic'?15:45+t[1]+(f==='emission'?t[2]:0)):(f==='basic'?70:30+t[1]+(f==='emission'?t[2]:0)),r),shape=learningPick(learningShape[form],()=>1,r),budget=learningBudget(level,r),cost=(a.tier==='basic'?3:a.tier==='advanced'?5:7)+learningFormCost(a,form);if(cost>budget)return null;let stats={strength:0,efficiency:0,range:0,area:0,duration:0},remaining=budget-cost;let fields=['seal','root','block','clean','dash'].includes(a.effect)&&a.id.startsWith('@')?['efficiency']:['strength','efficiency'];if(a.target!=='self'&&form!=='aura'&&form!=='emission')fields.push('range');if(form!=='basic')fields.push('area');if(['field','burn','gravity','freeze','pierce','regen','manaregen','root','blind','poison','guard','boost','weak','shield','wall','slow','break','mpbuff','teamguard','teamboost','evade','movebuff','rangebuff','effectbuff','block','seal','erode','reflect','nullify'].includes(a.effect))fields.push('duration');let caps={strength:8,efficiency:8,range:5,area:4,duration:a.id.startsWith('@')&&['reflect','seal'].includes(a.effect)?1:a.id.startsWith('@')&&['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?2:5},weights={strength:t[0],efficiency:t[3],range:t[2],area:t[1]+(learningSupport(a)?45:0),duration:50};while(remaining>0){let options=fields.filter(k=>stats[k]<caps[k]);if(!options.length)break;let k=learningPick(options,k=>25+weights[k],r);stats[k]++;remaining--}return {core:a.id,level,form,shape,budget,stats,target:a.target||'enemy',...(!fields.includes('strength')?{fixedStrength:true}:{})}}
function learningDominated(s,old){return old.core===s.core&&old.form===s.form&&old.shape===s.shape&&Object.keys(s.stats).every(k=>old.stats[k]>=s.stats[k])}
function learningAdvance(state,toLevel){if(!Number.isInteger(toLevel)||toLevel<state.processedLevel)throw Error('invalid level');let added=[];for(let level=state.processedLevel+1;level<=toLevel;level++){let r=learningRandom((state.seed^Math.imul(level,0x9e3779b9)^(state.magicRevision===2?0x116b2d4f:0))>>>0),pool=[...learningAttributes.filter(a=>state.active.includes(a.id)&&(a.tier==='basic'||level>=(a.tier==='rare'?8:3))),...learningArts.filter(a=>!a.retired&&state.arts.includes(a.id)&&a.level<=level)],required=learningArts.filter(a=>a.tier==='basic'&&a.level===level&&!state.spells.some(s=>s.core===a.id));if(level===10&&!state.spells.some(s=>learningAttributes.some(a=>a.id===s.core&&a.tier!=='basic')))required.push(learningPick(pool.filter(a=>learningAttributes.includes(a)&&a.tier!=='basic'),a=>1+learningMean(state.talents[a.id]),r));let regular=true;let jobs=[...required,...(regular?[null]:[])];if(level===2&&state.discoveryIntro){let choices=pool.filter(a=>learningAttributes.includes(a)&&a.id!==state.spells[5]?.core);jobs=[...required,learningPick(choices,a=>1+learningMean(state.talents[a.id]),r)];}for(let a of jobs){for(let attempt=0;attempt<80;attempt++){let core=a||learningPick(pool,x=>{let t=state.talents[x.id];return 10+learningMean(t)+Math.max(...t)},r),s=learningCandidate(state,core,level,r);if(!s||state.spells.some(old=>learningDominated(s,old)))continue;s.id='learn-'+level+'-'+(state.nextSpellSerial??state.spells.length);state.nextSpellSerial=(state.nextSpellSerial??state.spells.length)+1;state.spells.push(s);added.push(s);break}}state.processedLevel=level}return added}

function retireEffectBuff(c){let state=c.learning;if(!state)return;migratePromotedArts(c);state.nextSpellSerial??=state.spells.length;let removed=new Set(state.spells.filter(s=>s.core==='@effectbuff').map(s=>s.id));state.spells=state.spells.filter(s=>!removed.has(s.id));state.arts=state.arts.filter(k=>k!=='@effectbuff');delete state.talents['@effectbuff'];for(let id of removed){if(state.tuning)delete state.tuning[id];if(c.spellUses)delete c.spellUses[id]}if(c.learningDeck)c.learningDeck=c.learningDeck.filter(id=>!removed.has(id))}

const giftalePromotedArts=['@guard','@boost','@weak'];
function migratePromotedArts(c){let state=c.learning;if(!state||state.promotedArtsVersion===1)return;let r=learningRandom(state.seed^0x75ac192),keep=giftalePromotedArts[Math.floor(r()*3)],removed=new Set(giftalePromotedArts.filter(k=>k!==keep));state.arts=state.arts.filter(k=>!removed.has(k));if(!state.arts.includes(keep))state.arts.push(keep);for(let i=0;i<state.spells.length;i++){let old=state.spells[i];if(!removed.has(old.core))continue;let level=old.level,pool=[...learningAttributes.filter(a=>state.active.includes(a.id)&&(a.tier==='basic'||level>=(a.tier==='rare'?8:3))),...learningArts.filter(a=>!a.retired&&state.arts.includes(a.id)&&a.level<=level)];let replacement;for(let j=0;j<300;j++){let a=learningPick(pool,a=>10+learningMean(state.talents[a.id]),r),v=learningCandidate(state,a,level,r);if(v&&!state.spells.some((s,k)=>k!==i&&learningDominated(v,s))){replacement=v;break}}if(!replacement){let a=pool.find(a=>learningAttributes.includes(a));replacement=learningCandidate(state,a,level,r)||{core:a.id,level,form:'basic',shape:'point',budget:10,stats:{strength:0,efficiency:0,range:0,area:0,duration:0},target:'enemy'}}state.spells[i]={...replacement,id:old.id};if(state.tuning)delete state.tuning[old.id];if(c.spellUses)delete c.spellUses[old.id]}state.promotedArtsVersion=1}

// Rebuild only learned magic. Keep the original talent seed and aptitude distribution.
function learningRebuildMagic(old,level){let state=JSON.parse(JSON.stringify(old));learningNormalizeArts(state);state.magicRevision=2;state.processedLevel=1;state.discoveryIntro=1;state.tuning={};state.nextSpellSerial=10006;state.spells=learningAttributes.filter(a=>a.tier==='basic').map((a,i)=>({id:'learn-1-'+(10000+i),core:a.id,level:1,form:'basic',shape:'point',budget:10,stats:{strength:0,efficiency:0,range:0,area:0,duration:0},target:'enemy'}));let r=learningRandom(state.seed^0x116ed7af),pool=learningAttributes.filter(a=>state.active.includes(a.id)&&a.tier!=='basic'&&!['space','life'].includes(a.effect));if(!pool.length)pool=learningAttributes.filter(a=>a.tier==='basic');for(let i=0;i<100;i++){let a=learningPick(pool,a=>1+learningMean(state.talents[a.id]),r),s=learningCandidate(state,a,1,r,true);if(s){s.id='learn-1-10005';state.spells.push(s);break}}learningAdvance(state,level);return state}

// Rune lab claim protocol v2. The edge function validates the same bounded drawing as the client.
const runePt=(x,y)=>({x,y}),runeDist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),runeClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function runeLength(s){return s.slice(1).reduce((v,p,i)=>v+runeDist(p,s[i]),0)}
function runeBox(s){const x=s.map(p=>p.x),y=s.map(p=>p.y);return{l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)}}
function runeArea(s){return Math.abs(s.reduce((v,p,i)=>{let q=s[(i+1)%s.length];return v+p.x*q.y-q.x*p.y},0))/2}
function runeSegmentDistance(p,a,b){let dx=b.x-a.x,dy=b.y-a.y,t=runeClamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return runeDist(p,runePt(a.x+dx*t,a.y+dy*t))}
function runeSimplify(s,t=9){if(s.length<3)return s;let a=s[0],b=s.at(-1),max=0,k=0;for(let i=1;i<s.length-1;i++){let d=runeSegmentDistance(s[i],a,b);if(d>max){max=d;k=i}}return max>t?[...runeSimplify(s.slice(0,k+1),t).slice(0,-1),...runeSimplify(s.slice(k),t)]:[a,b]}
function runeClosed(s){let b=runeBox(s),l=runeLength(s);return s.length>=4&&l>110&&runeDist(s[0],s.at(-1))<=Math.min(40,l*.13)&&b.r-b.l>=38&&b.b-b.t>=38&&runeArea(s)>=1200}
function runeJoin(raw){let pending=raw.map(s=>s.slice()),out=[];while(pending.length){let s=pending.shift();while(!runeClosed(s)){let best=null;for(let i=0;i<pending.length;i++){let q=pending[i];if(runeClosed(q))continue;for(let reverseS of [false,true])for(let reverseQ of [false,true]){let a=reverseS?s[0]:s.at(-1),b=reverseQ?q.at(-1):q[0],d=runeDist(a,b);if(d<=20&&(!best||d<best.d))best={i,d,reverseS,reverseQ}}}if(!best)break;let q=pending.splice(best.i,1)[0];if(best.reverseS)s.reverse();if(best.reverseQ)q.reverse();s=s.concat(q)}out.push(s)}return out}
function runeNormalizeStroke(s,relax=false){let closed=relax?runeClosedV4(s):runeClosed(s),points=runeSimplify(s,9);if(closed){let source=s.slice(0,-1),center=runePt(source.reduce((n,p)=>n+p.x,0)/source.length,source.reduce((n,p)=>n+p.y,0)/source.length),r=source.map(p=>runeDist(p,center)),avg=r.reduce((a,b)=>a+b,0)/r.length,variance=Math.sqrt(r.reduce((n,x)=>n+(x-avg)**2,0)/r.length)/avg;let vertices=points.slice(0,-1);if(variance<.19&&vertices.length>=7){return{kind:'circle',closed,points:Array.from({length:65},(_,i)=>runePt(center.x+avg*Math.cos(i*Math.PI/32),center.y+avg*Math.sin(i*Math.PI/32)))}}points[points.length-1]=points[0];return{kind:vertices.length===3?'triangle':vertices.length===4?'square':vertices.length>=5&&vertices.length<=8?'polygon':'loop',closed,points}}return{kind:points.length<=2?'line':'rune',closed:false,points}}
function runeContains(p,poly,tolerance=12){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[i],b=poly[j];if(runeSegmentDistance(p,a,b)<=tolerance)return true;if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside}return inside}
function runeInside(part,outer){return part.points.every(p=>runeContains(p,outer.points))}
function runeStrictInside(part,outer){return runeArea(part.points)<runeArea(outer.points)*.8&&runeInside(part,outer)}
// Conservative lettering heuristic, not OCR: independent irregular strokes aligned like a word.
function runeTextlike(parts,outer){
 let candidates=parts.filter(p=>p!==outer&&['rune','loop'].includes(p.kind)&&p.points.length>=4).map(p=>runeBox(p.points)).filter(b=>b.r-b.l>=15&&b.b-b.t>=15),groups=[];
 for(let b of candidates){let hit=groups.find(g=>b.l<=g.r+12&&b.r>=g.l-12&&b.t<=g.b+12&&b.b>=g.t-12);if(hit){hit.l=Math.min(hit.l,b.l);hit.r=Math.max(hit.r,b.r);hit.t=Math.min(hit.t,b.t);hit.b=Math.max(hit.b,b.b)}else groups.push({...b})}
 if(groups.length<3)return false;
 let box=runeBox(groups.flatMap(g=>[runePt(g.l,g.t),runePt(g.r,g.b)])),height=(groups.reduce((s,g)=>s+g.b-g.t,0)/groups.length);
 return box.r-box.l>2.6*height&&box.b-box.t<1.7*height;
}
function giftaleRuneAnalyze(raw,version=3){
 if(version>=4)return giftaleRuneAnalyzeV4(raw,version);
 if(!Array.isArray(raw)||raw.length<1||raw.length>24)return{reason:'invalid'};
 let strokes=[];for(let s of raw){if(!Array.isArray(s)||s.length<2||s.length>128)return{reason:'invalid'};let q=[];for(let p of s){if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isInteger(v)||v<0||v>600))return{reason:'invalid'};q.push(runePt(...p))}if(runeLength(q)>20)strokes.push(q)}
 if(!strokes.length)return{reason:'no-frame'};
 let parts=runeJoin(strokes).map(runeNormalizeStroke),closed=parts.filter(s=>s.closed).sort((a,b)=>runeArea(b.points)-runeArea(a.points));
 if(!closed.length)return{reason:'no-frame',parts};
 let outer=closed[0],inner=parts.filter(p=>p!==outer&&runeInside(p,outer)),nested=closed.filter(p=>p!==outer&&runeStrictInside(p,outer)),outside=parts.filter(p=>p!==outer&&!inner.includes(p));
 if(runeTextlike(parts,outer))return{reason:'text',parts};
 const outsideLength=outside.reduce((n,p)=>n+runeLength(p.points),0);
 // An isolated letter-sized loop among unrelated lines is not a coherent magic circle.
 if(outsideLength>runeLength(outer.points)*.75||outside.length>=3)return{reason:'scattered',parts};
 let all=parts.flatMap(s=>s.points),b=runeBox(all),scale=Math.min(460/Math.max(1,b.r-b.l),460/Math.max(1,b.b-b.t),2),cx=(b.l+b.r)/2,cy=(b.t+b.b)/2;
 let neat=parts.map(s=>({...s,points:s.points.map(p=>runePt(300+(p.x-cx)*scale,300+(p.y-cy)*scale))}));
 let circles=closed.filter(s=>s.kind==='circle').length,triangles=closed.filter(s=>s.kind==='triangle').length,squares=closed.filter(s=>s.kind==='square').length,loops=closed.length,lines=parts.length-loops,vertices=neat.reduce((n,s)=>n+(s.kind==='circle'?0:s.points.length-1),0),hash=2166136261;
 const feed=x=>{hash=Math.imul(hash^(x>>>0),16777619)>>>0};for(let s of neat){feed(s.kind.length);for(let p of s.points.filter((_,i)=>i%Math.max(1,Math.floor(s.points.length/12))===0)){feed(Math.round(p.x/24));feed(Math.round(p.y/24))}}
 hash^=hash>>>16;hash=Math.imul(hash,0x85ebca6b);hash^=hash>>>13;hash=Math.imul(hash,0xc2b2ae35);hash=(hash^(hash>>>16))>>>0;
 const coherent=outside.length===0,advanced=coherent&&(nested.length>=1||inner.length>=2),deep= nested.some(a=>nested.some(b=>a!==b&&runeStrictInside(b,a))),rare=advanced&&nested.length>=3&&circles>=2&&triangles>=1&&squares>=1&&deep&&inner.filter(p=>!p.closed).length>=2;
 return{parts:neat,features:{hash,circles,triangles,squares,loops,lines,vertices,advanced,rare,coherent,nested:nested.length,inner:inner.length}};
}

// Version 4: the outer seal is fixed and never needs to be drawn by the player.
const RUNE_FRAME_RADIUS=270;
function runeClosedV4(s){let b=runeBox(s),l=runeLength(s);return s.length>=4&&l>=75&&runeDist(s[0],s.at(-1))<=Math.min(52,Math.max(24,l*.18))&&b.r-b.l>=25&&b.b-b.t>=25&&runeArea(s)>=450}
function runeOuterV4(){return{kind:'circle',closed:true,points:Array.from({length:65},(_,i)=>runePt(300+RUNE_FRAME_RADIUS*Math.cos(i*Math.PI/32),300+RUNE_FRAME_RADIUS*Math.sin(i*Math.PI/32)))}}
function runeWordV4(strokes){
 // Group compact neighboring strokes, then look for a row/column of separate glyphs.
 let groups=[];
 for(let s of strokes){let b=runeBox(s),w=b.r-b.l,h=b.b-b.t;if(Math.max(w,h)>180||Math.max(w,h)<12)continue;
 let p=runeNormalizeStroke(s,true),g={...b,n:1,irregular:['rune','loop'].includes(p.kind)?1:0};
 for(let i=groups.length-1;i>=0;i--){let q=groups[i];if(g.l<=q.r+9&&g.r>=q.l-9&&g.t<=q.b+9&&g.b>=q.t-9&&Math.max(g.r,q.r)-Math.min(g.l,q.l)<=190&&Math.max(g.b,q.b)-Math.min(g.t,q.t)<=190){g={l:Math.min(g.l,q.l),r:Math.max(g.r,q.r),t:Math.min(g.t,q.t),b:Math.max(g.b,q.b),n:g.n+q.n,irregular:g.irregular+q.irregular};groups.splice(i,1)}}
 groups.push(g)}
 for(let flip of [false,true]){let a=groups.map(g=>flip?{l:g.t,r:g.b,t:g.l,b:g.r,n:g.n,irregular:g.irregular}:g).filter(g=>g.b-g.t>=18&&g.r-g.l>=8).sort((x,y)=>x.l-y.l);
 for(let i=0;i<a.length;i++){let row=[a[i]];for(let j=i+1;j<a.length;j++){let first=row[0],g=a[j],prev=row.at(-1),h=Math.max(first.b-first.t,g.b-g.t);if(g.l-prev.r>h*1.5||g.l<prev.r-8)continue;if(Math.abs((first.t+first.b-g.t-g.b)/2)>h*.45||Math.min(first.b-first.t,g.b-g.t)<h*.45)continue;row.push(g)}
 if(row.length>=3){let span=row.at(-1).r-row[0].l,h=row.reduce((n,g)=>n+g.b-g.t,0)/row.length,irregular=row.filter(g=>g.irregular||g.n>=2).length;if(span>=h*2.1&&irregular>=2)return true}}
 }return false
}
function runeChaosV4(strokes){
 const simple=strokes.map(s=>runeSimplify(s,9)),segments=[],ink=strokes.reduce((n,s)=>n+runeLength(s),0),b=runeBox(strokes.flat());
 if(ink>5200||(ink>900&&ink/Math.max(1,b.r-b.l+b.b-b.t)>9))return true;
 let corners=0;for(let s of simple){for(let i=1;i<s.length;i++){segments.push([s[i-1],s[i]]);if(i<s.length-1){let a=s[i-1],p=s[i],q=s[i+1],u=runeDist(a,p),v=runeDist(p,q);if(u>5&&v>5&&((p.x-a.x)*(q.x-p.x)+(p.y-a.y)*(q.y-p.y))/(u*v)<-.25)corners++}}}
 if(segments.length>110||corners>36)return true;
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 let intersections=0;for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){let [a,b]=segments[i],[c,d]=segments[j];if(cross(a,b,c)*cross(a,b,d)<-1&&cross(c,d,a)*cross(c,d,b)<-1&&++intersections>30)return true}
 return false
}
// Version 6: fit simple hand-drawn shapes before analyzing their geometry.
function runeResampleV6(raw,n=64){const path=raw.concat([raw[0]]),total=runeLength(path);let out=[],j=1,acc=0;for(let i=0;i<n;i++){let target=total*i/n;while(j<path.length-1&&acc+runeDist(path[j-1],path[j])<target){acc+=runeDist(path[j-1],path[j]);j++}let a=path[j-1],b=path[j],u=runeClamp((target-acc)/(runeDist(a,b)||1),0,1);out.push(runePt(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u))}return out}
function runeClosedV6(s){let b=runeBox(s),l=runeLength(s),w=b.r-b.l,h=b.b-b.t;return s.length>=4&&l>=70&&w>=22&&h>=22&&runeDist(s[0],s.at(-1))<=Math.min(70,Math.max(27,l*.24),Math.max(w,h)*.42)&&runeArea(s)>=350}
function runeJoinV6(raw){let pending=raw.map(s=>s.slice()),out=[];while(pending.length){let s=pending.shift();while(!runeClosedV6(s)){let best=null;for(let i=0;i<pending.length;i++){let q=pending[i];if(runeClosedV6(q))continue;for(let reverseS of [false,true])for(let reverseQ of [false,true]){let a=reverseS?s[0]:s.at(-1),b=reverseQ?q.at(-1):q[0],d=runeDist(a,b);if(d<=32&&(!best||d<best.d))best={i,d,reverseS,reverseQ}}}if(!best)break;let q=pending.splice(best.i,1)[0];if(best.reverseS)s.reverse();if(best.reverseQ)q.reverse();s=s.concat(q)}out.push(s)}return out}
function runeFitV6(center,points){let max=Math.max(...points.map(p=>runeDist(p,runePt(300,300))));if(max<=RUNE_FRAME_RADIUS+5)return points;let lo=0,hi=1;for(let j=0;j<17;j++){let k=(lo+hi)/2;if(points.every(p=>runeDist(runePt(center.x+(p.x-center.x)*k,center.y+(p.y-center.y)*k),runePt(300,300))<=RUNE_FRAME_RADIUS+5))lo=k;else hi=k}return points.map(p=>runePt(center.x+(p.x-center.x)*lo,center.y+(p.y-center.y)*lo))}
function runeNormalizeV6(s){if(!runeClosedV6(s))return runeNormalizeStroke(s,true);let raw=runeResampleV6(s),b=runeBox(raw),size=Math.hypot(b.r-b.l,b.b-b.t),area=runeArea(raw),per=runeLength(raw.concat([raw[0]]));if(size<1)return runeNormalizeStroke(s,true);
 // Remove shallow bends on the closed path, independently of where the pen started.
 let corners=raw.slice();while(corners.length>3){let best=Infinity,k=-1;for(let i=0;i<corners.length;i++){let a=corners[(i+corners.length-1)%corners.length],p=corners[i],q=corners[(i+1)%corners.length],d=runeSegmentDistance(p,a,q);if(d<best){best=d;k=i}}if(best>size*.047)break;corners.splice(k,1)}
 const centroid=q=>runePt(q.reduce((n,p)=>n+p.x,0)/q.length,q.reduce((n,p)=>n+p.y,0)/q.length),cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 // Candidate triangle/square: well fit by mostly straight sides, convex, sufficiently filled.
 function polygon(n){let sorted=raw.slice().sort((a,b)=>a.x-b.x||a.y-b.y),hullSide=q=>{let h=[];for(let p of q){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}return h.slice(0,-1)},h=hullSide(sorted).concat(hullSide(sorted.slice().reverse()));if(h.length<n)return null;if(h.length>24)h=Array.from({length:24},(_,i)=>h[Math.floor(i*h.length/24)]);let v=null,best=-1;for(let a=0;a<h.length-n+1;a++)for(let b=a+1;b<h.length-n+2;b++)for(let c=b+1;c<h.length-(n===4?1:0);c++){if(n===3){let q=[h[a],h[b],h[c]],ar=runeArea(q);if(ar>best){best=ar;v=q}}else for(let d=c+1;d<h.length;d++){let q=[h[a],h[b],h[c],h[d]],ar=runeArea(q);if(ar>best){best=ar;v=q}}}if(!v)return null;let pArea=runeArea(v),ratio=area/(pArea||1),edges=v.map((p,i)=>runeDist(p,v[(i+1)%n])),turn=v.map((p,i)=>cross(v[(i+n-1)%n],p,v[(i+1)%n]));if(turn.some(t=>Math.sign(t)!==Math.sign(turn[0])||Math.abs(t)<size*size*.017)||Math.min(...edges)<Math.max(...edges)*.36||ratio<.73||ratio>1.27)return null;
 let errs=raw.map(p=>Math.min(...v.map((a,i)=>runeSegmentDistance(p,a,v[(i+1)%n])))),avg=errs.reduce((a,b)=>a+b,0)/errs.length;if(avg>size*.05||Math.max(...errs)>size*.14)return null;
 // A real four-sided symbol has distinct corners rather than a round contour.
 if(n===4&&corners.length>=9&&avg>size*.042)return null;
 let center=centroid(v),angles=v.map(p=>Math.atan2(p.y-center.y,p.x-center.x)),r=v.reduce((a,p)=>a+runeDist(p,center),0)/n,rot=Math.atan2(angles.reduce((a,t)=>a+Math.sin(n*t),0),angles.reduce((a,t)=>a+Math.cos(n*t),0))/n,dir=turn[0]>0?1:-1,first=rot+Math.round((angles[0]-rot)*n/(Math.PI*2))*Math.PI*2/n;let points=Array.from({length:n},(_,i)=>runePt(center.x+r*Math.cos(first+dir*i*Math.PI*2/n),center.y+r*Math.sin(first+dir*i*Math.PI*2/n)));points.push(points[0]);return{kind:n===3?'triangle':'square',closed:true,points:runeFitV6(center,points)}
 }
 // Try true polygons before a circle; reject stars/zigzags using fit error and fill.
 let tri=polygon(3);if(tri)return tri;
 let square=polygon(4);if(square)return square;
 let center=centroid(raw),r=raw.map(p=>runeDist(p,center)),radius=r.reduce((a,b)=>a+b,0)/r.length,variance=Math.sqrt(r.reduce((n,x)=>n+(x-radius)**2,0)/r.length)/radius,circularity=4*Math.PI*area/(per*per||1),aspect=Math.min(b.r-b.l,b.b-b.t)/Math.max(b.r-b.l,b.b-b.t);let winding=0;for(let i=0;i<raw.length;i++){let a=raw[i],q=raw[(i+1)%raw.length];let diff=Math.atan2(q.y-center.y,q.x-center.x)-Math.atan2(a.y-center.y,a.x-center.x);winding+=Math.atan2(Math.sin(diff),Math.cos(diff))}
 if(variance<=.29&&circularity>=.68&&aspect>=.55&&Math.abs(winding)>Math.PI*1.7&&Math.abs(winding)<Math.PI*2.3){let points=Array.from({length:65},(_,i)=>runePt(center.x+radius*Math.cos(i*Math.PI/32),center.y+radius*Math.sin(i*Math.PI/32)));return{kind:'circle',closed:true,points:runeFitV6(center,points)}}
 // Other symbols keep their topology and are not forced into simple shapes.
 let old=runeNormalizeStroke(s,true);if(old.closed)return old;let p=runeSimplify(s.concat([s[0]]),9);return{kind:'loop',closed:true,points:p}
}

function giftaleRuneAnalyzeV4(raw,version=4){
 if(!Array.isArray(raw)||raw.length<1||raw.length>24)return{reason:'empty'};
 let strokes=[];for(let s of raw){if(!Array.isArray(s)||s.length<2||s.length>128)return{reason:'invalid'};let q=[];for(let p of s){if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isInteger(v)||v<0||v>600))return{reason:'invalid'};q.push(runePt(...p))}strokes.push(q)}
 const outer=runeOuterV4(),rawParts=[outer,...strokes.map(s=>({kind:'rune',closed:false,points:s}))];
 // A few canvas units of tolerance prevent borderline finger jitter from failing a drawing.
 if(strokes.some(s=>s.some(p=>runeDist(p,runePt(300,300))>RUNE_FRAME_RADIUS+7)))return{reason:'outside',parts:rawParts};
 let marks=strokes.filter(s=>runeLength(s)>20);if(!marks.length||marks.reduce((n,s)=>n+runeLength(s),0)<55)return{reason:'empty',parts:rawParts};
 if(runeChaosV4(marks))return{reason:'chaos',parts:rawParts};
 let original=runeJoin(marks).map(s=>runeNormalizeStroke(s,true)),inner=version>=6?runeJoinV6(marks).map(runeNormalizeV6):original,parts=[outer,...inner];
 if(runeWordV4(marks)||runeTextlike(version>=6?[outer,...original]:parts,outer))return{reason:'text',parts};
 // Single straight lines and disconnected/parallel line sets are not magical symbols.
 if(inner.every(p=>p.kind==='line')){let connected=false;for(let i=0;i<inner.length;i++)for(let j=i+1;j<inner.length;j++){let a=inner[i].points,b=inner[j].points,u=runeDist(a[0],a[1]),v=runeDist(b[0],b[1]),cross=Math.abs((a[1].x-a[0].x)*(b[1].y-b[0].y)-(a[1].y-a[0].y)*(b[1].x-b[0].x))/(u*v||1);if(cross>.25&&(a.some(p=>runeSegmentDistance(p,b[0],b[1])<18)||b.some(p=>runeSegmentDistance(p,a[0],a[1])<18)||((a[1].x-a[0].x)*(b[0].y-a[0].y)-(a[1].y-a[0].y)*(b[0].x-a[0].x))*((a[1].x-a[0].x)*(b[1].y-a[0].y)-(a[1].y-a[0].y)*(b[1].x-a[0].x))<0&&((b[1].x-b[0].x)*(a[0].y-b[0].y)-(b[1].y-b[0].y)*(a[0].x-b[0].x))*((b[1].x-b[0].x)*(a[1].y-b[0].y)-(b[1].y-b[0].y)*(a[1].x-b[0].x))<0))connected=true}if(!connected)return{reason:'simple',parts}}
 let closed=parts.filter(p=>p.closed),nested=inner.filter(p=>p.closed&&runeStrictInside(p,outer)),circles=closed.filter(p=>p.kind==='circle').length,triangles=closed.filter(p=>p.kind==='triangle').length,squares=closed.filter(p=>p.kind==='square').length,loops=closed.length,lines=inner.filter(p=>!p.closed).length,vertices=parts.reduce((n,p)=>n+(p.kind==='circle'?0:p.points.length-1),0);
 let hash=2166136261;const feed=x=>{hash=Math.imul(hash^(x>>>0),16777619)>>>0};for(let s of parts){feed(s.kind.length);for(let p of s.points.filter((_,i)=>i%Math.max(1,Math.floor(s.points.length/12))===0)){feed(Math.round(p.x/24));feed(Math.round(p.y/24))}}hash^=hash>>>16;hash=Math.imul(hash,0x85ebca6b);hash^=hash>>>13;hash=Math.imul(hash,0xc2b2ae35);hash=(hash^(hash>>>16))>>>0;
 const advanced=nested.length>=2||(nested.length>=1&&inner.length>=2)||inner.length>=3,deep=nested.some(a=>nested.some(b=>a!==b&&runeStrictInside(b,a))),rare=advanced&&nested.length>=3&&circles>=2&&triangles>=1&&squares>=1&&deep&&lines>=2;
 return{parts,features:{hash,circles,triangles,squares,loops,lines,vertices,advanced,rare,coherent:true,nested:nested.length,inner:inner.length}}
}

function giftaleRuneDescriptor(d){
 if(!d||![2,3,4,5,6].includes(d.version))return null;const a=giftaleRuneAnalyze(d.strokes,d.version);if(a.reason)return null;return{version:d.version,hash:a.features.hash,strokes:d.strokes};
}
function giftaleRuneGenerate(input){
 const d=giftaleRuneDescriptor(input);if(!d)throw Error('invalid rune');
 const f=giftaleRuneAnalyze(d.strokes,d.version).features,eligible=learningAttributes.filter(a=>a.effect!=='space'&&(d.version>=3||a.effect!=='life')),roll=f.hash%100;
 // No rare outcome without the full nested, diverse-symbol structure.
 const upperChance=d.version>=5?(f.advanced||(f.inner>=2&&(f.nested>=1||f.vertices>=4))?55:f.vertices>=5?15:0):(f.advanced?30:0);
 let tier=f.rare&&roll<1?'rare':roll<upperChance?'advanced':'basic';
 const pool=eligible.filter(a=>a.tier===tier),a=pool[(f.hash>>>8)%pool.length];
 const forms=learningAllowedForms(a,1).filter(x=>['basic','emission','area'].includes(x));
 let form=(d.version>=4?f.inner===1:f.loops===1&&f.inner===0)?'basic':f.lines>f.loops&&forms.includes('emission')?'emission':'area';
 if(!forms.includes(form))form=forms[0];
 const shape=form==='emission'?(f.vertices>5?'fan':'line'):form==='area'?(f.squares?'square':f.triangles?'diamond':f.circles>=2?'ring':'cross'):'point';
 const min=(tier==='basic'?3:tier==='rare'?7:5)+learningFormCost(a,form);
 const budget=Math.max(min,tier==='rare'?10:tier==='advanced'?8+((f.hash>>>16)%100<15?2:(f.hash>>>16)%100<50?1:0):f.advanced?7+((f.hash>>>16)%100<8?3:(f.hash>>>16)%100<25?2:(f.hash>>>16)%100<55?1:0):6+((f.hash>>>16)%100<20?1:0));
 const stats={strength:0,efficiency:0,range:0,area:0,duration:0},caps={strength:8,efficiency:8,range:5,area:4,duration:0};
 let remaining=budget-min;const fields=['strength','efficiency',...(form==='emission'?[]:['range']),...(form==='basic'?[]:['area'])],weights={strength:1+Math.min(20,f.vertices),efficiency:2+f.circles*4,range:2+f.lines*3,area:2+f.loops*3},random=learningRandom(f.hash);
 while(remaining-->0){let choices=fields.filter(k=>stats[k]<caps[k]);if(!choices.length)break;stats[learningPick(choices,k=>weights[k],random)]++}
 const spell={id:'learn-1-5',core:a.id,level:1,form,shape,budget,stats,target:'enemy'};
 return {spell,talents:{[a.id]:[50,50,50,50]},descriptor:d,features:f}
}
function giftaleRuneApply(progress,descriptor){
 const {spell,talents}=giftaleRuneGenerate(descriptor),s=progress.learning;
 if(!s?.spells||s.spells.length<5||progress.level!==1)throw Error('invalid initial state');
 if(!s.active.includes(spell.core)){
  const index=s.active.findIndex(id=>learningAttributes.some(a=>a.id===id&&a.tier!=='basic'));
  if(index<0)s.active.push(spell.core);else s.active[index]=spell.core;
 }
 s.talents[spell.core]=talents[spell.core];s.spells[5]=spell;s.magicRevision=2;
 progress.learningDeck=s.spells.slice(0,6).map(x=>x.id);
 // Keep normal talent draw constraints, despite fixing the claimed core at neutral aptitude.
 if([0,1,2,3].some(i=>!s.active.some(k=>learningAttributes.find(a=>a.id===k)?.tier!=='rare'&&s.talents[k]?.[i]>=90)))return null;
 for(const tier of ['basic','advanced','rare']){let v=s.active.filter(k=>learningAttributes.find(a=>a.id===k)?.tier===tier).flatMap(k=>s.talents[k]);if(v.length&&v.reduce((x,y)=>x+y,0)/v.length<45)return null}
 return progress;
}



// Shared combat and research performance model. All values are provisional.
function learningOffsets(shape,stage,dir=[0,-1]){let out=[],h=1+stage; if(shape==='point')return [[0,0]];if(shape==='line'||shape==='fan'){for(let i=1;i<=2+stage;i++)for(let j=-(shape==='fan'?i-1:0);j<=(shape==='fan'?i-1:0);j++)out.push([dir[0]*i-dir[1]*j,dir[1]*i+dir[0]*j]);return out}for(let y=-h;y<=h;y++)for(let x=-h;x<=h;x++){if(shape==='square'||shape==='cross'&&(x===0||y===0)||shape==='diamond'&&Math.abs(x)+Math.abs(y)<=h||shape==='ring'&&Math.max(Math.abs(x),Math.abs(y))===h)out.push([x,y])}return out}
function learningPerformance(state,s,character={}){let a=[...learningAttributes,...learningArts].find(x=>x.id===s.core),t=state.talents[s.core],v=s.stats,attack=learningAttributes.includes(a),self=s.target==='self'&&a.effect!=='dash',range=self||s.form==='aura'?0:s.form==='emission'?1:Math.min(6,1+Math.floor(v.range*(.5+t[2]/100)/1.5)),stage=s.form==='basic'||s.shape==='point'?0:Math.min(2,Math.floor(v.area*(.5+t[1]/100)/(learningSupport(a)?1:1.5))),tiles=learningOffsets(s.shape,stage).length,uses=character.uses?.[s.core]||0,individual=character.spellUses?.[s.id]||0,prof=(1+.5*uses/(uses+50))*(1+.5*individual/(individual+50)),strength=(.5+t[0]/100)*(1+(a.effect==='mana'?.14:attack?.22:.18)*v.strength)*prof/tiles**(attack?.20:learningSupport(a)?.10:.35),duration=learningTimedDuration(a,v,s.level),base=a.tier==='basic'?40:a.tier==='advanced'?55:65,mpBase=a.tier==='basic'?12:a.tier==='advanced'?20:28,costFactor=(1.3-.006*t[3])*(1+.15*v.strength)*.87**v.efficiency*tiles**(a.id==='@root'?.60:learningSupport(a)?.35:.5)*(1+(a.id==='@root'?.35:.15)*(duration-1)),mana=['mana','supply','manaregen'].includes(a.effect),mp=mana?0:Math.max(1,Math.round(mpBase*costFactor)),hpCost=mana?Math.max(1,Math.ceil((character.hp??100)*.2*costFactor)):0;return {core:s.core,attack,effect:a.effect,range,stage,tiles,duration,strength,damage:attack?Math.round(base*strength*(character.power??100)/100):0,mp,hpCost,special:learningEffectStrength(a.effect,strength,attack)}}
function learningTargetCells(s,c,pos,aim,blocked=()=>false){let dx=aim.x-pos.x,dy=aim.y-pos.y,d=Math.abs(dx)+Math.abs(dy),dir=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||-1];if(!Number.isInteger(aim.x)||!Number.isInteger(aim.y)||aim.x<0||aim.x>6||aim.y<0||aim.y>6||d>c.range||s.form==='emission'&&d!==1)return [];let origin=['aura','emission'].includes(s.form)?pos:aim;return learningOffsets(s.shape,c.stage,dir).map(([x,y])=>({x:origin.x+x,y:origin.y+y})).filter(p=>p.x>=0&&p.x<7&&p.y>=0&&p.y<7&&!blocked(p.x,p.y))}

const singleNames=[['ファイアボール','ファイアアロー','フレイムランス','ブレイズ','インフェルノ'],['ウォーターボール','アクアアロー','アクアランス','ハイドロブラスト','アビスキャノン'],['ウィンドカッター','エアスラッシュ','ゲイルランス','ストームエッジ','テンペスト'],['ストーンバレット','ロックアロー','アースランス','グランドクラッシュ','ガイアブレイカー'],['スパーク','サンダーボルト','ライトニング','プラズマレイ','ヴォルテックス']];
const areaNames=[['フレイムウェーブ','フレイムバースト','ファイアストーム','ブレイズノヴァ','ヘルフレア'],['アクアミスト','アクアウェーブ','タイダルウェーブ','メイルシュトローム','デリュージュ'],['ガスト','ウィンドバースト','サイクロン','トルネード','ハリケーン'],['ロックフォール','アースウェーブ','グランドシェイク','アースクエイク','カタストロフ'],['スタティック','サンダーバースト','サンダーレイン','ライトニングストーム','ケラウノス']];
const learnSpecialPrefixes={blast:'ブラスト',ice:'アイス',lava:'マグマ',plant:'ヴァイン',light:'ホーリー',dark:'シャドウ',poison:'ヴェノム',crystal:'クリスタル',magnet:'マグネット',sound:'ソニック',gravity:'グラビティ',time:'クロノ',space:'アストラル',life:'ライフ',void:'ヴォイド'};
function nameOf(s){let rank=Math.max(0,Math.min(4,Math.floor((s.stats.strength+s.stats.range+s.stats.area)/3))),i=['fire','water','wind','earth','thunder'].indexOf(s.core);if(i>=0)return(s.form==='basic'?singleNames:areaNames)[i][rank];return learnSpecialPrefixes[s.core]+({basic:['ボール','アロー','ランス','ブラスト','カノン'][rank],emission:'ウェーブ',area:'ストーム',aura:'オーラ',placement:'フィールド'}[s.form])}
export function validatedSpell(input){const d=giftaleRuneGenerate(input),s=d.spell,c=learningPerformance({talents:d.talents},s);return {name:nameOf(s),core:s.core,form:s.form,shape:s.shape,damage:c.damage,mp:c.mp,tiles:c.tiles};}
