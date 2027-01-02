// All authoritative mutations are compare-and-swap of an isolated campaign row.
const protocol=4,actorKey=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),cmdKey=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/i.test(x);
const clone=structuredClone,assert=(v,m='invalid operation')=>{if(!v)throw Error(m)};
export function createLive({W:baseW,NPC,E,P,identity,context,snapshot,roster,read,readWinner,readOutcome,commit,now=()=>Date.now(),random=()=>crypto.getRandomValues(new Uint32Array(1))[0],retryWait=attempt=>new Promise(resolve=>setTimeout(resolve,40+Math.random()*Math.min(450,40*2**attempt)))}){
 const response=(data,status=200)=>({data,status});
 // Serialize expensive writes within each Edge worker instead of restarting
 // many simulations concurrently. CAS remains authoritative across workers.
 let writeQueue=Promise.resolve();
 const writeSerial=fn=>{const job=writeQueue.then(fn,fn);writeQueue=job.catch(()=>{});return job};
 const readRow=async()=>{const row=await read();assert(row&&Number.isSafeInteger(Number(row.revision)));return row};
 function fresh(t,row){const W=row.definition?baseW.withDefinition(row.definition):baseW;return {...W.fresh(729,t),sessions:{},receipts:{},snapshots:{},guardsnap:{},reports:[],blocks:{},commands:{}}}
 function opponent(s,n){const W=baseW.forState?.(s)??baseW;const g=W.front(n);assert(g,'no defender');if(g.npc)return NPC.create({seed:s.seed,fort:n.id,name:n.name+' 守備隊',level:n.npcLevel??W.C.npcLevel,longRange:W.C.npcLongRange??0});assert(s.guardsnap[g.id],'missing deployed snapshot');return s.guardsnap[g.id]}
 function build(s,id,party,timeRuleVersion){const W=baseW.forState?.(s)??baseW;const a=W.attackOf(s,id);if(!a)return;const prev=s.sessions[id],n=W.node(s,a.fort),g=W.front(n),round=a.rounds+(a.phase==='between'?1:0),own=party||prev?.party;assert(own,'missing attacker snapshot');const other=opponent(s,n),seed=random(),b=E.start(own,other,{territory:true,carry:a.carry,random:P.random(seed),timeRuleVersion:timeRuleVersion??prev?.checkpoint?.battle?.timeRuleVersion??0});s.sessions[id]={id:(s.definition?s.campaign+':':'')+a.id+'-'+round,seed,party:own,opponent:other,durability:g.durability,guardId:g.id,carry:a.carry,checkpoint:P.checkpoint(b),started:false,count:0,trace:[]}}
 function settle(s,id,sess,battle,t){const W=baseW.forState?.(s)??baseW;const a=W.attackOf(s,id),fort=a.fort,g=W.front(W.node(s,fort)),carry=battle.units.filter(u=>u.team===0).map(u=>({health:u.health,maxHP:u.maxHP,mana:u.mana})),knocked=battle.units.filter(u=>u.team===1&&u.health<=0).length;W.resolve(s,id,battle.result,knocked,carry,t);const next=W.attackOf(s,id)?.phase==='between';s.receipts[id]={id:sess.id,outcome:battle.result,fort,opponent:g.name,count:sess.count,at:t,captured:W.node(s,fort).owner===s.players[id].side,next,carry};if(next)build(s,id);else delete s.sessions[id]}
 function rosterDue(s,t){return s.definition?.rules?.autoGuard===1&&!s.winner&&(!Number.isFinite(s.rosterAt)||t-s.rosterAt>=300000)}
 function syncReserve(s,t){const W=baseW.forState?.(s)??baseW;const changed=W.syncAuto?.(s,id=>!!s.snapshots[id],t)||false;if(changed)for(const n of s.nodes)for(const g of n.guards)if(g.auto&&!s.guardsnap[g.id])s.guardsnap[g.id]=clone(s.snapshots[g.actor]);return changed}
 function cleanup(s,t){const W=baseW.forState?.(s)??baseW;let changed=W.expire(s,t);for(const id of Object.keys(s.sessions))if(!W.attackOf(s,id)){delete s.sessions[id];changed=true}const ids=new Set(s.nodes.flatMap(n=>n.guards.map(g=>g.id)));for(const id of Object.keys(s.guardsnap))if(!ids.has(id)){delete s.guardsnap[id];changed=true}return (syncReserve(s,t)||changed)}
 function view(s,id,t){const W=baseW.forState?.(s)??baseW;const {sessions,receipts,snapshots,guardsnap,reports,blocks,commands,history,...rest}=s,me=s.players[id];const result=clone(rest);result.battleHistory=clone(history?.[id]||[]);result.publicEvents=s.events.filter(e=>['attack','capture','victory','loss','timeout','retreat'].includes(e.type)).slice(0,12).map(e=>({type:e.type,fort:e.fort,at:e.at,side:s.players[e.actor]?.side,from:e.type==='attack'?e.from:undefined,seq:e.seq}));result.chat=result.chat.filter(m=>m.side===me.side&&!(blocks[id]||[]).includes(m.actor));for(const n of result.nodes){if(n.owner!==me.side){n.firstDurability=W.front(n)?.durability??0;delete n.guards;delete n.npcRemaining;delete n.npcDurability}}for(const p of Object.values(result.players)){if(p.side===me.side)W.regen(p,t);else delete result.players[p.id]}result.events=result.events.filter(e=>s.players[e.actor]?.side===me.side);result.stats=Object.fromEntries(Object.entries(result.stats).filter(([k])=>s.players[k]?.side===me.side));for(const a of Object.values(result.attacks))if(a.actor!==id){delete a.carry;delete a.opponent;if(s.players[a.actor]?.side!==me.side)delete a.actor}
 const allies=Object.fromEntries(Object.entries(snapshots).filter(([k])=>s.players[k]?.side===me.side));for(const n of s.nodes)if(n.owner===me.side)for(const g of n.guards)if(guardsnap[g.id])allies[g.actor]=guardsnap[g.id];
 return {protocol,opened:true,actor:id,state:result,battle:sessions[id]?{...sessions[id],trace:undefined}:null,receipt:receipts[id]??null,friendlyParties:allies}}
 return async function run(req,b){
  assert(b&&typeof b==='object'&&!Array.isArray(b));const who=await identity(req),c=await context(who);
  // Read-only gate check for the entrance screen. Same existing identity
  // and eligibility context as state; never initializes or writes the campaign.
  if(b.op==='campaign-status'){
   if(b.protocol!==protocol)return response({error:'領地戦が更新されました。ページを更新してください。'},409);
   if(!c?.eligible)return response({opened:false,eligible:false,reason:c?.reason||'training'});
   // Only expose the authoritative winning faction; this branch never writes.
   const result=readWinner?await readWinner(c):(await readRow()).state?.winner;
   const winner=['A','B'].includes(result)?result:null;
   if(!winner)return response({opened:!!c.opened,eligible:true,reason:c.opened?'open':'waiting',winner:null,...(c.campaign_id!=null?{opens_at:c.opens_at,campaign_id:c.campaign_id}:{})});
   // Rankings are public to qualified brigades only after the campaign ends.
   // Return just brigade names and merit totals, never actor IDs or private battle data.
   let rankings=null,myHistory;
   if(readOutcome){try{
    const result=await readOutcome(c);
    if(result?.winner===winner){
     if(Array.isArray(result.my_history))myHistory=result.my_history;
     rankings={A:[],B:[]};
     for(const [id,player] of Object.entries(result.players||{})){
      if(!['A','B'].includes(player?.side)||typeof player.name!=='string')continue;
      const merit=result.stats?.[id]?.merit??0;
      if(!Number.isSafeInteger(merit)||merit<0)continue;
      rankings[player.side].push({name:player.name,merit});
     }
     for(const side of ['A','B'])rankings[side].sort((a,b)=>b.merit-a.merit||a.name.localeCompare(b.name,'ja'));
    }
   }catch{ /* Keep the confirmed victor visible if ranking read temporarily fails. */ }}
   return response({opened:false,eligible:true,reason:'finished',winner,rankings,...(myHistory?{myHistory}:{}),...(!c.opened&&c.opens_at&&c.campaign_id!=null?{opens_at:c.opens_at,campaign_id:c.campaign_id,previousCampaign:true}:{})});
  }
  if(!c?.eligible)return response({opened:false,reason:c?.reason||'training'},b.op==='state'?200:403);
  if(!c.opened)return response({opened:false,opens_at:c.opens_at,reason:'waiting'},b.op==='state'?200:403);
  if(b.protocol!==protocol)return response({error:'領地戦が更新されました。ページを更新してください。'},409);
  assert(actorKey(c.actor)&&['A','B'].includes(c.side));const id=c.actor;
  const op=b.op;if(c.campaign_id!=null&&op!=='state'&&Number(b.campaign_id)!==c.campaign_id)return response({error:'開催が切り替わりました。戦況を再取得してください。'},409);const mutating=!['state','start','action'].includes(op);if(mutating&&!cmdKey(b.request_id))return response({error:'invalid request'},400);
  // Ordinary polls do not wait behind writes. Fast-path only after real
  // authorization and after checking time-dependent cleanup.
  if(op==='state'){
   const t=now(),row=await readRow(),s=row.state;
   if(c.campaign_id!=null&&c.campaign_id!==row.id)return response({error:'開催が切り替わりました。'},409);
   if(s.version&&s.players[id]&&!rosterDue(s,t)&&!cleanup(s,t)){
    if(s.players[id].side!==c.side)return response({error:'戦争中の所属変更はできません。'},403);
    if((c.campaign_id==null||b.campaign_id===c.campaign_id)&&b.known_actor===id&&Number.isSafeInteger(b.known_revision)&&b.known_revision===Number(row.revision))
     return response({protocol,opened:true,actor:id,campaign_id:c.campaign_id,revision:Number(row.revision),unchanged:true});
    return response({...view(s,id,t),revision:Number(row.revision)});
   }
  }
  return writeSerial(async()=>{
  let prepared,rosterRows;const currentParty=()=>prepared??=(snapshot(c.payload));
  for(let attempt=0;attempt<20;attempt++){
   const t=now(),row=await readRow();if(c.campaign_id!=null&&c.campaign_id!==row.id)return response({error:'開催が切り替わりました。'},409);let changed=!row.state.version;const s=changed?fresh(t,row):row.state;const W=baseW.forState?.(s)??baseW; // read() returns detached JSON
   changed=cleanup(s,t)||changed;
   if(rosterDue(s,t)){
    assert(roster,'missing auto defense roster');
    rosterRows??=await roster();
    assert(Array.isArray(rosterRows)&&rosterRows.length<=500,'auto defense roster too large');
    for(const r of rosterRows){
     if(!actorKey(r.actor)||!['A','B'].includes(r.side)||s.players[r.actor])continue;
     let party;try{party=snapshot(r.payload)}catch{continue}
     const p=W.assign(s,r.actor,party.guild,t,1);p.side=r.side;s.snapshots[r.actor]=party;changed=true;
    }
    s.rosterAt=t;changed=true;
   }
   if(!s.players[id]){
    if(s.winner)return response({opened:false,reason:'finished'},200);
    const p=currentParty();W.assign(s,id,p.guild,t,1);s.players[id].side=c.side;s.snapshots[id]=p;changed=true;
   }
   if(s.players[id].side!==c.side)return response({error:'戦争中の所属変更はできません。'},403);
   changed=syncReserve(s,t)||changed;
   const full=()=>response({...view(s,id,t),revision:changed?null:Number(row.revision)});
   if(mutating&&s.commands[id]?.includes(b.request_id))return full();
   const a=()=>W.attackOf(s,id);
   if(s.winner&&op!=='state')return response({error:'戦争は終了しました'},409);
   if(op==='attack'){const p=currentParty();W.begin(s,id,String(b.fort),t);s.snapshots[id]=p;if(a())build(s,id,p,b.timeRuleVersion===1?1:0);changed=true}
   else if(op==='chain'){W.chain(s,id,t);if(s.sessions[id]?.id!==(s.definition?s.campaign+':':'')+a().id+'-'+a().rounds||s.sessions[id]?.guardId!==a().opponent)build(s,id);changed=true}
   else if(op==='deploy'){const p=currentParty();W.deploy(s,id,String(b.fort),t,id);const g=W.node(s,b.fort).guards.find(g=>g.actor===id);assert(g);s.snapshots[id]=p;s.guardsnap[g.id]=p;changed=true}
   else if(op==='withdraw'){W.withdraw(s,id,t);changed=true}
   else if(op==='retreat'){W.retreat(s,id,t);delete s.sessions[id];changed=true}
   else if(op==='abandon'){assert(s.sessions[id]?.started,'start first');W.resolve(s,id,'surrender',0,null,t);delete s.sessions[id];changed=true}
   else if(op==='start'){
    const sess=s.sessions[id];if(s.receipts[id]?.id===b.id)return full();
    assert(a()?.phase==='battle'&&sess?.id===b.id,'battle expired');if(sess.started)return full();
    sess.started=true;const battle=P.restore(sess.checkpoint);P.auto(battle);sess.checkpoint=P.checkpoint(battle);if(battle.result)settle(s,id,sess,battle,t);changed=true;
   }else if(op==='action'){
    const sess=s.sessions[id];if(s.receipts[id]?.id===b.id)return full();
    assert(a()?.phase==='battle'&&sess?.started&&sess.id===b.id,'battle expired');
    assert(Number.isInteger(b.offset)&&b.offset>=0&&b.offset<=sess.count&&Array.isArray(b.actions)&&b.actions.length>0&&b.actions.length<=6,'invalid action batch');
    const old=sess.trace.slice(b.offset,Math.min(sess.count,b.offset+b.actions.length));assert(old.every((x,i)=>P.sameAction(x,b.actions[i])),'replay mismatch');const remain=b.actions.slice(old.length);if(!remain.length)return full();assert(sess.count+remain.length<=1500,'battle limit');
    const battle=P.restore(sess.checkpoint);for(const x of remain){P.apply(battle,x);sess.trace.push(x);sess.count++}sess.checkpoint=P.checkpoint(battle);if(battle.result)settle(s,id,sess,battle,t);changed=true;
   }else if(op==='chat'){assert(typeof b.text==='string');W.post(s,id,b.text,t);s.chat=['A','B'].flatMap(k=>s.chat.filter(m=>m.side===k).slice(-500)).sort((a,b)=>a.id-b.id);changed=true}
   else if(op==='report'){const m=s.chat.find(x=>x.id===Number(b.message)&&x.side===c.side);assert(m,'unknown message');if(!s.reports.some(r=>r.id===m.id&&r.actor===id))s.reports.push({id:m.id,actor:id,at:t});s.reports=s.reports.slice(-300);changed=true}
   else if(op==='block'){assert(actorKey(b.target)&&b.target!==id&&s.players[b.target]?.side===c.side);s.blocks[id]=[...new Set([...(s.blocks[id]||[]),b.target])];changed=true}
   else if(op!=='state')return response({error:'operation'},400);
   // Only suppress the payload after authorization, membership/gate checks and
   // time-based expiration. Old clients without a known revision get a full view.
   if(!changed){
    if(op==='state'&&(c.campaign_id==null||b.campaign_id===c.campaign_id)&&b.known_actor===id&&Number.isSafeInteger(b.known_revision)&&b.known_revision===Number(row.revision))
     return response({protocol,opened:true,actor:id,campaign_id:c.campaign_id,revision:Number(row.revision),unchanged:true});
    return full();
   }
   cleanup(s,t);if(mutating)s.commands[id]=[...(s.commands[id]||[]),b.request_id].slice(-100);
   if(await commit(who,c,Number(row.revision),s))return response({...view(s,id,t),revision:Number(row.revision)+1});
   // Jitter failed CAS attempts so simultaneous attackers do not continually
   // collide on the same row; bounded retries preserve explicit conflict handling.
   if(attempt<19)await retryWait(attempt);
  }
  return response({error:'競合しました。再読み込みしてください。'},409)
  });
 };
}
