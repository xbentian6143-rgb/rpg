// Only the party editor and an active battle hold level-adjusted guests.
// Save the draft by identity, never the list of online candidates.
function coopStage(id){
 const e=endgameStage(id);
 return !!e?.coop&&!e.retired;
}
function coopHeroRequired(id){return coopStage(id)}
function coopKey(o){return o.uid||'npc:'+o.npc}
function coopRemote(o){return o.kind==='friend'||o.kind==='visitor'}
function coopPartyValid(d){
 if(!d||d.loading||!coopStage(d.id)||!chapterAvailable(d.id))return false;
 const list=d.selected.map(i=>d.options[i]);
 return list.length>=freePartyMin(d.id)&&list.length<=chapterSize(d.id)
  &&list.every(o=>o&&!o.disabled&&o.character?.learningDeck?.length)
  &&new Set(list.map(coopKey)).size===list.length
  &&list.some(o=>o.kind==='hero'||(!coopHeroRequired(d.id)&&o.kind==='story'))
  &&list.filter(o=>o.uid).length<=2;
}
function coopMembersValid(id,members,run,legacyResume=false){
 const stage=endgameStage(id),retired=legacyResume&&stage?.retired;
 if(!(retired||coopStage(id))||!Array.isArray(members)||!(retired||chapterAvailable(id)))return false;
 // v62 allowed 2-member tower/raid parties and a companion as leader after the finale.
 const min=legacyResume&&!retired?2:freePartyMin(id);
 const heroRequired=legacyResume?retired||!partyManagementUnlocked():true;
 const guests=members.filter(m=>m.friendUid);
 const identities=members.map(m=>m.friendUid||(m.character===p?p:m.companion));
 return members.length>=min&&members.length<=chapterSize(id)
  &&new Set(identities).size===members.length&&guests.length<=2
  &&members.some(m=>!m.friendUid&&(m.character===p||!heroRequired))
  &&members.every(m=>m.deck?.length&&(m.friendUid?
   m.character!==p&&m.character?.friendGuest&&['guild','visitor','friend'].includes(m.coopKind)
   &&(m.coopKind!=='guild'||coopGuild.some(n=>m.friendUid==='guild:'+n.id&&n.id===m.character.guildId)):
   !m.character?.friendGuest&&(m.character===p||roster().includes(m.companion))))
  &&!!run===guests.some(m=>m.coopKind!=='guild');
}
function coopDraft(){
 return screen==='friendParty'&&friendParty?.coop&&!friendParty.busy?friendParty:null;
}
function coopDraw(top=true){
 render();
 if(top)document.getElementById('app').scrollTop=0;
}
function coopGuildOption(n){
 const character=coopGuildBuild(n.id,p.level);
 return {kind:'guild',uid:'guild:'+n.id,character,name:n.name,appearance:character.appearance,specialty:n.specialty};
}
function coopOpen(id,previous=null,savedGuild=[]){
 if(friendBusy||!coopStage(id)||!chapterAvailable(id)||renewalWorkshopRequired(p)||screen==='battle'&&b&&!b.done)return;
 const own=[{kind:'hero',npc:-1,name:giftalePlayerName(p.avatarName),appearance:playerAvatar(),character:p},
  ...roster().map((c,i)=>({kind:'story',npc:i,name:c.name,appearance:c.appearance,character:companionBuild(c.seed,p.level)}))];
 for(const o of own)if(!o.character.learningDeck.length)o.disabled='魔法が装備されていません';
 const seen=p.guideSeen??={};
 const guild=Array.isArray(savedGuild)?[...new Set(savedGuild)].map(id=>coopGuild.find(n=>n.id===id)).filter(Boolean).slice(0,4):[];
 guild.push(...coopGuildDraw(4-guild.length,guild.map(n=>n.id),Math.random,!seen.coopDetail));
 const restore=Array.isArray(previous)?[...new Set(previous)].slice(0,3):null;
 const initial=restore?['npc:-1',...restore.filter(key=>key!=='npc:-1')].slice(0,chapterSize(id)):own.filter(o=>!o.disabled).slice(0,chapterSize(id)).map(coopKey);
 const d=friendParty={coop:true,id,options:own.slice(),selected:[],detail:null,guide:seen.coopIntro?'':'intro',busy:false,loading:coopOnline.enabled(),guild: guild.map(n=>n.id)};
 function fill(rows){
  const unique=new Map();
  for(const o of rows)if(o?.uid&&coopRemote(o)&&(!unique.has(o.uid)||o.kind==='friend'))unique.set(o.uid,o);
  const all=[...unique.values()],visitors=all.filter(o=>o.kind==='visitor'&&!o.disabled).slice(0,4);
  const fixed=guild.filter(n=>initial.includes('guild:'+n.id));
  visitors.splice(4-fixed.length);
  const rest=guild.filter(n=>!fixed.includes(n));
  d.options=[...own,...visitors,...[...fixed,...rest].slice(0,4-visitors.length).map(coopGuildOption),...all.filter(o=>o.kind==='friend')];
  d.selected=initial.map(key=>d.options.findIndex(o=>coopKey(o)===key&&!o.disabled)).filter(i=>i>=0);
  if(restore&&d.selected.length!==restore.length)d.notice='参加できなくなった冒険者がいます。空いた枠を選び直してください。';
  d.loading=false;delete d.resumeSelection;
 }
 screen='friendParty';
 if(!d.loading){fill([]);coopDraw();return}
 d.resumeSelection=initial;d.selected=own.map((o,i)=>i).filter(i=>initial.includes(coopKey(own[i])));
 coopDraw();
 let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),8000)});
 Promise.race([coopOnline.list(id),timeout]).catch(()=>{
  d.notice='冒険者の通信に失敗しました。ギルド冒険者と一緒に挑戦できます。';return [];
 }).then(rows=>{
  if(friendParty!==d||screen!=='friendParty')return;
  fill(rows);coopDraw(false);
 }).finally(()=>clearTimeout(timer));
}
function coopIntroDone(){
 const d=coopDraft();if(!d)return;
 p.guideSeen.coopIntro=true;d.guide='';save();coopDraw();
}
function coopDetail(i){
 const d=coopDraft(),o=d?.options[i];
 if(!o?.character||d.loading)return;
 d.scroll=document.getElementById('app').scrollTop;
 d.detail=i;d.guide='';
 if(o.uid&&!p.guideSeen.coopDetail){
  d.guide='details';p.guideSeen.coopDetail=true;save();
 }
 coopDraw();
}
function coopDetailClose(){
 const d=coopDraft();if(!d)return;
 d.detail=null;d.guide='';coopDraw();document.getElementById('app').scrollTop=d.scroll||0;
}
function coopToggle(i){
 const d=coopDraft(),o=d?.options[i];
 if(!o||d.loading||o.kind==='hero'&&coopHeroRequired(d.id))return;
 if(d.selected.includes(i))d.selected=d.selected.filter(j=>j!==i);
 else{
  if(o.disabled||d.selected.length>=chapterSize(d.id))return;
  if(o.uid&&d.detail!==i)return coopDetail(i);
  d.selected.push(i);
 }
 d.detail=null;d.guide='';d.notice='';coopDraw();
}
function coopLeave(){
 if(!coopDraft())return;
 friendParty=null;go('dungeon');
}
async function coopPartyStart(){
 const d=coopDraft();if(!d||d.loading||!coopPartyValid(d))return;
 const team=d.selected.map(i=>d.options[i]),visitors=team.filter(coopRemote);
 d.busy=true;d.notice='';
 let run=null;
 try{
  if(visitors.length){
   coopDraw();
   const result=await coopOnline.borrow(d.id,visitors);
   if(screen!=='friendParty'||d!==friendParty)return;
   run=result.run;
   for(const o of visitors){
    const fresh=result.guests.find(x=>x.uid===o.uid);
    if(!fresh?.character||fresh.disabled)throw Object.assign(Error('unavailable'),{expiredUid:o.uid});
    Object.assign(o,fresh);
   }
  }
  const members=team.map((o,i)=>{
   const m=partyMember(o.character,o.name,i+2);
   if(o.uid)return {...m,friendUid:o.uid,coopKind:o.kind,coopBond:o.bondKey,coopPending:o.pending,companion:{name:o.name,appearance:o.appearance,friendGuest:true}};
   if(o.kind==='story')m.companion=roster()[o.npc];
   return m;
  });
  if(!coopMembersValid(d.id,members,run))throw Error('team');
  startBattleWithParty(d.id,members,run,true);
  if(screen==='battle'){friendParty=null;return}
  d.notice='編成を確認してください。';
 }catch(e){
  if(d!==friendParty||screen!=='friendParty')throw e;
  if(e.expiredUid){
   const i=d.options.findIndex(o=>o.uid===e.expiredUid);
   if(i>=0){d.options[i].disabled='貸出終了';d.selected=d.selected.filter(j=>j!==i)}
   d.notice='貸出が終了しました。ほかの冒険者を選んでください。';
  }else d.notice='出発できませんでした。通信と編成を確認し、もう一度お試しください。';
 }finally{d.busy=false}
 coopDraw();
}
function coopTurnGuide(){
 if(screen!=='battle'||!b||b.done||b.busy||giftaleFlowActive||!['move','magic'].includes(b.phase))return;
 const m=b.party?.[b.actor];
 if(!m?.coopKind||!m.hp||m.acted||p.guideSeen?.coopTurn)return;
 (p.guideSeen??={}).coopTurn=true;save();
 queueGuide('共闘相手を操作しよう！',m.name+'の番です。'+giftaleCoopTurnLine);
}

// A run is closed once, independently of the optional friend invitation.
function coopOutcome(battle,outcome,message){
 if(!battle.coopRun)return;
 const q=accountSave.coopPending??=[];
 if(!q.some(x=>x.run===battle.coopRun))q.push({run:battle.coopRun,outcome});
 if(outcome!=='clears')return;
 const visitors=battle.party.filter(m=>m.coopKind==='visitor').map(m=>({name:m.name,uid:m.friendUid,pending:m.coopPending}));
 if(visitors.length)message.coop={run:battle.coopRun,visitors};
}
let coopSending=null;
async function coopDrain(){
 if(coopSending)return coopSending;
 if(giftaleFlowActive||!accountSave.coopPending?.length||!coopOnline.enabled())return;
 const account=accountSave,q=account.coopPending;
 coopSending=(async()=>{
  while(account===accountSave&&q.length){
   const {run,outcome}=q[0];
   try{await coopOnline.finish(run,outcome)}
   catch(e){if(e.code!=='invalid_run')return}
   if(account!==accountSave||q[0]?.run!==run)return;
   q.shift();save();
  }
 })();
 try{await coopSending}finally{coopSending=null}
}
function coopRequestArea(d,info){
 if(!info)return;
 const el=document.createElement('section');el.className='coop-requests';
 if(!p.guideSeen?.coopRequest&&info.visitors.some(v=>!v.pending)){
  el.innerHTML='<h3>フレンドになろう！</h3><p>フレンドになると、次の冒険でも好きなときに誘えるようになります。</p>';
  (p.guideSeen??={}).coopRequest=true;save();
 }
 if(info.visitors.some(v=>!v.pending)){
  const hint=document.createElement('p');hint.textContent='申請すると、相手にあなたの名前とフレンドIDが表示されます。';el.append(hint);
 }
 for(const v of info.visitors){
  const row=document.createElement('div'),name=document.createElement('span'),button=document.createElement('button');
  name.textContent=v.name;
  const update=state=>{
   button.textContent=({sent:'申請済み',incoming:'申請が届いています',friends:'フレンド'})[state]||'フレンド申請';
   button.disabled=!!state;
  };
  update(v.pending);
  button.onclick=async()=>{
   if(button.disabled)return;
   button.disabled=true;button.textContent='申請中…';
   try{
    await coopDrain();
    if(accountSave.coopPending?.some(x=>x.run===info.run))throw Error('pending');
    const result=await coopOnline.request(info.run,v.uid);
    update(result.state);
   }catch{button.disabled=false;button.textContent='再度申請する'}
  };
  row.append(name,button);el.append(row);
 }
 d.append(el);
}
