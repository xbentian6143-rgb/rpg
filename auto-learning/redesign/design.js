// Giftale redesign, isolated first-dungeon playtest.
// The unchanged Giftale model in model.js supplies talent, spell, tuning and effect calculations.
const RD_VERSION=1, RD_KEY='giftale-redesign-preview-v1';
const rdEffects={push:'押し出し',pull:'引き寄せ',freeze:'行動不能',burn:'火傷',root:'拘束',heal:'HP回復',life:'回復・浄化',blind:'暗闇',poison:'毒',shield:'障壁',resonance:'共鳴',gravity:'割合ダメージ',time:'時間加速',pierce:'耐性弱体'};
const rdForms={basic:'単点',emission:'放出',area:'範囲'};
const rdShapes={point:'単点',line:'直線',fan:'扇形',cross:'十字',square:'四角',diamond:'ひし形',ring:'リング'};
const rdColors={fire:'#f17c53',water:'#5eb2f4',wind:'#7edbc0',earth:'#c3a572',thunder:'#f4d65f',blast:'#ffa160',ice:'#9ad9ed',lava:'#e97342',plant:'#8acb6b',light:'#f9df83',dark:'#c3a3e7',poison:'#a4bc77',crystal:'#b8caef',magnet:'#d991b0',sound:'#8dd6dc',gravity:'#aa9de7',time:'#c6a9f7',life:'#81d49e',void:'#d3c5e9'};
const rdHash=(seed,salt)=>((seed>>>0)^Math.imul(salt,0x9e3779b9))>>>0;
const rdDist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const rdSame=(a,b)=>a.x===b.x&&a.y===b.y;
const rdInside=(x,y)=>x>=0&&x<7&&y>=0&&y<7;
const rdNeighbors=({x,y})=>[{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}].filter(v=>rdInside(v.x,v.y));
const rdTiles=()=>Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}));
function rdStatAllocation(g){
 const raw=g.map(x=>85+60*x), vals=raw.map(Math.floor);
 let left=400-vals.reduce((a,b)=>a+b,0);
 const order=raw.map((x,i)=>({i,frac:x-vals[i]})).sort((a,b)=>b.frac-a.frac||a.i-b.i);
 for(let i=0;i<left;i++)vals[order[i%4].i]++;
 return Object.fromEntries(baseStatKeys.map((k,i)=>[k,vals[i]]));
}
function rdDef(core){return learningAttributes.find(a=>a.id===core)}
function rdPerf(c,s){return learningPerformance(c.learning,s,c)}
function rdSpells(c){return c.learning.spells.map(s=>learningEffectiveSpell(c.learning,s.id))}
function rdSpell(c,id){return rdSpells(c).find(s=>s.id===id)}
function rdBasicDamage(c){return Math.round(20*c.power/100)}
function rdReach(sp,c){return sp.form==='emission'?2+c.stage:c.range}
function rdSpellLabel(s){return rdDef(s.core).name+'の'+({point:'魔弾',line:'閃光',fan:'波動',cross:'十字陣',square:'結界',diamond:'魔法陣',ring:'環'}[s.shape]||'魔法')}
function rdEffectLabel(c,ch){
 let e=c.effect,sp=c.special,p=x=>Math.round(x*100)+'%';
 if(!e)return '直接ダメージ';
 if(e==='heal'||e==='life')return '自身＋範囲内の味方 HP'+Math.round(30*ch.power/100*c.strength)+'回復'+(e==='life'?'・状態異常解除':'');
 if(e==='root')return '敵の移動を'+c.duration+'ターン禁止';
 if(e==='freeze')return p(sp.chance)+'で'+c.duration+'ターン行動不能';
 if(e==='push'||e==='pull')return sp.distance+'マス'+rdEffects[e];
 if(e==='blind')return p(sp.rate)+'で敵の攻撃失敗・'+c.duration+'ターン';
 if(e==='poison'||e==='burn')return '最大HPの'+p(sp.rate)+'相当の継続ダメージ・'+c.duration+'ターン';
 if(e==='gravity')return '現在HPの'+p(sp.rate)+'の追加ダメージ';
 if(e==='resonance')return '次の直接攻撃を'+p(sp.rate)+'増幅';
 if(e==='pierce')return '100%以下の耐性を'+p(sp.floor)+'へ';
 if(e==='time')return p(sp.chance)+'で再行動（各自1回／ラウンド）';
 if(e==='shield')return '次の被ダメージを'+Math.round(ch.hp*.15*c.strength)+'軽減';
 return rdEffects[e]||e;
}
function rdCandidates(ch,core,preferred,relaxed=false,level=1){
 const a=rdDef(core);if(!a||core==='space')return [];
 const out=[],tierCost=a.tier==='basic'?3:a.tier==='advanced'?5:7;
 for(const [form,shape] of [['basic','point'],['emission','line'],['emission','fan'],['area','cross'],['area','square'],['area','diamond']]){
  if(!learningAllowedForms(a,level).includes(form))continue;
  const min=tierCost+learningFormCost(a,form);
  for(let strength=0;strength<=3;strength++)for(let efficiency=0;efficiency<=5;efficiency++)for(let range=0;range<=(form==='emission'?0:5);range++){
   const budget=min+strength+efficiency+range;
   if(budget<10||budget>(a.tier==='rare'?14:13))continue;
   const s={id:'learn-'+level+'-redesign-'+core,core,level,form,shape,budget,stats:{strength,efficiency,range,area:0,duration:0},target:'enemy'};
   const c=rdPerf(ch,s), d=c.damage*100/ch.power;
   if(form!=='emission'&&c.range<2||c.range>4||c.mp>Math.floor(ch.mp*.40))continue;
   if(c.tiles===1?(d<40||d>(relaxed?105:95)):(d<25||d>(relaxed?75:68)))continue;
   // Soft preferences, not a power-maximizing search. Keep preferred form and aptitude.
   const t=ch.learning.talents[core], support=!!a.effect;
   const score=(preferred?.form===form?3:0)+(preferred?.shape===shape?1.5:0)
    + (c.mp<=ch.mp/3?1.2:0) + (support?(strength<=1?1.6:0):strength*.35)
    + (form==='area'?t[1]/100:form==='emission'?t[2]/100:t[0]/100)
    + efficiency*t[3]/450+Math.min(1,rdReach(s,c)/3);
   out.push({s,c,score});
  }
 }
 return out;
}
function rdPickInitial(ch,core,preferred,r,level=1){
 let pool=rdCandidates(ch,core,preferred,false,level);
 if(!pool.length)pool=rdCandidates(ch,core,preferred,true,level);
 // Rare edge: preserve the assigned element and usability. Select an affordable point
 // even if a low aptitude misses the preferred damage band.
 if(!pool.length){
   for(let strength=0;strength<=3;strength++)for(let efficiency=0;efficiency<=8;efficiency++)for(let range=2;range<=5;range++){
    const tier=rdDef(core).tier,budget=(tier==='basic'?3:tier==='advanced'?5:7)+strength+efficiency+range;
    if(budget>14)continue;
    const s={id:'learn-'+level+'-redesign-'+core,core,level,form:'basic',shape:'point',budget,stats:{strength,efficiency,range,area:0,duration:0},target:'enemy'},c=rdPerf(ch,s);
    if(c.mp<=Math.floor(ch.mp*.4)&&c.range>=2&&c.damage>=rdBasicDamage(ch))pool.push({s,c,score:c.damage/ch.power*3-c.mp/ch.mp});
   }
 }
 if(!pool.length)throw Error('初期魔法の生成に失敗しました');
 // First choose from legal shapes, then candidate. Avoid selecting solely for direct damage.
 const ranked=pool.sort((a,b)=>b.score-a.score);
 const subset=ranked.filter(x=>x.score>=ranked[0].score-2.1);
 return learningPick(subset,x=>1+Math.max(0,x.score),r).s;
}
function rdCreate(seed){
 const learning=learningCreate(seed), base=learning.spells.find(s=>s.id==='learn-1-5')||learning.spells.at(-1);
 const gOwner={},g=drawGrowthWeights(learningRandom(seed^0x63c52b8e),gOwner);
 const ch={seed:seed>>>0,level:1,xp:0,g,growthTier:gOwner.growthTier,baseGrowthVersion:3,uses:{},spellUses:{},...rdStatAllocation(g),learning};
 const core=base?.core&&base.core!=='space'?base.core:learning.active.find(k=>k!=='space'&&rdDef(k));
 const spell=rdPickInitial(ch,core,base,learningRandom(rdHash(seed,91)));
 learning.spells=[spell];learning.processedLevel=1;learning.discoveryIntro=0;learning.nextSpellSerial=1;learning.tuning={};
 return ch;
}
function rdSummary(ch){
 const s=rdSpells(ch)[0],c=rdPerf(ch,s);
 return {s,c,reach:rdReach(s,c),area:c.tiles>1,eff:c.mp/ch.mp,control:['root','freeze','blind','push','pull','time','pierce','resonance'].includes(c.effect),aid:['heal','life','shield'].includes(c.effect),heavy:c.damage>=60&&c.tiles<=2};
}
function rdCompatibility(hero,other){
 const a=rdSummary(hero),b=rdSummary(other);
 if(a.s.core===b.s.core||Math.max(a.c.damage,b.c.damage)<60)return -Infinity;
 let score=0;
 if(a.area!==b.area)score+=3;
 if(a.heavy!==b.heavy)score+=2;
 if(a.reach!==b.reach)score+=2;
 if(a.control&&b.heavy||b.control&&a.heavy)score+=4;
 if(a.aid&&b.heavy||b.aid&&a.heavy)score+=4;
 if(a.c.effect==='resonance'&&b.c.damage>=60||b.c.effect==='resonance'&&a.c.damage>=60)score+=2;
 if(a.c.damage<50&&b.c.damage>=60)score+=3;
 if(a.eff>.30&&b.eff<=.30)score+=2;
 if(a.eff>.33&&b.eff>.33)score-=3;
 if(hero.g.indexOf(Math.max(...hero.g))!==other.g.indexOf(Math.max(...other.g)))score+=1;
 return score;
}
function rdCompanion(hero){
 const r=learningRandom(rdHash(hero.seed,783)),pool=[];
 for(let i=0;i<32;i++){
  const seed=Math.floor(r()*4294967296)>>>0;
  try{const c=rdCreate(seed),score=rdCompatibility(hero,c);if(Number.isFinite(score))pool.push({c,score});}catch{}
 }
 // Bounded additional candidates only if the party has no legal complementary member.
 for(let i=0;!pool.length&&i<128;i++){
  try{const c=rdCreate(Math.floor(r()*4294967296)>>>0),score=rdCompatibility(hero,c);if(Number.isFinite(score))pool.push({c,score});}catch{}
 }
 if(!pool.length)throw Error('仲間の生成に失敗しました');
 pool.sort((a,b)=>b.score-a.score);
 return learningPick(pool.slice(0,6),o=>Math.max(1,5+o.score-pool[0].score),r).c;
}
function rdMember(character,name,gender){return {character,name,gender,hp:character.hp,mp:character.mp,hpSacrifice:0,pos:{x:0,y:0},effects:{},acted:false,hpRests:0,mpRests:0}}
function rdNew(seed,gender='男'){
 const hero=rdCreate(seed),comp=rdCompanion(hero),r=learningRandom(rdHash(comp.seed,41));
 const companionGender=r()<.5?'男':'女',names=giftaleCompanionNames(companionGender),name=names[Math.floor(r()*names.length)];
 return {version:RD_VERSION,seed,gender,phase:'reveal',floor:0,round:1,active:0,step:'move',selected:null,aim:null,origin:null,party:[rdMember(hero,'あなた',gender),rdMember(comp,name,companionGender)],enemies:[],walls:[],fields:[],log:[],clears:0,tuned:false};
}
const rdFloorDefs=[
 {name:'草原の洞窟・入口',enemies:[['洞窟スライム',100,9,1,1,3,2]],walls:[]},
 {name:'草原の洞窟・魔物の巣',enemies:[['ゴブリン',90,13,2,2,3,2],['小型スライム',50,9,1,1,2,2],['小型スライム',50,9,1,1,4,2]],walls:[{x:1,y:3},{x:5,y:3}]},
 {name:'草原の洞窟・守護者',enemies:[['古いゴーレム',210,23,1,1,3,1],['石の精霊',50,10,2,1,2,2],['石の精霊',50,10,2,1,4,2]],walls:[{x:1,y:3},{x:5,y:3}]}
];
function rdLog(run,msg){run.log.unshift(msg);if(run.log.length>60)run.log.length=60}
function rdStartFloor(run,floor){
 run.phase='battle';run.floor=floor;run.round=1;run.active=0;run.step='move';run.selected=null;run.aim=null;run.origin=null;
 run.walls=rdFloorDefs[floor].walls.map(v=>({...v}));run.fields=[];
 run.party.forEach((m,i)=>{m.pos={x:i?4:2,y:5};m.effects={};m.acted=false;m.hpRests=0;m.mpRests=0;delete m.timeExtraGranted;delete m.timeRepeatPending});
 run.enemies=rdFloorDefs[floor].enemies.map(([name,max,atk,range,move,x,y],i)=>({name,max,hp:max,atk,range,move,x,y,effects:{},boss:floor===2&&i===0,warning:null,attacks:0,seen:{},id:floor+'-'+i}));
 run.active=run.party.findIndex(m=>m.hp>0);
 rdLog(run,rdFloorDefs[floor].name+'に到着。');
}
function rdBlocked(run,x,y){return !rdInside(x,y)||run.walls.some(v=>v.x===x&&v.y===y)||run.fields.some(v=>v.kind==='wall'&&v.x===x&&v.y===y)}
function rdOccupied(run,x,y,except=null){return run.party.some(m=>m!==except&&m.hp>0&&m.pos.x===x&&m.pos.y===y)||run.enemies.some(e=>e!==except&&e.hp>0&&e.x===x&&e.y===y)}
function rdMoveRange(run,pos,limit,except){
 const q=[{...pos,steps:0,path:[]}],seen=new Set([pos.x+','+pos.y]);
 for(let i=0;i<q.length;i++){let v=q[i];if(v.steps>=limit)continue;
  for(const z of rdNeighbors(v)){let k=z.x+','+z.y;if(seen.has(k)||rdBlocked(run,z.x,z.y)||rdOccupied(run,z.x,z.y,except))continue;seen.add(k);q.push({...z,steps:v.steps+1,path:[...v.path,z]});}
 }
 return q;
}
function rdRay(run,from,to){
 const dx=to.x-from.x,dy=to.y-from.y,n=Math.max(Math.abs(dx),Math.abs(dy));
 for(let i=1;i<=n;i++)if(rdBlocked(run,Math.round(from.x+dx*i/n),Math.round(from.y+dy*i/n)))return false;
 return true;
}
function rdMove(run,pos){
 const m=run.party[run.active];if(run.phase!=='battle'||run.step!=='move'||m.acted||m.hp<=0)return false;
 const reachable=rdMoveRange(run,m.pos,2,m);if(!reachable.some(p=>rdSame(p,pos)))return false;
 run.origin={...m.pos};m.pos={...pos};run.step='act';run.selected=rdSpells(m.character)[0].id;run.aim=null;return true;
}
function rdCancelMove(run){const m=run.party[run.active];if(run.step==='act'&&run.origin)m.pos={...run.origin};run.origin=null;run.step='move';run.selected=null;run.aim=null}
function rdSwitch(run,i){if(run.step!=='move'||!run.party[i]||run.party[i].acted||!run.party[i].hp)return false;run.active=i;return true}
function rdPreview(run,member,id,aim,from=member.pos){
 if(!aim||rdBlocked(run,aim.x,aim.y))return {cells:[],c:null,s:null};
 if(id==='basic'){
   const good=rdDist(from,aim)<=2&&run.enemies.some(e=>e.hp>0&&rdSame(e,aim))&&rdRay(run,from,aim);
   return {cells:good?[{...aim}]:[],c:{damage:rdBasicDamage(member.character),mp:0,effect:'',attack:true,tiles:1,range:2},s:null};
 }
 const s=rdSpell(member.character,id);if(!s)return {cells:[],c:null,s:null};
 const c=rdPerf(member.character,s);let cells=learningTargetCells(s,c,from,aim,(x,y)=>rdBlocked(run,x,y));
 if(s.form==='emission'||c.range===1)cells=cells.filter(v=>rdRay(run,from,v));
 const enemy=cells.some(v=>run.enemies.some(e=>e.hp>0&&rdSame(e,v))),ally=['heal','life','shield','time'].includes(c.effect)&&cells.some(v=>run.party.some(m=>m.hp>0&&rdSame(m.pos,v)));
 if(!enemy&&!ally)return {cells:[],c,s};
 return {s,c,cells};
}
function rdRes(run,e,core){
 if(!core||run.floor===0)return 1;
 const i=learningAttributes.findIndex(a=>a.id===core);
 return [1,1,1.25,1,1.5][(i+Number(e.id.split('-')[1])*2+run.floor)%5];
}
function rdEndAction(run){
 let m=run.party[run.active];learningFinishMemberAction(m);run.step='move';run.selected=null;run.aim=null;run.origin=null;
 if(rdCheckClear(run))return;
 let i=run.party.findIndex(v=>v.hp>0&&!v.acted);
 if(i>=0){run.active=i;return;}
 rdEnemyRound(run);
}
function rdCast(run,id,aim){
 if(run.phase!=='battle'||run.step!=='act')return false;
 const m=run.party[run.active],ch=m.character,{s,c,cells}=rdPreview(run,m,id,aim);
 if(!c||!cells.length||c.mp>m.mp)return false;
 m.mp-=c.mp;
 const targets=run.enemies.filter(e=>e.hp>0&&cells.some(v=>rdSame(v,e)));
 const usedEffect=s?c.effect:'';
 rdLog(run,m.name+'：'+(s?rdSpellLabel(s):'魔力弾')+' 発動'+(c.mp?'（MP −'+c.mp+'）':''));
 for(const e of targets){
  const core=s?.core,res=rdRes(run,e,core);
  if(core)e.seen[core]=Math.round(res*100);
  if(usedEffect==='gravity'){let d=Math.round(e.hp*c.special.rate);e.hp=Math.max(0,e.hp-d);if(d)rdLog(run,e.name+'に割合ダメージ '+d);}
  let d=s?learningDamage(c,res,e):c.damage;
  if(m.effects.boost)d=Math.round(d*(1+learningArtCurve(m.effects.boost.q,1)));
  if(e.effects.break)d=Math.round(d*(1+learningArtCurve(e.effects.break.q,.5)));
  if(d>0&&e.effects.resonance){d=Math.round(d*(1+e.effects.resonance.q));delete e.effects.resonance;}
  e.hp=Math.max(0,e.hp-d);rdLog(run,e.name+'に '+d+' ダメージ'+(!e.hp?'・撃破！':''));
 }
 if(s){
  const before=run.party.map(x=>({hp:x.hp,mp:x.mp,effects:JSON.stringify(x.effects)}));
  const beforeEnemy=targets.map(e=>({e,x:e.x,y:e.y,effects:JSON.stringify(e.effects)}));
  const b={party:run.party,actor:run.active,hp:m.hp,mp:m.mp,pos:m.pos,effects:m.effects,hpSacrifice:0,aim,enemies:run.enemies,fields:run.fields,log:run.log,turn:run.round};
  learningApplyEffect(ch,b,s,c,targets.filter(e=>e.hp>0),cells,{blocked:(x,y)=>rdBlocked(run,x,y),occupied:(x,y)=>rdOccupied(run,x,y)});
  m.hp=b.hp;m.mp=b.mp;m.pos=b.pos;m.effects=b.effects;
  run.party.forEach((x,i)=>{if(x.hp>before[i].hp)rdLog(run,x.name+'のHP ＋'+(x.hp-before[i].hp));if(JSON.stringify(x.effects)!==before[i].effects)rdLog(run,x.name+'に'+(rdEffects[c.effect]||'効果')+'が発動');});
  beforeEnemy.forEach(({e,x,y,effects})=>{if(e.hp&&(x!==e.x||y!==e.y||effects!==JSON.stringify(e.effects)))rdLog(run,e.name+'に'+(rdEffects[c.effect]||'効果')+'が発動');});
  ch.uses[s.core]=(ch.uses[s.core]||0)+1;ch.spellUses[id]=(ch.spellUses[id]||0)+1;
 }
 rdEndAction(run);return true;
}
function rdRecover(run,type){
 if(run.phase!=='battle'||run.step!=='move')return false;
 const m=run.party[run.active],ch=m.character;
 if(type==='mp'){if(m.mpRests>=3||m.mp===ch.mp)return false;let n=Math.min(ch.mp-m.mp,Math.round(ch.mp*.2));m.mp+=n;m.mpRests++;rdLog(run,m.name+'：魔力生成 MP ＋'+n);}
 else if(type==='hp'){if(m.hpRests>=3||m.hp===ch.hp)return false;let n=Math.min(ch.hp-m.hp,Math.round(ch.hp*.1));m.hp+=n;m.hpRests++;rdLog(run,m.name+'：休息 HP ＋'+n);}
 else rdLog(run,m.name+'：待機');
 rdEndAction(run);return true;
}
function rdEnemyRound(run){
 // Apply the same direct-effect curves, duration semantics, and poison/burn scaling as the original model.
 for(const e of run.enemies){
  if(!e.hp)continue;
  for(const k of ['burn','poison'])if(e.effects[k]){const ef=e.effects[k],d=Math.round(k==='burn'&&Number.isFinite(ef.rate)?e.max*ef.rate:(k==='poison'?e.max*.05:8)*ef.q);e.hp=Math.max(0,e.hp-d);rdLog(run,e.name+'：'+rdEffects[k]+' '+d+'ダメージ');if(!e.hp)break;}
 }
 if(rdCheckClear(run))return;
 for(const e of run.enemies){
  if(!e.hp)continue;
  let live=run.party.filter(m=>m.hp>0);if(!live.length)break;
  let target=live.sort((a,b)=>rdDist(e,a.pos)-rdDist(e,b.pos))[0];
  if(e.effects.freeze){rdLog(run,e.name+'は行動不能');continue;}
  if(e.warning){
   const area=e.warning;e.warning=null;rdLog(run,e.name+'の範囲攻撃！');
   const victims=live.filter(m=>area.some(v=>rdSame(v,m.pos)));
   for(const m of victims)rdEnemyHit(run,e,m,1.5);
   if(!victims.length)rdLog(run,'全員が攻撃を回避した。');continue;
  }
  if(rdDist(e,target.pos)>e.range||!rdRay(run,e,target.pos)){
   if(!e.effects.root){
    const positions=rdMoveRange(run,e,e.move,e).sort((a,b)=>rdDist(a,target.pos)-rdDist(b,target.pos)||a.steps-b.steps);
    if(positions.length&&rdDist(positions[0],target.pos)<rdDist(e,target.pos)){e.x=positions[0].x;e.y=positions[0].y;}
   }
   continue;
  }
  if(e.boss&&e.attacks++%2===0){e.warning=rdTiles().filter(v=>rdDist(v,target.pos)<=1);rdLog(run,e.name+'が大技を予告。赤いマスから避難！');continue;}
  rdEnemyHit(run,e,target,1);
 }
 if(run.party.every(m=>!m.hp)){run.phase='defeat';rdLog(run,'探索終了。再挑戦できます。');return;}
 for(const e of run.enemies){for(const k of Object.keys(e.effects)){
   const v=e.effects[k];if(['voidWeak','resonance','break','erode'].includes(k)&&v.fresh){delete v.fresh;continue;}
   if(--v.n<=0)delete e.effects[k];
 }}
 for(const m of run.party){for(const k of Object.keys(m.effects)){if(--m.effects[k].n<=0)delete m.effects[k];}m.acted=false;learningResetAcceleration(m);}
 run.round++;run.active=run.party.findIndex(v=>v.hp>0);
}
function rdEnemyHit(run,e,m,mult){
 if(e.effects.blind&&Math.random()<Math.min(.8,.3*e.effects.blind.q)){rdLog(run,e.name+'の攻撃が暗闇で失敗');return;}
 let d=Math.round(e.atk*mult*100/Math.max(80,m.character.defense));
 if(m.effects.shield){d=Math.max(0,d-Math.round(m.character.hp*.15*m.effects.shield.q));delete m.effects.shield;}
 m.hp=Math.max(0,m.hp-d);rdLog(run,e.name+'：'+m.name+'に '+d+' ダメージ'+(!m.hp?'・戦闘不能':''));
}
function rdCheckClear(run){
 if(run.enemies.some(e=>e.hp>0))return false;
 rdLog(run,'階層クリア！');
 if(run.floor===2){
  run.phase='clear';run.clears++;
  if(run.clears===1)for(const m of run.party){
   const c=m.character;grantExperience(c,100,learningRandom(rdHash(c.seed,2)));
   const old=new Set(c.learning.spells.map(s=>s.core)),pool=c.learning.active.filter(id=>id!=='space'&&!old.has(id));
   const r=learningRandom(rdHash(c.seed,934)),ordered=pool.sort((a,b)=>learningMean(c.learning.talents[b])-learningMean(c.learning.talents[a]));
   for(let id of ordered){try{let s=rdPickInitial(c,id,null,r,2);c.learning.spells.push(s);break}catch{}}
   c.learning.processedLevel=c.level;
  }
  return true;
 }
 run.phase=run.floor===1&&!run.tuned?'workshop':'stairs';return true;
}
function rdContinue(run){
 if(run.phase==='reveal')rdStartFloor(run,0);
 else if(run.phase==='stairs'||run.phase==='workshop'){if(run.floor===1)run.tuned=true;rdStartFloor(run,run.floor+1);}
 else if(run.phase==='defeat'||run.phase==='clear'){for(const m of run.party){m.hp=m.character.hp;m.mp=m.character.mp;}rdStartFloor(run,0);}
}
function rdTuneOptions(ch,id){
 const base=ch.learning.spells.find(s=>s.id===id);if(!base)return [];
 const before=rdPerf(ch,learningEffectiveSpell(ch.learning,id));
 const fields=learningTuneFields(base),out=[];
 for(const goal of ['strength','efficiency','range','area']){
  if(!fields.includes(goal))continue;
  let candidates=[];
  for(const from of fields.filter(x=>x!==goal)){
   for(let n=1;n<=Math.min(3,Math.floor(base.budget*.3));n++){
    const patch={delta:{[goal]:n,[from]:-n}};
    try{const s=learningTunePreview(base,patch),c=rdPerf(ch,s);if(c.mp>ch.mp)continue;
    const improvement=goal==='strength'?c.damage-before.damage:goal==='efficiency'?before.mp-c.mp:goal==='range'?c.range-before.range:c.tiles-before.tiles;
    if(improvement>0)candidates.push({goal,patch,s,c,improvement});}catch{}
   }
  }
  if(goal==='area'&&base.form!=='basic')for(const shape of learningShape[base.form]||[])try{const patch={shape,delta:{}},s=learningTunePreview(base,patch),c=rdPerf(ch,s);if(c.tiles>before.tiles&&c.mp<=ch.mp)candidates.push({goal,patch,s,c,improvement:c.tiles-before.tiles});}catch{}
  if(candidates.length){candidates.sort((a,b)=>b.improvement-a.improvement||a.c.mp-b.c.mp);out.push(candidates[0]);}
 }
 return out;
}
function rdTune(run,id,patch){if(run.phase!=='workshop')return false;try{learningTuneSave(run.party[0].character.learning,id,patch);run.tuned=true;rdLog(run,'固有魔法を改良した。');rdContinue(run);return true;}catch{return false;}}
