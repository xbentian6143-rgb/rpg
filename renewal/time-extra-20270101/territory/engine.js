/* Giftale isolated sparring rules. No network or save dependencies. */
(function(root,factory){const api=factory(typeof module==='object'?require('../core/magic-emission-ray.js'):root.giftaleEmissionClearRay);if(typeof module==='object')module.exports=api;else root.GiftaleSpar=api})(globalThis,function(emissionRay){
'use strict';
const key=p=>p.y*7+p.x,xy=k=>({x:k%7,y:Math.floor(k/7)}),inside=p=>p.x>=0&&p.x<7&&p.y>=0&&p.y<7,dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),eq=(a,b)=>key(a)===key(b),clamp=(x,min,max)=>Math.max(min,Math.min(x,max)),clone=x=>JSON.parse(JSON.stringify(x)),alive=u=>u.health>0,team=(b,t)=>b.units.filter(u=>u.team===t&&alive(u)),ready=(b,t)=>team(b,t).filter(u=>!u.acted),neighbors=p=>[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>({x:p.x+x,y:p.y+y})).filter(inside);
const statuses={boost:'攻撃↑',guard:'防御↑',weak:'攻撃↓',break:'防御↓',regen:'HP再生',manaregen:'MP再生',burn:'火傷',poison:'毒',root:'拘束',blind:'暗闇',seal:'封印',shield:'結晶障壁',voidWeak:'虚無',freeze:'凍結',slow:'鈍足',rangebuff:'射程↑',movebuff:'移動↑',time:'加速',reflect:'反射',nullify:'無効化',evade:'回避',resonance:'共鳴'};
function shuffle(a,r){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function blocked(b,p){return !inside(p)||b.walls.includes(key(p))||b.fields.some(f=>f.k===key(p)&&f.hp>0&&f.n>0)}
function occupied(b,p,except){return b.units.some(u=>alive(u)&&u.id!==except&&eq(u.pos,p))}
function connected(walls){let valid=[...Array(49).keys()].filter(x=>!walls.includes(x)),seen=new Set([valid[0]]),q=[valid[0]];while(q.length){for(let p of neighbors(xy(q.shift()))){let k=key(p);if(!walls.includes(k)&&!seen.has(k)){seen.add(k);q.push(k)}}}return seen.size===valid.length}
function start(a,d,opts={}){let r=opts.random||Math.random,first=1,walls=[],candidates=shuffle([...Array(21)].map((_,i)=>i+14),r);for(let k of candidates){if(walls.length>=3+Math.floor(r()*3))break;if(connected([...walls,k]))walls.push(k)}let units=[];for(let t=0;t<2;t++){let p=t?d:a,spawn=shuffle([...Array(14)].map((_,i)=>i+(t?0:35)),r);p.chars.slice(0,3).forEach((c,i)=>units.push({...clone(c),team:t,id:t+'-'+i,pos:xy(spawn[i]),health:opts.territory&&!t&&opts.carry?.[i]?Math.max(0,Math.min(c.hp,opts.carry[i].health)):c.hp,maxHP:opts.territory&&!t&&opts.carry?.[i]?Math.max(1,Math.min(c.hp,opts.carry[i].maxHP)):c.hp,mana:opts.territory&&!t&&opts.carry?.[i]?Math.max(0,Math.min(c.mp,opts.carry[i].mana)):c.mp,territory:!!opts.territory,acted:false,fx:{},used:{},usedCore:{}}))}return{units,walls,fields:[],round:1,turn:first,first,actions:0,turnHistory:[],...(opts.timeRuleVersion===0?{}:{timeRuleVersion:1}),result:null,log:[opts.territory?'領地戦開始！ 防衛側が先攻。':'模擬戦開始！ 相手の先攻。'],last:[],random:r}}
// Stable roster order for the opposing side. A successful time spell may
// grant a bonus action, but the remaining ordinary enemy actions stay first.
function enemyReady(b){return ready(b,1).slice().sort((a,z)=>Number(!!a.extra)-Number(!!z.extra))}
function eligible(b,u){return !b.result&&!!u&&u.team===b.turn&&alive(u)&&!u.acted&&(u.team===0||enemyReady(b)[0]?.id===u.id)}
// Normal slots alternate; successful time effects append anonymous slots to
// the END of this round. Unit eligibility is independent of slot identity.
function alternatingSlots(b){
 const counts=[ready(b,0).length,ready(b,1).length],slots=[];let side=b.turn;
 while(counts[0]||counts[1]){if(!counts[side])side=1-side;slots.push({team:side,extra:false});counts[side]--;side=1-side}
 return slots;
}
function pruneTimeSlots(b){
 for(const side of [0,1]){
  let excess=b.timeSlots.filter(slot=>slot.team===side).length-ready(b,side).length;
  for(let i=b.timeSlots.length-1;i>=0&&excess>0;i--)if(b.timeSlots[i].team===side){b.timeSlots.splice(i,1);excess--}
 }
}
// Derive the display from the same remaining actions as the scheduler.
// Own slots are anonymous: the player is free to choose their next member.
function turnOrder(b){
 const done=(b.turnHistory||[]).map(h=>({...h,state:'done'}));
 if(b.result)return done;
 if(b.timeSlots){
  const enemies=enemyReady(b);
  return [...done,...b.timeSlots.map((slot,i)=>({...slot,...(slot.team?{id:enemies[0]?.id,name:enemies.shift()?.name||'相手'}:{name:'自分'}),state:i?'next':'current'}))];
 }
 const enemies=enemyReady(b).map(u=>({team:1,id:u.id,name:u.name,extra:!!u.extra}));
 const own=ready(b,0).map(()=>({team:0,name:'自分'}));
 const queues=[own,enemies],pending=[];let t=b.turn;
 while(own.length||enemies.length){
  if(!queues[t].length)t=1-t;
  pending.push({...queues[t].shift(),state:pending.length?'next':'current'});
  t=1-t;
 }
 return [...done,...pending];
}
function moves(b,u){let result=[u.pos];if(u.fx.root||u.fx.freeze)return result;let n=clamp(2+(u.fx.movebuff?.distance||0)-(u.fx.slow?.distance||0),0,4),seen=new Set([key(u.pos)]),front=[u.pos];for(let i=0;i<n;i++){let next=[];for(let p of front)for(let v of neighbors(p)){let k=key(v);if(!seen.has(k)&&!blocked(b,v)&&!occupied(b,v,u.id)){seen.add(k);next.push(v);result.push(v)}}front=next}return result}
function offsets(shape,stage,dir){let out=[],h=1+stage;if(shape==='point')return [[0,0]];if(shape==='line'||shape==='fan'){for(let i=1;i<=2+stage;i++)for(let j=-(shape==='fan'?i-1:0);j<=(shape==='fan'?i-1:0);j++)out.push([dir[0]*i-dir[1]*j,dir[1]*i+dir[0]*j]);return out}for(let y=-h;y<=h;y++)for(let x=-h;x<=h;x++){if(shape==='square'||shape==='cross'&&(x===0||y===0)||shape==='diamond'&&Math.abs(x)+Math.abs(y)<=h||shape==='ring'&&Math.max(Math.abs(x),Math.abs(y))===h)out.push([x,y])}return out}
function ray(b,a,z){let dx=z.x-a.x,dy=z.y-a.y,n=Math.max(Math.abs(dx),Math.abs(dy));for(let i=1;i<n;i++)if(blocked(b,{x:Math.round(a.x+dx*i/n),y:Math.round(a.y+dy*i/n)}))return false;return true}
function perf(u,s){let range=s.range;if(u.fx.rangebuff&&range>0&&s.form!=='emission'&&s.reach!=='melee')range=Math.min(6,range+u.fx.rangebuff.distance);return {...s,range}}
function cells(b,u,s,pos,aim){s=perf(u,s);if(!Number.isInteger(aim.x)||!Number.isInteger(aim.y)||!inside(aim)||dist(pos,aim)>s.range||s.form==='emission'&&dist(pos,aim)!==1||s.effect==='dash'&&s.form==='basic'&&(blocked(b,aim)||occupied(b,aim,u.id)))return [];let dx=aim.x-pos.x,dy=aim.y-pos.y,dir=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||-1],origin=['aura','emission'].includes(s.form)?pos:aim,of=offsets(s.shape,s.stage,dir);if(s.includeCaster)of.push([0,0]);return of.map(([x,y])=>({x:origin.x+x,y:origin.y+y})).filter(p=>inside(p)&&!b.walls.includes(key(p))&&(!blocked(b,p)||b.fields.some(f=>f.k===key(p)&&f.hp>0))&&(s.form==='emission'?emissionRay(pos,p,(x,y)=>blocked(b,{x,y}),false):s.range!==1||s.effect==='dash'||ray(b,pos,p)))}
function canCast(u,s){return u.mana>=s.mp&&(!s.hpCost||u.maxHP>Math.floor(u.hp*.2))&&!u.fx.freeze&&!u.fx.seal}
// Area teleport repositions every living unit inside the same effect area.
const areaTeleport=s=>s?.effect==='dash'&&s.form!=='basic';
const integerTile=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&inside(p);
function teleportUnits(b,u,pos,area){return b.units.filter(alive).map(t=>({id:t.id,name:t.name,team:t.team,pos:t.id===u.id?pos:t.pos})).filter(t=>area.some(p=>eq(p,t.pos)))}
function teleportDestinations(b,u,pos,area,plan={}){
 const affected=teleportUnits(b,u,pos,area),ids=new Set(affected.map(t=>t.id));
 const fixed=b.units.filter(t=>alive(t)&&!ids.has(t.id)).map(t=>t.id===u.id?pos:t.pos);
 return area.filter(p=>!blocked(b,p)&&!fixed.some(v=>eq(v,p))&&!Object.values(plan).some(v=>eq(v,p)));
}
function validateTeleport(b,u,s,pos,aim,plan){
 if(!areaTeleport(s))return plan===undefined;
 if(!plan||typeof plan!=='object'||Array.isArray(plan))return false;
 const area=cells(b,u,s,pos,aim),affected=teleportUnits(b,u,pos,area);
 if(!affected.length||Object.keys(plan).length!==affected.length)return false;
 const used={};
 for(const t of affected){
  if(!Object.prototype.hasOwnProperty.call(plan,t.id))return false;
  const p=plan[t.id];
  if(!integerTile(p)||Object.keys(p).length!==2||!teleportDestinations(b,u,pos,area,used).some(v=>eq(v,p)))return false;
  used[t.id]=p;
 }
 return true;
}
function aims(b,u,s,pos){if(!canCast(u,s))return [];return [...Array(49).keys()].map(xy).filter(a=>{const area=cells(b,u,s,pos,a);return area.length&&(!areaTeleport(s)||teleportUnits(b,u,pos,area).length)})}
function rate(u,k){return u.fx[k]?.rate||0}
function damage(u,t,s){let defense=Math.max(0,t.defense*(1-clamp(rate(t,'break'),0,.5))),base=5.5*Math.sqrt(Math.max(0,s.damage))*100/(100+defense);let resist=s.effect==='pierce'?Math.max(1,s.special.floor||1,t.fx.voidWeak?.rate||1):Math.max(1,t.fx.voidWeak?.rate||1);let boost=1+clamp(rate(u,'boost'),0,.4),weak=1-clamp(rate(u,'weak'),0,.5),guard=1-clamp(rate(t,'guard'),0,.5);return Math.max(1,Math.round(base*boost*weak*guard*resist*(1+rate(t,'resonance'))))}
const healAmount=(u,s)=>Math.max(1,Math.round((s.effect==='cure'?40:30)*u.power/100*s.strength*.3));
function targets(b,u,s,pos,aim){let area=cells(b,u,s,pos,aim),at=t=>t.id===u.id?pos:t.pos;let list=b.units.filter(t=>alive(t)&&area.some(p=>eq(p,at(t))));return {area,enemies:list.filter(t=>t.team!==u.team),allies:list.filter(t=>t.team===u.team&&(s.target!=='self'||t.id===u.id))}}
function add(b,m){b.log.unshift(m);if(b.log.length>100)b.log.length=100}
function mark(b,t,text,tone='hit'){b.last.push({pos:{...t.pos},text,tone,unitId:t.id})}
function hit(b,t,n){n=Math.max(0,Math.round(n));if(t.fx.shield?.amount){let x=Math.min(n,t.fx.shield.amount);t.fx.shield.amount-=x;n-=x;if(!t.fx.shield.amount)delete t.fx.shield;if(x)add(b,t.name+'：障壁で '+x+' 吸収')}n=Math.min(t.health,n);t.health-=n;mark(b,t,'−'+n);if(!alive(t))add(b,t.name+' は戦闘不能！');return n}
function heal(b,t,n){n=Math.min(t.maxHP-t.health,Math.max(0,n));if(n>0){t.health+=n;mark(b,t,'+'+n,'heal');add(b,t.name+' のHPが '+n+' 回復')}}
function state(t,k,s,extra={}){t.fx[k]={n:s.duration||1,rate:s.special?.rate||0,strength:s.strength,...extra}}
function shift(b,t,origin,sign,n){for(let i=0;i<n;i++){let dx=t.pos.x-origin.x,dy=t.pos.y-origin.y;if(!dx&&!dy)break;let p={x:t.pos.x+Math.sign(dx)*sign,y:t.pos.y+Math.sign(dy)*sign};if(blocked(b,p)||occupied(b,p,t.id))break;t.pos=p}}
// Read-only presentation event, made from the actual resolved sparring action.
// It uses the same descriptor shape as the normal Giftale magic renderer.
function magicFeedback(b,u,s,pos,aim,area,before,fields){
 const f={kind:'magic',core:s.core,form:s.form,source:{...pos},aim:{...aim},cells:area.map(v=>({...v})),pathCells:area.map(v=>({...v})),impacts:[],labels:[],audioStatuses:[],results:[],moves:[]};
 if(!s.core.startsWith('@')){f.contactMs=360;if(s.form==='aura')f.auraOrigin={...pos}}
 const at=(t)=>({x:t.pos.x,y:t.pos.y}),label=(t,text,tone='good')=>f.labels.push({...at(t),text,tone});
 for(const h of b.last){
  const t=b.units.find(t=>t.id===h.unitId),point=t&&['blast','magnet'].includes(s.core)?at(t):h.pos;
  if(h.tone==='hit')f.impacts.push({...point,damage:Number(h.text.slice(1))});
  else if(h.text.startsWith('MP+'))f.impacts.push({...point,mana:Number(h.text.slice(3))});
  else if(h.tone==='heal')f.impacts.push({...point,heal:Number(h.text.slice(1))});
  else if(h.text==='MISS')f.labels.push({...point,text:'ミス',tone:'neutral'});
 }
 for(const t of b.units){
  const old=before[t.id];if(old.health<=0)continue;
  const enemy=t.team!==u.team,inside=area.some(v=>eq(v,old.pos)),steps=Math.max(Math.abs(t.pos.x-old.pos.x),Math.abs(t.pos.y-old.pos.y));
  if(steps){f.moves.push({from:old.pos,to:at(t)});label(t,s.effect==='dash'?'転移':s.effect==='pull'?'引き寄せ':'押し出し','neutral');if(s.core.startsWith('@'))f.results.push({...at(t),steps})}
  for(const [k,v] of Object.entries(t.fx))if(old.fx[k]!==v){
   f.audioStatuses.push({key:k,enemy});label(t,(statuses[k]||k)+' '+v.n+'T',enemy?'harm':'good');
   if(s.core.startsWith('@'))f.results.push({...at(t),turns:v.n})
  }
  if(!enemy&&(inside||t===u)&&['clean','life'].includes(s.effect)){
   const cleared=Object.keys(old.fx).filter(k=>!t.fx[k]);if(cleared.length)label(t,'浄化');
   if(s.core.startsWith('@'))f.results.push({...at(t),cleared})
  }
  if(!enemy&&inside&&(s.target!=='self'||t===u)&&['heal','cure','mana','supply'].includes(s.effect)&&s.core.startsWith('@')){
   const heal=Math.max(0,t.health-old.health),mana=f.impacts.filter(h=>eq(h,at(t))).reduce((a,h)=>a+(h.mana||0),0);
   f.results.push({...at(t),heal,mana})
  }
  if(s.effect==='time'&&!enemy&&(b.timeRuleVersion===1?!old.extra&&t.extra:inside&&old.acted&&!t.acted))label(t,'再行動');
 }
 if(s.effect==='wall')for(const w of b.fields.filter(w=>!fields.includes(w))){f.results.push({...xy(w.k),hp:w.hp});f.labels.push({...xy(w.k),text:'壁生成',tone:'good'})}
 return f;
}
function cast(b,id,pos,index,aim,teleportPlan){if(b.result)return false;let u=b.units.find(u=>u.id===id);if(!eligible(b,u)||!moves(b,u).some(p=>eq(p,pos)))return false;let s=u.spells[index];if(!s||!canCast(u,s))return false;let {area,enemies,allies}=targets(b,u,s,pos,aim);if(!area.length||!validateTeleport(b,u,s,pos,aim,teleportPlan))return false;const prior={...u.fx};u.pos={...pos};const before=Object.fromEntries(b.units.map(t=>[t.id,{pos:{...t.pos},health:t.health,fx:{...t.fx},acted:t.acted,extra:!!t.extra}])),fields=[...b.fields];u.mana-=s.mp;if(s.hpCost){let cost=Math.min(s.hpCost,u.maxHP-Math.floor(u.hp*.2));u.maxHP-=cost;u.health=Math.max(1,Math.min(u.health,u.maxHP));add(b,u.name+'：最大HP −'+cost)}u.used[s.id]=(u.used[s.id]||0)+1;u.usedCore[s.core]=(u.usedCore[s.core]||0)+1;b.last=[];b.lastArea=area;b.lastSpell=s.name;add(b,u.name+' の '+s.name+'！');let e=s.effect,r=b.random;
const timeBase=b.timeRuleVersion===1&&e==='time'&&!b.timeSlots?alternatingSlots(b):null;let repeatSelf=false;
if(s.attack){for(let t of enemies){if(r()<clamp(rate(u,'blind'),0,.4)||r()<clamp(rate(t,'evade'),0,.4)){mark(b,t,'MISS','neutral');add(b,t.name+' に届かなかった');continue}let n=damage(u,t,s);let actual=hit(b,t,n);add(b,t.name+' に '+actual+' ダメージ');if(alive(u)&&t.fx.reflect)hit(b,u,Math.round(actual*clamp(rate(t,'reflect'),0,.4)));if(!alive(t))continue;if(['burn','poison'].includes(e))state(t,e,s,{rate:(s.special.rate||0)*.5});if(e==='root')state(t,e,s);if(e==='blind')state(t,e,s,{rate:Math.min(.4,s.special.rate||0)});if(e==='pierce'||e==='erode')state(t,'voidWeak',s,{rate:s.special.floor||1});if(e==='freeze'&&r()<(s.special.chance||0)&&!t.fx.freeze)state(t,e,s);if(e==='resonance')state(t,e,s);if(e==='gravity')hit(b,t,Math.round(t.maxHP*(s.special.rate||0)*.5))}for(const f of b.fields)if(f.hp>0&&area.some(p=>key(p)===f.k))f.hp-=Math.round(5.5*Math.sqrt(s.damage));}
if(e==='push'||e==='pull'){let origin=['blast','magnet','@push','@pull'].includes(s.core)||['aura','emission'].includes(s.form)?pos:aim;for(let t of enemies.filter(alive).sort((a,z)=>(e==='pull'?1:-1)*(dist(a.pos,origin)-dist(z.pos,origin))))shift(b,t,origin,e==='push'?1:-1,s.special.distance||1)}
if(['heal','cure','life'].includes(e)){let receivers=[...allies];if(['light','life'].includes(s.core)&&!receivers.includes(u))receivers.push(u);for(let t of receivers.filter(alive)){heal(b,t,healAmount(u,s));if(e==='life')for(let k of ['burn','poison','freeze','blind','seal','weak','break','root','slow'])delete t.fx[k]}}
if(['mana','supply'].includes(e))for(let t of allies){let gain=Math.min(t.mp-t.mana,Math.round(u.mp*.15*s.strength));t.mana+=gain;mark(b,t,'MP+'+gain,'heal');add(b,t.name+'：MP +'+gain)}
if(['boost','guard','evade','shield','regen','manaregen','reflect','nullify','rangebuff','movebuff'].includes(e))for(let t of allies){let extra={rate:clamp(s.special.rate||0,0,e==='boost'?.4:e==='guard'?.5:.4)};if(e==='shield')extra.amount=Math.round(t.hp*.15*s.strength);if(e==='regen')extra.amount=Math.round(12*u.power/100*s.strength*.3);if(e==='manaregen')extra.amount=Math.round(u.mp*.05*s.strength);if(['rangebuff','movebuff'].includes(e))extra.distance=s.special.distance||1;state(t,e,s,extra)}
if(!s.attack&&['weak','break','root','blind','seal','slow','freeze'].includes(e))for(let t of enemies)state(t,e,s,{rate:clamp(s.special.rate||0,0,e==='blind'?.4:.5),distance:s.special.distance||1});
if(e==='clean')for(let t of allies)for(let k of ['burn','poison','freeze','blind','seal','weak','break','root','slow'])delete t.fx[k];
if(e==='wall')for(let p of area)if(!blocked(b,p)&&!occupied(b,p)&&connected([...b.walls,...b.fields.filter(f=>f.hp>0&&f.n>0).map(f=>f.k),key(p)])){b.fields.push({k:key(p),hp:Math.max(1,Math.round(u.hp*.4*s.strength)),n:s.duration||1})}
if(e==='time'){
 if(b.timeRuleVersion===1){
  // The caster always gets a roll; other allies must already have acted
  // and be inside the area. Each character can regain at most one action.
  for(const t of b.units){
   if(t.team!==u.team||!alive(t)||t.extra||!(t===u||t.acted&&allies.includes(t)))continue;
   if(r()>=(s.special.chance||0))continue;
   if(!b.timeSlots)b.timeSlots=timeBase;
   b.timeSlots.push({team:t.team,extra:true});t.extra=true;
   if(t===u)repeatSelf=true;else t.acted=false;
   add(b,t.name+'：時間加速で再行動可能！');
  }
 }else for(let t of allies)if(t.acted&&!t.extra&&r()<(s.special.chance||0)){t.acted=false;t.extra=true}
}
if(areaTeleport(s)){for(const t of b.units)if(Object.hasOwn(teleportPlan,t.id))t.pos={...teleportPlan[t.id]}}else if(e==='dash'&&!blocked(b,aim)&&!occupied(b,aim,u.id))u.pos={...aim};
b.lastCast=magicFeedback(b,u,s,pos,aim,area,before,fields);const count=b.last.length;finish(b,u,prior,repeatSelf);b.lastCast.ticks=b.last.slice(count);return true}
function pass(b,id,pos){let u=b.units.find(x=>x.id===id);if(b.result||!eligible(b,u)||!moves(b,u).some(p=>eq(p,pos)))return false;b.last=[];b.lastArea=[];b.lastSpell='';u.pos={...pos};add(b,u.name+' は移動／待機');finish(b,u);return true}
function naturalAmount(u,kind){if(u.territory)return 0;if(kind==='rest')return (u.rests||0)<3?Math.max(0,Math.min(u.maxHP-u.health,Math.round(u.maxHP*.1*.3))):0;if(kind==='mana')return (u.generates||0)<3?Math.max(0,Math.min(u.mp-u.mana,Math.round(u.mp*.15))):0;return 0}
function natural(b,id,kind){let u=b.units.find(x=>x.id===id);if(b.result||!eligible(b,u))return false;let n=naturalAmount(u,kind);if(!n)return false;b.last=[];b.lastArea=[];b.lastSpell='';if(kind==='rest'){u.rests=(u.rests||0)+1;heal(b,u,n);add(b,u.name+' は休息した')}else{u.generates=(u.generates||0)+1;u.mana+=n;add(b,u.name+' は魔力を '+n+' 生成した')}finish(b,u);return true}
// If recoil or reflection eliminates both teams during one action, the acting team loses.
function check(b){let a=team(b,0).length,d=team(b,1).length;if(!a||!d){b.result=a?'win':d?'loss':b.turn===0?'loss':'win';return true}return false}
function finish(b,u,prior={...u.fx},repeatSelf=false){
 const slot=b.timeSlots?.shift();
 u.acted=!repeatSelf;b.actions++;b.turnHistory.push({team:u.team,id:u.id,name:u.team?u.name:'自分',extra:slot?!!slot.extra:!!u.extra});
 // JSONB reorders object keys. Status ticks must not depend on the order in
 // which effects were applied or loaded. Resolve damage, then regeneration;
 // expire all existing effects afterward (a final-turn shield still protects).
 if(alive(u)){
  const ticks=['burn','poison','regen','manaregen'];
  const existing=Object.keys(u.fx).filter(k=>prior[k]===u.fx[k]);
  for(const k of ticks){if(!alive(u))break;if(!existing.includes(k))continue;const f=u.fx[k];if(!f)continue;
   if(k==='burn'||k==='poison')hit(b,u,Math.round(u.hp*f.rate));
   if(k==='regen')heal(b,u,f.amount);
   if(k==='manaregen')u.mana=Math.min(u.mp,u.mana+f.amount);
  }
  if(alive(u))for(const k of existing.sort()){const f=u.fx[k];if(f&&--f.n<=0)delete u.fx[k]}
 }
 if(check(b))return;
 const other=1-u.team;
 if(b.timeSlots)pruneTimeSlots(b);
 if(b.timeSlots?.length)b.turn=b.timeSlots[0].team;
 else if(!b.timeSlots&&ready(b,other).length)b.turn=other;
 else if(!b.timeSlots&&ready(b,u.team).length)b.turn=u.team;
 else{
  // Once every surviving character has acted, start the next turn with the
  // opposite side of the last action. With 3 vs 3 this is always the original
  // starting side. It also avoids needless consecutive actions after a KO.
  b.round++;b.first=other;b.turn=other;b.turnHistory=[];delete b.timeSlots;
  for(let t of b.units){t.acted=false;t.extra=false}
  for(let f of b.fields)f.n--;b.fields=b.fields.filter(f=>f.n>0&&f.hp>0);add(b,'TURN '+b.round);
 }
}
function chooseAI(b){let t=b.turn,foes=team(b,1-t),best=null,bestScore=-Infinity;for(let u of (t===1?enemyReady(b).slice(0,1):ready(b,t))){for(let pos of moves(b,u)){let nearest=Math.min(...foes.map(f=>dist(pos,f.pos))),approach=Math.min(...foes.map(f=>dist(u.pos,f.pos)))-nearest,score=approach*1.7-nearest*.2;if(score>bestScore){bestScore=score;best={id:u.id,pos}}for(let [i,s] of u.spells.entries()){if(!canCast(u,s))continue;for(let aim of aims(b,u,s,pos)){let {enemies,allies}=targets(b,u,s,pos,aim),v=score;
if(s.attack){if(!enemies.length)continue;for(let f of enemies){let n=damage(u,f,s);v+=Math.min(f.health,n)+(n>=f.health?65:0);if(['burn','poison','root','blind','pierce'].includes(s.effect))v+=8}}
else if(['heal','cure','life'].includes(s.effect)){v+=allies.reduce((n,f)=>n+Math.min(f.maxHP-f.health,healAmount(u,s))*.7,0)}
else if(['mana','supply'].includes(s.effect)){v+=allies.reduce((n,f)=>n+Math.min(f.mp-f.mana,Math.round(u.mp*.15*s.strength))*.5,0)-Math.min(s.hpCost,u.maxHP-u.hp*.2)*.6;if(u.mana<Math.min(...u.spells.filter(x=>x.attack).map(x=>x.mp)))v+=35}
else if(['guard','boost','regen','shield','manaregen'].includes(s.effect))v+=allies.reduce((n,f)=>n+(f.fx[s.effect]?0:(s.effect==='regen'?Math.min(18,f.maxHP-f.health)*.4:6)),0);
else if(['break','weak','root','seal','blind','push','pull','slow'].includes(s.effect))v+=enemies.filter(f=>!f.fx[s.effect]).length*5;else continue;
v-=s.mp*.035;if(v>bestScore){bestScore=v;best={id:u.id,pos,index:i,aim}}}}}}return best}
function planAI(b){let a=chooseAI(b);if(!a)return null;let u=b.units.find(u=>u.id===a.id);return {...a,kind:a.index!=null?'cast':u.spells.filter(s=>s.attack).every(s=>!canCast(u,s))&&naturalAmount(u,'mana')>0?'mana':'pass'}}
function ai(b){let a=planAI(b);return a? a.kind==='cast'?cast(b,a.id,a.pos,a.index,a.aim):a.kind==='mana'?natural(b,a.id,'mana'):pass(b,a.id,a.pos):false}
function surrender(b){if(!b.result)b.result='surrender'}
function reward(level,other,result,used,unique){if(result==='surrender'||result==='draw')return {xp:0,gp:0};let d=other-level,m=d<=-11?.25:d<=-6?.5:d<=5?1:d<=10?1.25:1.5;let xp=Math.round(Math.min(11000*.15,Math.round(100*1.15**Math.max(0,level-3))*.1)*m);let pairs=d<=-11?[2,0]:d<=-6?[5,0]:d<=5?[10,5]:d<=10?[15,8]:[20,10];return{xp,gp:used<3&&!unique?pairs[result==='win'?0:1]:0}}
function proficiency(n,m){return(1+.5*n/(n+50))*(1+.5*m/(m+50))}
return {start,moves,aims,cells,targets,damage,canCast,cast,pass,natural,naturalAmount,ai,chooseAI,planAI,surrender,reward,proficiency,statuses,key,xy,ready,team,alive,blocked,connected,enemyReady,eligible,turnOrder,areaTeleport,teleportUnits,teleportDestinations,validateTeleport}
});
