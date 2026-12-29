// Auto-learning experiment: independent catalog, not yet wired to battle.
const learningAttributes=[
['fire','火','🔥','basic',''],['water','水','💧','basic',''],['wind','風','🌪️','basic',''],['earth','土','🪨','basic',''],['thunder','雷','⚡','basic',''],
['blast','爆発','💥','advanced','push'],['ice','氷','❄️','advanced','freeze'],['lava','溶岩','🌋','advanced','burn'],['plant','植物','🌿','advanced','root'],['light','光','☀️','advanced','heal'],['dark','闇','🌑','advanced','blind'],['poison','毒','☠️','advanced','poison'],['crystal','結晶','💎','advanced','shield'],['magnet','磁力','','advanced','pull'],['sound','音','🔊','advanced','resonance'],
['gravity','重力','🌀','rare','gravity'],['time','時間','⏳','rare','time'],['space','空間','🌌','rare','space'],['life','生命','🌱','rare','life'],['void','虚無','🟣','rare','pierce']
].map(([id,name,icon,tier,effect])=>({id,name,icon,tier,effect}));
const learningArts=[
['heal','ヒール','basic',2,'self'],['mana','マナチャージ','basic',2,'self'],['guard','防御強化','advanced',4,'ally'],['boost','攻撃強化','advanced',6,'ally'],['weak','攻撃低下','advanced',7,'enemy'],
['cure','ヒールリンク','advanced',5,'ally'],['supply','マナリンク','advanced',5,'ally'],['regen','HP再生','advanced',5,'ally'],['manaregen','MP再生','advanced',5,'ally'],['clean','浄化','advanced',5,'ally'],['shield','バリア','advanced',5,'ally'],['wall','壁生成','advanced',5,'tile'],['evade','回避強化','advanced',6,'ally'],['movebuff','移動強化','advanced',6,'ally'],['rangebuff','射程強化','advanced',6,'ally'],['effectbuff','効果強化','advanced',6,'ally'],['break','防御低下','advanced',7,'enemy'],['slow','鈍足','advanced',7,'enemy'],['root','拘束','advanced',7,'enemy'],['blind','暗闇','advanced',7,'enemy'],['block','回復阻害','advanced',7,'enemy'],['push','プッシュ','advanced',8,'enemy'],['pull','プル','advanced',8,'enemy'],['dash','転移','advanced',8,'self'],
['reflect','反射','rare',5,'ally'],['nullify','ダメージ無効','rare',5,'ally'],['seal','封印','rare',7,'enemy'],['erode','耐性弱体','rare',7,'enemy'],['swap','位置交換','rare',8,'enemy'],['teamboost','戦意強化','rare',6,'ally'],['teamguard','集団防御','rare',6,'ally'],['mpbuff','消費軽減','rare',6,'ally']
].map(([id,name,tier,level,target])=>({id:'@'+id,name,tier,level,target,effect:id}));
const learningLegacyArts=learningArts.map(a=>({...a}));
// Preserve the original draw order/weights for a saved character or a companion rebuilt from its seed.
const learningV5RetiredArts=new Set(['@effectbuff','@swap','@teamboost','@teamguard','@mpbuff']);
const learningV6RetiredArts=new Set(['@movebuff','@rangebuff','@slow','@erode']);
const learningRetiredArts=new Set([...learningV5RetiredArts,...learningV6RetiredArts]);
for(const a of learningArts){if(learningRetiredArts.has(a.id))a.retired=true;if(a.id==='@dash'){a.tier='rare';a.target='tile'}}
function learningArtCurve(q,cap){return cap*(1-(1-Math.min(1,Math.max(0,q)/6))**2)}
function learningArtDistance(q){return Math.max(1,Math.min(3,Math.round(q)))}
function learningSupport(a){return a.id.startsWith('@')&&a.tier!=='basic'&&!['wall','push','pull'].includes(a.effect)}
function learningFormCost(a,form){return learningSupport(a)?({basic:0,emission:1,area:1,aura:1,placement:1}[form]):({basic:0,emission:2,area:3,aura:2,placement:3}[form])}
function learningTimedDuration(a,v,spellLevel=1){if(a.id==='@root')return spellLevel>=50&&v.duration>=5?4:1+Math.floor(Math.min(5,Math.max(0,v.duration))/2);if(a.id==='life')return 1;if(a.id.startsWith('@')&&a.tier!=='basic'&&a.effect!=='wall'){let cap=['reflect','seal'].includes(a.effect)?2:['blind','boost','guard','weak','break','evade','nullify'].includes(a.effect)?3:6;return Math.min(cap,1+Math.max(0,v.duration))}return 1+Math.floor(v.duration/(a.id==='plant'?3:2))}
function learningAvailableArt(a){return !a.retired}
function learningNormalizeArts(state){
 // Replay the V5 draw before replacing V6 retirements, without touching the opening RNG.
 const catalog=learningArts.filter(a=>!learningV5RetiredArts.has(a.id));
 const arts=state.arts.filter(id=>catalog.some(a=>a.id===id)),r=learningRandom(state.seed^0x116a733d);
 for(const id of state.arts){
  if(!learningV5RetiredArts.has(id)||id==='@effectbuff')continue;
  const old=learningLegacyArts.find(a=>a.id===id);
  const free=catalog.filter(a=>a.tier!=='basic'&&!arts.includes(a.id)&&!giftalePromotedArts.includes(a.id));
  const pool=free.filter(a=>a.tier===old?.tier);
  if(free.length)arts.push(learningPick(pool.length?pool:free,()=>1,r).id);
 }
 state.arts=[...new Set(arts)];
 learningMigrateArts(state);
 return state;
}
// Link spell targets for the spellbook and talent cards. Legacy casts may omit the caster.
function giftaleLinkTarget(form,includeCaster){
 return {basic:'自分か仲間一人',emission:includeCaster?'自分と前方の仲間':'前方の仲間',aura:'自分と周囲の仲間',area:'範囲内の自分や仲間'}[form]||'自分や仲間';
}
const learningForms=['basic','emission','area','aura','placement'];
function learningPick(pool,weight,random){let r=random()*pool.reduce((s,x)=>s+weight(x),0);for(const x of pool){r-=weight(x);if(r<0)return x}return pool[pool.length-1]}
function learningCount(random){let r=random();return r<.7?1:r<.93?2:r<.99?3:r<.999?4:5}
function learningDrawAttributes(random=Math.random){let pool=learningAttributes.filter(x=>x.tier!=='basic'),out=learningAttributes.filter(x=>x.tier==='basic').map(x=>x.id),n=learningCount(random);for(let i=0;i<n;i++){let tier=random()<.1?'rare':'advanced',choices=pool.filter(x=>x.tier===tier);if(!choices.length)choices=pool;let x=learningPick(choices,()=>1,random);out.push(x.id);pool=pool.filter(y=>y!==x)}return out}
function learningBudget(level,random=Math.random){return Math.max(1,Math.round(10+2.3*Math.sqrt(Math.max(0,level-1))+(random()+random()-1)*4+(random()<.01?8:0)))}
function learningEffectStrength(effect,q,attack=true){q=Math.max(0,q);switch(effect){case 'freeze':return {chance:Math.min(.6,.15*q)};case 'push':case 'pull':return {distance:q>=2.5?3:q>=1.5?2:1};case 'interrupt':return {chance:Math.min(.9,.6*q)};case 'time':return {chance:Math.min(.8,.15*q),extraActions:1};case 'gravity':return {rate:Math.min(.3,.05*q)};case 'blind':return {rate:attack?Math.min(.8,.15*q):learningArtCurve(q,.8)};case 'burn':case 'poison':return {rate:Math.min(.12,.04*q)};case 'pierce':case 'erode':return {floor:1+Math.min(1,.15*q)};case 'boost':return {rate:learningArtCurve(q,1)};case 'guard':case 'weak':case 'reflect':case 'nullify':return {rate:learningArtCurve(q,.8)};case 'break':return {rate:learningArtCurve(q,.5)};case 'evade':return {rate:learningArtCurve(q,.6)};case 'movebuff':case 'rangebuff':case 'slow':return {distance:learningArtDistance(q)};case 'resonance':return {rate:Math.min(.75,.25*q)};default:return {strength:q}}}
