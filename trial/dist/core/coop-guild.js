// Guild visitors are fixed loan profiles. They never go through hero creation,
// story recruitment, character migration or level-up draws.
const coopGuild=[
 // id, name, specialty, attack, optional support, growth (HP/MP/power/defense), portrait seed
 ['wind-ranger','リナ','遠くの敵一体を狙う','ranged',null,[2,4,4,2],72],
 ['wind-line','トア','直線上の敵をまとめて攻撃','emission',null,[3,4,3,2],42],
 ['fire','ガルド','近くの強敵を集中攻撃','melee',null,[4,2,4,2],75],
 ['water','ミナ','仲間のHPを回復','ranged','@cure',[3,4,2,3],12],
 ['earth','ロック','仲間の防御力を高める','aura','@guard',[3,3,2,4],13],
 ['thunder','セナ','少ないMPで連戦','ranged',null,[3,4,2,3],14],
 ['blast','バルト','密集した敵をまとめて攻撃','area',null,[2,4,4,2],76],
 ['ice','ネーヴェ','凍結で敵の接近を防ぐ','ranged',null,[2,4,3,3],16],
 ['lava','イグナ','近距離で重い一撃を放つ','melee',null,[4,2,3,3],17],
 ['plant','フィル','つるで敵の動きを封じる','area',null,[3,4,2,3],18],
 ['light','ルーチェ','仲間の状態異常を浄化','ranged','@clean',[3,4,2,3],19],
 ['dark','ノクス','暗闇で敵の攻撃を妨げる','ranged',null,[3,3,3,3],20],
 ['poison','ヴィオ','毒でじわじわと削る','area',null,[3,4,2,3],21],
 ['crystal','ベル','攻撃と同時に仲間に障壁を張る','aura',null,[3,3,2,4],22],
 ['magnet','ジル','敵をまとめて引き寄せる','emission',null,[4,3,2,3],23],
 ['sound','カノン','仲間のMPを補う','ranged','@supply',[4,3,2,3],24]
].map(([id,name,specialty,attack,support,growth,seed])=>({
 id,name,specialty,core:id.startsWith('wind-')?'wind':id,attack,support,growth,seed
}));

function coopGuildDraw(count,excludedIds=[],random=Math.random,first=false){
 const excluded=new Set(excludedIds),pool=coopGuild.filter(n=>!excluded.has(n.id)),out=[];
 while(pool.length&&out.length<count){
  // First visit demonstrates two different ways of using the same element.
  const wind=first?pool.findIndex(n=>n.core==='wind'):-1;
  const fresh=pool.filter(n=>!out.some(m=>m.attack===n.attack&&!!m.support===!!n.support));
  const choices=fresh.length?fresh:pool;
  const index=wind>=0?wind:pool.indexOf(choices[Math.floor(random()*choices.length)]);
  out.push(...pool.splice(index,1));
 }
 return out;
}

function coopGuildBuild(id,level){
 const n=coopGuild.find(x=>x.id===id);
 if(!n)throw Error('ギルドの冒険者が見つかりません');
 const {core,attack,support,seed}=n,a=learningAttributes.find(x=>x.id===core);
 const learning={seed,active:[core],renewalPrimary:core,arts:['@heal','@mana'],talentRules:4,
  balanceVersion:2,attackFormsVersion:2,fixedArtForms:true,spells:[],tuning:{},artTalents:{},
  talents:{'@heal':[51,36,45,62],'@mana':[46,48,42,65]},formTalents:{}};
 const forms=learning.formTalents[core]={};
 for(const key of ['melee','ranged','aura','emission','area']){
  const special=key===attack,scales=learningScalableEffect(a,key);
  forms[key]={power:special?(support||core==='thunder'?78:scales?84:95):52,
   effect:scales?(special&&!support?97:42):null};
 }
 learning.talents[core]=[Math.round(learningMean(Object.values(forms).map(t=>t.power))),
  ['area','aura','emission'].includes(attack)?86:49,attack==='ranged'?90:56,core==='thunder'?100:62];

 function equip(def,key,shape,points){
  const single=key==='melee'||key==='ranged',form=single?'basic':key;
  const stats={strength:0,efficiency:0,range:0,area:0,duration:0,...points};
  const art=def.id.startsWith('@')&&def.tier!=='basic';
  const budget=(def.tier==='basic'?3:5)+learningFormCost(def,form)+Object.values(stats).reduce((sum,v)=>sum+v,0);
  learning.spells.push({id:'guild-'+id+'-'+learning.spells.length,core:def.id,level:11,
   form,shape,stats,budget,target:def.target||'enemy',...(single?{reach:key}:{}),
   ...(art?{artForm:key,fixedArtForm:true}:{}),...(def.id==='@clean'?{fixedStrength:true}:{})});
 }
 const timed=learningDurationEffects.includes(a.effect);
 const primary={
  melee:['point',{strength:5,efficiency:5,duration:timed?2:0}],
  ranged:['point',{strength:3,efficiency:core==='thunder'?7:4,range:core==='wind'?5:4,duration:timed?2:0}],
  emission:['line',{strength:3,efficiency:5,area:3}],
  area:['cross',{strength:2,efficiency:4,range:2,area:1,duration:core==='plant'?3:timed?2:0}],
  aura:['cross',{strength:3,efficiency:5,area:2,duration:timed?2:0}]
 };
 equip(a,attack,...primary[attack]);
 if(attack==='ranged')equip(a,'aura','cross',{strength:2,efficiency:5,area:1});
 else equip(a,'ranged','point',{strength:2,efficiency:4,range:3});
 if(support){
  const clean=support==='@clean',strength=clean?null:96;
  learning.arts.push(support);
  learning.talents[support]=[clean?null:69,52,clean?98:76,73];
  learning.artTalents[support]={order:['basic','aura'],metric:clean?null:'strength',
   forms:{basic:{strength},aura:{strength:clean?null:42}}};
  equip(learningArts.find(x=>x.id===support),'basic','point',
   {strength:clean?0:3,efficiency:clean?6:4,range:4,duration:support==='@guard'?2:0});
 }
 for(const k of ['@heal','@mana'])equip(learningArts.find(x=>x.id===k),'basic','point',{strength:2,efficiency:3});
 const [hp,mp,power,defense]=n.growth.map(v=>100+10*v);
 const src={name:n.name,level:11,appearance:avatarData(seed),hp,mp,power,defense,
  uses:{},spellUses:{},learning,learningDeck:learning.spells.map(s=>s.id)};
 const c=typeof friendNormalize==='function'?friendNormalize(src,level):coopOnline.normalize(src,level);
 c.guildId=id;
 return c;
}
