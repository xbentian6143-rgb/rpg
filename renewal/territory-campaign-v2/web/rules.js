/* Giftale territory rules; isolated from adventure saves and billing. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.GiftaleTerritoryRules=api})(globalThis,function factory(definition){
'use strict';
const defaults={capacity:100,regenMs:360000,attack:20,chain:10,deploy:20,lockMs:600000,occupationMs:7200000,protectionMs:300000,npcLevel:45,durability:100};
const C=Object.freeze({...defaults,...(definition?.rules||{})});
const copy=x=>JSON.parse(JSON.stringify(x)), fail=s=>{throw Error(s)};
// Campaign definitions are trusted only after exhaustive validation; no executable
// data or arbitrary CSS/HTML is accepted. One immutable definition per campaign.
function validate(d){
 if(!d||typeof d!=='object'||!Number.isSafeInteger(d.id)||d.id<1||typeof d.name!=='string'||!d.name.trim()||d.name.length>60||/[<>&"']/u.test(d.name))fail('invalid campaign identity');
 if(!d.rules||typeof d.rules!=='object'||Array.isArray(d.rules))fail('invalid rules');
 const limits={capacity:[1,1000],regenMs:[1000,86400000],attack:[0,1000],chain:[0,1000],deploy:[0,1000],lockMs:[10000,86400000],occupationMs:[0,604800000],protectionMs:[0,604800000],npcLevel:[1,99],durability:[1,1000],autoGuard:[0,1],playerMeritMultiplier:[1,5],npcLongRange:[0,1]};
 for(const [k,v] of Object.entries(d.rules)){const r=limits[k];if(!r||!Number.isSafeInteger(v)||v<r[0]||v>r[1])fail('invalid campaign rule '+k)}
 const merged={...defaults,...d.rules};if(['attack','chain','deploy'].some(k=>merged[k]>merged.capacity))fail('cost above capacity');
 if(!Array.isArray(d.nodes)||d.nodes.length<2||d.nodes.length>60||!Array.isArray(d.edges)||d.edges.length>240)fail('invalid campaign map');
 const ids=new Set(),positions=new Set(),bases={A:0,B:0};
 for(const n of d.nodes){
  if(!n||typeof n.id!=='string'||!/^[a-zA-Z0-9_-]{1,40}$/.test(n.id)||ids.has(n.id)||['__proto__','constructor','prototype'].includes(n.id)||!['A','B'].includes(n.owner)||typeof n.name!=='string'||!n.name.trim()||n.name.length>40||/[<>&"']/u.test(n.name)||!Number.isFinite(n.x)||n.x<.05||n.x>.95||!Number.isInteger(n.row)||n.row<0||n.row>19||!Number.isInteger(n.col)||n.col<0||n.col>19||typeof n.base!=='boolean'||!Number.isInteger(n.npcCount)||n.npcCount<0||n.npcCount>20||!Number.isInteger(n.npcLevel)||n.npcLevel<1||n.npcLevel>99)fail('invalid fort');
  const pos=n.row+':'+n.x;if(positions.has(pos))fail('duplicate coordinate');positions.add(pos);ids.add(n.id);if(n.base)bases[n.owner]++;
 }
 if(bases.A!==1||bases.B!==1)fail('one base per faction required');
 const pairs=new Set(),connected=new Map([...ids].map(k=>[k,[]]));
 for(const e of d.edges){if(!Array.isArray(e)||e.length!==2||e[0]===e[1]||!e.every(x=>ids.has(x)))fail('invalid edge');const key=[...e].sort().join(':');if(pairs.has(key))fail('duplicate edge');pairs.add(key);connected.get(e[0]).push(e[1]);connected.get(e[1]).push(e[0])}
 const seen=new Set(),pending=[d.nodes[0].id];while(pending.length){const k=pending.pop();if(seen.has(k))continue;seen.add(k);pending.push(...connected.get(k))}
 if(seen.size!==ids.size)fail('disconnected map');
 return {id:d.id,name:d.name,rules:merged,nodes:d.nodes.map(n=>({id:n.id,name:n.name,row:n.row,col:n.col,x:n.x,owner:n.owner,base:n.base,important:!!n.important,npcCount:n.npcCount,npcLevel:n.npcLevel})),edges:copy(d.edges)};
}
function withDefinition(d){return factory(validate(d))}
function forState(s){return s?.definition?withDefinition(s.definition):factory()}
const seedRandom=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
// Stable geographical names by original map coordinate, independent of occupation.
const fortNames=Object.freeze([
 Object.freeze(['セレディア本陣']),
 Object.freeze(['アルナ','ベルカ','ミレト']),
 Object.freeze(['ルミナ','セトラ','エルム','ノアス','リベル']),
 Object.freeze(['カナン','フィル','オルネ','ラウド','メルダ']),
 Object.freeze(['クロム','ダガン','ボルド','レグス','タルガ']),
 Object.freeze(['ドルガ','グラン','ザイル','ヴォル','マグナ']),
 Object.freeze(['ガルド','バルク','ゼノス']),
 Object.freeze(['ヴァルグレア本陣'])
]);
function fortName(n){const row=n?.row,col=n?.col,label=fortNames[row]?.[col];return label&&(n.id===row+'-'+col)?((row===0||row===7)?label:label+'の砦'):n?.name}
function normalizeFortNames(s){if(!s||s.tutorial||s.definition)return false;let changed=false;for(const n of s.nodes||[]){const name=fortName(n);if(name&&name!==n.name){n.name=name;changed=true}}return changed}
function map(seed=42){
 if(definition)return {nodes:definition.nodes.map(n=>({...n,occupiedUntil:0,protectedUntil:0,guards:[],npcRemaining:n.npcCount,npcDurability:C.durability,npcPolicy:2})),edges:copy(definition.edges)};
 const random=seedRandom(seed),widths=[1,3,5,5,5,5,3,1],nodes=[],edges=[];
 widths.forEach((w,row)=>{for(let col=0;col<w;col++){
  const side=row<4?'A':'B';
  nodes.push({id:row+'-'+col,row,col,x:(col+1)/(w+1),owner:side,name:fortName({id:row+'-'+col,row,col}),base:row===0||row===7,important:row===1||row===6,occupiedUntil:0,protectedUntil:0,guards:[],npcRemaining:row===0||row===7?3:1,npcDurability:100,npcPolicy:2});
 }});
 const link=(a,b)=>{if(!edges.some(e=>e[0]===a.id&&e[1]===b.id))edges.push([a.id,b.id])};
 for(let row=0;row<7;row++){let a=nodes.filter(n=>n.row===row),b=nodes.filter(n=>n.row===row+1);for(let p of a)link(p,b.slice().sort((x,y)=>Math.abs(x.x-p.x)-Math.abs(y.x-p.x))[0]);for(let p of b)link(a.slice().sort((x,y)=>Math.abs(x.x-p.x)-Math.abs(y.x-p.x))[0],p);for(let p of a)for(let q of b)if(Math.abs(p.x-q.x)<.22&&random()<.34)link(p,q)}
 return {nodes,edges};
}
function fresh(seed=42,now=Date.now()){
 const m=map(seed);return {version:1,seed,...m,players:{},attacks:{},winner:null,events:[],chat:[],stats:{},history:{},campaign:definition?.id??1,...(definition?{definition:copy(definition)}:{}),seq:0,createdAt:now};
}
function node(s,id){return s.nodes.find(n=>n.id===id)||fail('砦がありません')}
function player(s,id){return s.players[id]||fail('陣営に所属してください')}
function event(s,type,actor,fort,now,details={}){const e={seq:++s.seq,type,actor,fort,at:now,...details};s.events.unshift(e);s.events=s.events.slice(0,300);return e}
// Beta: only record merit; no milestone rewards. Retain legacy state without granting or deleting items.
const milestones=Object.freeze([]);
function stats(s,id){const x=s.stats[id]??={attacks:0,wins:0,damage:0,captures:0,deployments:0,defenses:0,withdrawals:0,losses:0};x.merit??=0;x.meritBalance??=x.merit;return x}
function earn(s,id,amount){if(!id||amount<=0||s.tutorial)return;const x=stats(s,id);x.merit+=amount;x.meritBalance+=amount;}
function pvpMultiplier(g){return g.npc?1:(definition?(C.playerMeritMultiplier??2):1)}
// Only actual battle settlements create records. Names and durability are
// captured before the guard is removed or the next NPC appears.
function settledBattle(s,a,n,g,outcome,amount,now,reason){
 const before=g.durability,dealt=Math.min(before,amount),mult=pvpMultiplier(g),attackMerit=Math.floor(dealt/5)*mult;
 const defenseMerit=g.actor?(outcome==='win'?3:15)*mult:0;
 const damage=damageGuard(s,a,n,g,amount,now);
 if(g.actor){earn(s,g.actor,defenseMerit);if(outcome!=='win')stats(s,g.actor).defenses++}
 if(!s.tutorial){
  s.history??={};
  const common={at:now,fort:n.name,damage,before,after:before-damage,reason,round:a.rounds};
  const add=(id,entry)=>{const list=s.history[id]??=[];list.unshift({...common,...entry});if(list.length>100)list.length=100};
  add(a.actor,{role:'attack',opponent:g.name,npc:!!g.npc,win:outcome==='win',merit:attackMerit});
  if(g.actor)add(g.actor,{role:'defense',opponent:player(s,a.actor).name,npc:false,win:outcome!=='win',merit:defenseMerit});
 }
 return dealt;
}
function participate(s,id){player(s,id).participated=s.campaign??1}
function nextCampaign(s,seed,now=Date.now()){if(definition)fail('use a separate campaign row');if(!s.winner)fail('戦争が続いています');Object.assign(s,map(seed),{seed,winner:null,attacks:{},events:[],chat:[],createdAt:now,campaign:(s.campaign??1)+1});delete s.finishedAt;for(const p of Object.values(s.players)){p.deployed=null;p.energy=C.capacity;p.energyAt=now;p.participated=0}return s}
function assign(s,id,name,now=Date.now(),weight=1){
 if(s.players[id])return s.players[id];if(s.winner)fail('戦争は終了しました');
 const balance=side=>s.nodes.filter(x=>x.owner===side).length/Math.max(1,s.nodes.length/2)+Object.values(s.players).filter(p=>p.side===side).reduce((a,p)=>a+p.weight,0);
 const side=balance('A')<=balance('B')?'A':'B';
 const p={id,name,side,weight,energy:C.capacity,energyAt:now,deployed:null,lastChat:0};s.players[id]=p;stats(s,id);return p;
}
function regen(p,now){if(p.energy>C.capacity){p.energy=C.capacity;p.energyAt=now}if(now<=p.energyAt)return p.energy;const steps=Math.floor((now-p.energyAt)/C.regenMs);p.energy=Math.min(C.capacity,p.energy+steps);p.energyAt=p.energy===C.capacity?now:p.energyAt+steps*C.regenMs;return p.energy}
function spend(p,amount,now){regen(p,now);if(p.energy<amount)fail('スタミナが不足しています');if(p.energy===C.capacity)p.energyAt=now;p.energy-=amount}
function attackOf(s,id){return Object.values(s.attacks).find(a=>a.actor===id)||null}
function adjacent(s,a,b){return s.edges.some(e=>e.includes(a)&&e.includes(b))}
// Automatic defense is a separate reserve slot, not a manual deployment.
function autoBase(s,p){return p.autoGuard?s.nodes.find(n=>n.id===p.autoGuard):null}
function autoLocked(s,p){const n=autoBase(s,p);return !!(n&&s.attacks[n.id])}
function detachAuto(s,p){const n=autoBase(s,p);if(!n)return;if(s.attacks[n.id])fail('本陣が交戦中のため移動できません');const g=n.guards.find(g=>g.auto&&g.actor===p.id);if(g){p.autoDurability=g.durability;n.guards=n.guards.filter(x=>x.id!==g.id)}p.autoGuard=null;}
function syncAuto(s,available,now=Date.now()){
 if(C.autoGuard!==1||s.winner)return false;
 let changed=false;
 for(const p of Object.values(s.players)){
  if(p.deployed||attackOf(s,p.id)||p.autoExhausted||p.autoGuard||!available(p.id))continue;
  const original=definition?.nodes.find(n=>n.base&&n.owner===p.side);
  const n=original&&s.nodes.find(n=>n.id===original.id&&n.owner===p.side);
  if(!n||s.attacks[n.id])continue;
  const durability=p.autoDurability??C.durability;
  if(durability<=0){p.autoExhausted=true;changed=true;continue}
  if(n.guards.some(g=>g.actor===p.id))continue;
  const id='auto:'+p.id+':'+(++s.seq);
  n.guards.push({id,actor:p.id,name:p.name,durability,auto:true,at:now});p.autoGuard=n.id;changed=true;
 }
 return changed;
}
function approach(s,p,n,now){return s.nodes.filter(x=>x.owner===p.side&&x.occupiedUntil<=now&&adjacent(s,x.id,n.id)).sort((a,b)=>Math.abs(a.x-n.x)-Math.abs(b.x-n.x)||a.id.localeCompare(b.id))[0]}
function permitted(s,id,fort,now){let p=player(s,id),n=node(s,fort);return !s.winner&&!s.attacks[fort]&&!attackOf(s,id)&&!p.deployed&&!autoLocked(s,p)&&n.owner!==p.side&&(n.protectedUntil??0)<=now&&!!approach(s,p,n,now)}
// Migrate idle legacy forts once. Never resurrect a defeated NPC in a new-policy fort.
function normalizeNPC(s){let changed=false;for(const n of s.nodes){if(s.attacks[n.id])continue;if(n.npcPolicy!==2){n.npcRemaining=n.npcRemaining>0||n.guards.length?1:0;n.npcPolicy=2;n.protectedUntil??=0;changed=true}if(n.npcRemaining>0&&n.npcDurability==null){n.npcDurability=C.durability;changed=true}}for(const id of Object.keys(s.players)){if(s.stats[id]?.merit==null){stats(s,id);changed=true}}return changed}
function front(n){return n.npcRemaining>0?{id:'npc:'+n.id+':'+n.npcRemaining,actor:null,name:n.name+' 守備隊',durability:n.npcDurability??C.durability,npc:true,index:n.npcRemaining}:n.guards?.[0]??null}
function deploy(s,id,fort,now=Date.now(),profile=0){
 expire(s,now);let p=player(s,id),n=node(s,fort);if(s.winner||n.owner!==p.side||attackOf(s,id)||p.deployed||autoLocked(s,p)||p.autoGuard===fort)fail('この砦には派遣できません');
 spend(p,C.deploy,now);detachAuto(s,p);participate(s,id);
 n.guards.push({id:'guard:'+id+':'+(++s.seq),actor:id,name:p.name,durability:C.durability,profile,at:now});p.deployed=fort;stats(s,id).deployments++;event(s,'deploy',id,fort,now);return s;
}
function withdraw(s,id,now=Date.now()){
 expire(s,now);let p=player(s,id);if(!p.deployed||s.attacks[p.deployed])fail('現在は撤退できません');let n=node(s,p.deployed);n.guards=n.guards.filter(g=>g.actor!==id);p.deployed=null;stats(s,id).withdrawals++;
 event(s,'withdraw',id,n.id,now);return s;
}
function begin(s,id,fort,now=Date.now()){
 expire(s,now);if(!permitted(s,id,fort,now))fail('現在は進軍できません');let p=player(s,id),n=node(s,fort);spend(p,C.attack,now);detachAuto(s,p);participate(s,id);stats(s,id).attacks++;
 s.attacks[fort]={id:'attack:'+ ++s.seq,actor:id,fort,from:approach(s,p,n,now)?.id,started:now,deadline:now+C.lockMs,phase:'battle',rounds:1,carry:null,opponent:front(n)?.id||null};event(s,'attack',id,fort,now,{from:s.attacks[fort].from});
 if(!front(n))capture(s,s.attacks[fort],now);return s;
}
function capture(s,a,now){
 let n=node(s,a.fort),p=player(s,a.actor);n.owner=p.side;n.occupiedUntil=now+C.occupationMs;n.protectedUntil=now+C.protectionMs;n.npcPolicy=2;n.npcRemaining=n.npcCount??(n.base?3:1);n.npcDurability=C.durability;stats(s,a.actor).captures++;earn(s,a.actor,5);event(s,'capture',a.actor,n.id,now,{side:p.side});delete s.attacks[a.fort];
 if(n.base){s.winner=p.side;s.finishedAt=now;s.attacks={};for(const q of Object.values(s.players))if(q.side===p.side&&q.participated===(s.campaign??1))earn(s,q.id,100);event(s,'victory',p.id,n.id,now,{side:p.side})}
}
function lossDamage(k){return k>=2?40:k===1?20:10}
function damageGuard(s,a,n,g,amount,now){
 const dealt=Math.min(g.durability,amount);stats(s,a.actor).damage+=dealt;earn(s,a.actor,Math.floor(dealt/5)*pvpMultiplier(g));
 if(g.npc){n.npcDurability=g.durability-dealt;if(n.npcDurability<=0){n.npcRemaining--;n.npcDurability=C.durability}}
 else {g.durability-=dealt;const p=player(s,g.actor);if(g.auto)p.autoDurability=g.durability;if(g.durability<=0){n.guards.shift();if(g.auto)p.autoGuard=null;else p.deployed=null;if(C.autoGuard===1)p.autoExhausted=true}}
 return dealt;
}
function resolve(s,id,outcome,knocked,carry,now=Date.now()){
 const a=attackOf(s,id);if(!a||a.actor!==id||a.phase!=='battle')fail('戦闘は終了しています');if(now>=a.deadline){expire(s,now);return s}
 const n=node(s,a.fort),g=front(n);if(!g||g.id!==a.opponent)fail('守備隊が変更されました');
 if(outcome==='win'){
  settledBattle(s,a,n,g,'win',g.durability,now,'battle');stats(s,id).wins++;event(s,'defeated',id,n.id,now,{opponent:g.name});
  if(!front(n)){capture(s,a,now);return s}
  a.phase='between';a.carry=copy(carry);a.opponent=front(n).id;
 }else{
  const d=settledBattle(s,a,n,g,'loss',lossDamage(outcome==='loss'?knocked:0),now,outcome==='loss'?'battle':'surrender');stats(s,id).losses++;event(s,'loss',id,n.id,now,{damage:d,reason:outcome});
  if(!front(n))capture(s,a,now);else delete s.attacks[a.fort];
 }
 return s;
}
function chain(s,id,now=Date.now()){
 expire(s,now);const a=attackOf(s,id);if(!a||a.actor!==id||a.phase!=='between')fail('連戦できません');spend(player(s,id),C.chain,now);a.phase='battle';a.rounds++;return s;
}
function retreat(s,id,now=Date.now()){
 expire(s,now);const a=attackOf(s,id);if(!a||a.actor!==id||a.phase!=='between')fail('撤退できません');event(s,'retreat',id,a.fort,now);delete s.attacks[a.fort];return s;
}
function expire(s,now=Date.now()){
 let changed=false;for(const a of Object.values(s.attacks)){
  if(s.winner)break;
  if(now<a.deadline)continue;changed=true;
  if(a.phase==='battle'){const n=node(s,a.fort),g=front(n);if(g){const d=settledBattle(s,a,n,g,'loss',10,a.deadline,'timeout');stats(s,a.actor).losses++;event(s,'timeout',a.actor,n.id,now,{damage:d});if(!front(n)){capture(s,a,now);continue}}}
  else event(s,'retreat',a.actor,a.fort,now,{reason:'timeout'});
  delete s.attacks[a.fort];
 }
 return changed;
}
function post(s,id,text,now=Date.now()){
 const p=player(s,id),body=String(text||'').trim();if(!body||Array.from(body).length>200)fail('200文字以内で入力してください');if(now-p.lastChat<5000)fail('5秒経ってから投稿してください');
 if(/[<>]|https?:\/\/|[\w.-]+@[\w.-]+\.[A-Za-z]{2,}/i.test(body))fail('URL・連絡先・タグは投稿できません');p.lastChat=now;
 s.chat=s.chat.filter(m=>m.at>=now-30*86400000);s.chat.push({id:++s.seq,actor:id,side:p.side,name:p.name,text:body,at:now});return s;
}
return {C,validate,withDefinition,forState,map,fresh,copy,assign,node,player,regen,spend,adjacent,attackOf,permitted,autoLocked,syncAuto,normalizeNPC,fortName,normalizeFortNames,front,deploy,withdraw,begin,resolve,chain,retreat,expire,lossDamage,post,milestones,nextCampaign};
});
