// Drive the built game with real spellbooks, existing fake browser/cloud and no network.
// The fake RPC is authoritative about saved visibility, like the database.
'use strict';
const assert=require('node:assert/strict');
const {browser,session,SAVE,MAIN,USER,GUEST,violations}=require('./google-flow.cjs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const clone=x=>JSON.parse(JSON.stringify(x));
const version=n=>n?'00000000-0000-4000-8000-'+String(n).padStart(12,'0'):'0';

function fakeServer(){
 const calls=[];
 let serial=0,scopes=new Map(),members=[];
 function status(){
  return {started:serial>0,defaultVisibility:scopes.get(-1)||'public',version:version(serial),
   members:members.map(slot=>{
    const visibility=scopes.get(slot)||scopes.get(-1)||'public';
    return {slot,visibility,published:visibility!=='off'};
   })};
 }
 const server={calls,status};
 server.handle=async({op,payload})=>{
  calls.push(clone({op,payload}));
  if(server.intercept)return server.intercept(op,payload);
  if(op==='roster_save'){
   if(payload.version!==version(serial))return {error:{code:'P0001',message:'version_mismatch'}};
   scopes=new Map(payload.scopes.map(s=>[s.slot,s.visibility]));
   serial++;
  }else if(op==='roster_sync'){
   if(!serial)return {error:{code:'P0001',message:'notice_required'}};
  }else if(op!=='roster_status')return {error:{code:'P0001',message:'invalid_operation'}};
  if(payload.actors)members=[...new Set([...scopes.keys(),...Array.from(payload.actors,a=>a.slot)])]
    .filter(slot=>slot>=0).sort((a,b)=>a-b);
  return {data:status()};
 };
 return server;
}

async function fixture(linked=true){
 const device=browser(),server=fakeServer();
 if(linked)device.put(MAIN,session(USER));
 const page=await device.boot();
 await device.draw(page);
 const {document,run}=page;
 const create=document.createElement,find=document.querySelector,byId=document.getElementById;
 let dialog;
 document.createElement=tag=>{
  const d=create(tag);
  if(tag==='dialog'){
   const events={};
   d.addEventListener=(event,fn)=>events[event]=fn;
   d.showModal=()=>{d.open=true;dialog=d};
   d.close=()=>{if(d.open){d.open=false;events.close?.()}};
   d.remove=()=>{d.open=false};
   d.act=act=>d.onclick({target:{closest:()=>({dataset:{act}})}});
   d.choose=(slot,value)=>d.onchange({target:{dataset:{slot:String(slot)},value}});
  }
  return d;
 };
 document.querySelector=q=>q==='dialog[open]'&&dialog?.open?dialog:find(q);
 document.getElementById=id=>id==='coop-lending'&&dialog?.open?dialog:byId(id);
 document.fakeLoanRPC=server.handle;
 run(`
  const originalRPC=giftaleCloudClient.rpc;
  giftaleCloudClient.rpc=(name,args)=>name==='giftale_v2_coop'?document.fakeLoanRPC(args):originalRPC(name,args);
  p.giftaleIntro='done';p.tutorialCompleteV2=true;screen='home';
  p.guideSeen={dungeon:true,home:true,story:true};p.postClearGuideSeen={home:true};
  accountSave.officialXPromptV1=true;
  giftaleUnlockSecond(p);p.level=7;learningAdvance(p.learning,7);
  p.records=Object.fromEntries(dungeonIds.slice(0,4).map(k=>[k,{count:1,level:5,turn:5}]));
  p.companion={...companionCandidates()[0],joined:3,journeyRole:'apprentice',joinedChapter:1};
  p.returnMap={};guideQueue.length=0;guideOpen=false;
 `);
 async function flush(){
  run('save()');
  await run('giftaleCloudFlush()');
  await tick();
  assert(run('giftaleCloudLastOK&&!giftaleCloudConflict'));
  assert.deepEqual(device.rows.get(device.get(MAIN).user.id).payload,device.get(SAVE));
 }
 return {run,server,device,dialog:()=>dialog?.open?dialog:null,flush,
  unlock:()=>run("p.records['sky-tower']={count:1,level:7,turn:4}")};
}

async function gates(){
 const guest=await fixture(false);
 await guest.flush();
 assert.equal(guest.run('coopOnline.enabled()'),false);
 assert.deepEqual(guest.server.calls,[]);
 guest.unlock();await guest.flush();
 assert.equal(guest.run('coopOnline.enabled()'),true);
 assert(guest.dialog()?.open);
 assert(guest.server.calls.every(c=>c.op==='roster_status'));
 assert.match(guest.run("friendPanelHTML(null,friendMessages.link_required)"),/共闘の貸出設定/);
 await guest.dialog().act('save');await tick();
 assert.equal(guest.server.status().started,true);
 assert.deepEqual(guest.server.calls.find(c=>c.op==='roster_save').payload.actors.map(c=>c.slot),[0,1]);
 // Linking afterwards must not reset visibility or show a second prompt.
 guest.device.put(MAIN,session(GUEST));
 guest.run('giftaleLinkRememberUser(JSON.parse(localStorage.getItem("giftale-v2-auth-v1")).user)');
 await guest.flush();
 assert.equal(guest.dialog(),null);
 const locked=await fixture();
 await locked.flush();await locked.run('coopOnline.refreshLoans()');
 assert.deepEqual(locked.server.calls,[]);
 assert.equal(locked.dialog(),null);
 locked.unlock();
 for(const [k,v] of [['navigator.onLine',false],['giftaleCloudConflict',true],['giftaleResetting',true]]){
  locked.run(k+'='+v);
  await locked.run('coopOnline.refreshLoans()');
  locked.run(k+'='+!v);
 }
 assert.deepEqual(locked.server.calls,[]);
}

async function checkBorrower(server,run,ally){
 // The borrower receives opaque candidate handles and a per-list team token.
 // Two different handles from the same lender must not fill both guest slots.
 const character={...ally.build,appearance:ally.build.avatarAppearance,learningDeck:ally.deck,
  companion:true,titleId:'release-star'};
 server.intercept=op=>op==='list'?{data:{guests:['teamA','teamA','teamB'].map((team,i)=>
  ({kind:'friend',uid:'ally'+i,team,name:'旅人',character:clone(character)}))}}:null;
 await run(`
  const loanStage=dungeonIds.indexOf('tower-party-003');
  coopOnline.list(loanStage).then(rows=>document.loanFriends=rows)
 `);
 server.intercept=null;
 assert.deepEqual(clone(run('document.loanFriends.map(o=>[o.recruit,o.loanTitle])')),
  Array.from({length:3},()=>[true,'配達人']));
 const valid=second=>run(`coopPartyValid({id:loanStage,selected:[0,1,${second}],
  options:[{kind:'hero',npc:-1,character:p},...document.loanFriends]})`);
 assert.equal(valid(2),false);
 assert.equal(valid(3),true);
}

async function defaults(){
 const {device,server,run,dialog,unlock,flush}=await fixture();
 unlock();run('guideOpen=true');await flush();
 assert.equal(dialog(),null,'Lending must not interrupt a clear or tower announcement');
 assert(!server.calls.some(c=>c.op!=='roster_status'));
 run('guideOpen=false');
 const welcome=run('coopOnline.refreshLoans()');
 await tick();
 const d=dialog();
 assert(d?.open,'A linked account must see the disclosure before the first publication');
 assert.match(d.innerHTML,/仲間/);assert.match(d.innerHTML,/貸出|貸し出/);
 assert.match(d.innerHTML,/非公開/);
 assert(server.calls.length&&server.calls.every(c=>c.op==='roster_status'));
 const save=device.get(SAVE),progress=run('JSON.stringify(p)');
 await d.act('save');await welcome;await tick();
 assert.equal(dialog(),null);
 const saves=server.calls.filter(c=>c.op==='roster_save');
 assert.equal(saves.length,1);
 const first=saves[0].payload;
 assert.deepEqual(first.scopes.map(s=>[s.slot,s.visibility]).sort((a,b)=>a[0]-b[0]),
  [[-1,'public'],[0,'public'],[1,'public']]);
 assert.equal(first.revision,device.rows.get(USER).revision);
 assert.deepEqual(first.actors.map(a=>a.slot),[0,1]);
 assert.deepEqual(first.actors[0].deck,clone(run('p.learningDeck')));
 assert.equal(first.actors[1].build.learning.active.length,1);
 for(const a of first.actors){
  assert(a.deck.length>0&&a.deck.length<=6);
  assert.doesNotMatch(JSON.stringify(a),/"(?:seed|account|records|returnMap|email|access_token|identities)"\s*:/);
 }
 assert.deepEqual(device.get(SAVE),save);
 assert.equal(run('JSON.stringify(p)'),progress,'Previewing or saving scopes changed gameplay');
 await checkBorrower(server,run,first.actors[1]);
 const syncs=()=>server.calls.filter(c=>c.op==='roster_sync');
 const count=syncs().length;
 run('p.learningDeck=p.learningDeck.slice(1);p.companion.appearance.hairColor="#375997"');
 await flush();
 assert.equal(dialog(),null,'Welcome must not repeat');
 assert(syncs().length>count,'Equipment change did not refresh the loan automatically');
 const changed=syncs().at(-1).payload;
 assert.deepEqual(changed.actors[0].deck,clone(run('p.learningDeck')));
 assert.equal(changed.actors[1].build.avatarAppearance.hairColor,'#375997');
 assert.equal(changed.revision,device.rows.get(USER).revision);
 // No manual publication when the guide joins the party in chapter 3.
 run(`
  p.records[dungeonIds[5]]={count:1,level:7,turn:2};
  p.extraCompanions=[{...companionCandidates()[1],joined:7,journeyRole:'veteran',joinedChapter:3}];
 `);
 await flush();
 const recruit=syncs().at(-1).payload.actors.find(a=>a.slot===2);
 assert.equal(recruit.build.learning.active.length,2);
 assert.equal(server.status().members.find(m=>m.slot===2).visibility,'public');
 assert.equal(dialog(),null);
 const settings=run('coopOnline.open()');
 await tick();
 const edit=dialog();
 assert(edit?.open);
 edit.choose(0,'friends');edit.choose(1,'off');edit.choose(-1,'off');
 await edit.act('save');await settings;await tick();
 assert.deepEqual(server.status().members.map(m=>m.visibility),['friends','off','public']);
 assert.equal(server.status().defaultVisibility,'off');
 const priorCount=syncs().length;
 run('p.avatarAppearance.hairColor="#117711"');await flush();
 assert(syncs().length>priorCount,'Outfit change did not refresh the loan');
 const privateAlly=syncs().at(-1).payload.actors.find(a=>a.slot===1);
 assert(!privateAlly?.build&&!privateAlly?.deck?.length,'Private ally was sent to the lending RPC');
 assert(syncs().every(c=>!('scopes' in c.payload)&&!('visibility' in c.payload)));
 assert.equal(server.calls.filter(c=>c.op==='roster_save').length,2);
 assert.deepEqual(server.status().members.map(m=>m.visibility),['friends','off','public']);
 assert.equal(server.status().defaultVisibility,'off');
 // Failed RPC must never abort progress or save a stale/replacement roster.
 server.intercept=()=>{throw Error('Simulated interruption')};
 run("p.avatarName='勇者'");await flush();
 assert.equal(device.get(SAVE).characters[save.activeCharacterId].progress.avatarName,'勇者');
 assert.equal(dialog(),null);
 server.intercept=()=>{run("giftaleCloudUser='other'");return {data:server.status()}};
 const last=server.calls.length;
 await assert.rejects(run('coopOnline.loanStatus()'));
 assert.equal(server.calls.length,last+1);
 assert.equal(server.calls.at(-1).op,'roster_status');
 assert.equal(dialog(),null);
}
async function privateFromStart(){
 const {server,run,dialog,unlock,flush}=await fixture();
 unlock();await flush();
 const first=dialog();
 assert(first?.open);
 assert.match(first.innerHTML,/data-act="private"/);
 await first.act('private');
 assert(!server.calls.some(c=>c.op!=='roster_status'));
 await first.act('save');await tick();
 assert.deepEqual(server.calls.find(c=>c.op==='roster_save').payload.scopes.map(s=>s.visibility),
  ['off','off','off']);
 assert.equal(server.status().defaultVisibility,'off');
 run("p.avatarName='静か'");
 await flush();
 for(const request of server.calls.filter(c=>c.op==='roster_sync')){
  assert(!request.payload.actors.some(a=>a.build||a.deck?.length));
 }
 assert(server.status().members.every(m=>!m.published));
 assert.equal(server.calls.filter(c=>c.op==='roster_save').length,1);
 assert.equal(dialog(),null);
}
async function partyResume(){
 const first=await fixture(false),second=await fixture(false);
 let shared=null;
 for(const x of [first,second]){
  const {run,server,unlock,flush,dialog}=x;
  assert(run("giftaleCompanionNames('女').includes(p.avatarName)"));
  const initial=run('p.avatarName');
  assert(!run('p.nameChangedOnce'));
  assert(run("giftaleFirstLight().includes('名前：'+p.avatarName)"));
  // Recruitment narrows the pool. Preserve an assigned name across joins,
  // and check legacy migrations twice with the same set of companions.
  run('giftaleAssignHeroName()');
  assert.equal(run('p.avatarName'),initial);
  run("p.avatarName='あなた';giftaleAssignHeroName()");
  const migrated=run('p.avatarName');
  assert(run("giftaleCompanionNames('女').includes(p.avatarName)&&!roster().some(c=>c.name===p.avatarName)"));
  run("p.avatarName='あなた';giftaleAssignHeroName()");
  assert.equal(run('p.avatarName'),migrated);
  run("p.avatarName='旅人';giftaleAssignHeroName()");
  assert.equal(run('p.avatarName'),'旅人');
  run("p.avatarName='';p.avatarGender='男';giftaleAssignHeroName()");
  assert(run("giftaleCompanionNames('男').includes(p.avatarName)"));
  run("p.nameChangedOnce=false;prompt=()=> 'ハル';confirm=()=>true;playerNameEdit();giftaleAssignHeroName()");
  assert.equal(run('p.avatarName'),'ハル');
  assert(run('p.nameChangedOnce'));
  unlock();
  run(`p.guideSeen.coopIntro=true;
    p.level=11;learningAdvance(p.learning,p.level);
    screen='friendParty';friendParty={id:dungeonIds.indexOf('tower-party-003'),guild:[],options:[],selected:[],loading:true,resumeSelection:['npc:-1','npc:0']};
    giftaleReloadResumePage();`);
  await flush();await tick();
  assert(dialog()?.open,'First lending notice on restored party screen');
  await dialog().act('save');await tick();
  assert.equal(run('coopOnline.loanSummary()'),'貸出中：2人');
  const loan=server.calls.find(c=>c.op==='roster_save').payload.actors[1];
  assert(loan.build&&loan.deck.length);
  shared={kind:'visitor',uid:'other-adventurer',name:'旅の仲間',character:{...loan.build,appearance:loan.build.avatarAppearance,learningDeck:loan.deck,companion:true}};
 }
 first.server.intercept=op=>op==='list'?{data:{guests:[shared]}}:null;
 first.run('coopRefreshCandidates()');
 await tick();await tick();
 assert.equal(first.run("friendParty.options[2].kind"),'visitor');
 assert.equal(first.run("friendParty.selected.length"),2);
 assert(first.run("coopPartyPage(friendParty).includes('候補を更新')"));
 const grid=()=>first.run('coopPartyPage(friendParty)');
 async function rosterCase(guests,count){
  first.server.intercept=op=>op==='list'&&guests?{data:{guests}}:null;
  first.run('coopRefreshCandidates()');
  await tick();await tick();
  assert.equal((grid().match(/data-kind="guild"/g)||[]).length,count);
  assert.equal(grid().includes('ギルド冒険者（NPC）'),count>0);
 }
 await rosterCase([],4);
 await rosterCase(null,4);
 const player={...shared,ownerName:'ニルイリ'};
 await rosterCase([player],2);
 assert.match(grid(),/ニルイリの仲間/);
 first.run('coopDetail(2)');
 assert.match(grid(),/ニルイリの仲間/);
 first.run('coopDetailClose()');
 const friend={...player,kind:'friend',uid:'f1',team:'same',ownerName:'<b>'};
 await rosterCase([friend,{...friend,uid:'f2'}],2);
 assert.match(grid(),/&lt;b&gt;の仲間/);
 await rosterCase([player,{...friend,disabled:'貸出を停止中'}],2);
 await rosterCase([player,friend],0);
 await rosterCase([player,{...player,uid:'other'}],0);
 await rosterCase(Array.from({length:6},(_,i)=>({...shared,uid:'v'+i})),0);
 assert.equal((grid().match(/data-kind="visitor"/g)||[]).length,4);
 assert(!grid().includes('ニルイリの仲間'));
 await rosterCase([],4);
 first.run('coopDetail(2);coopToggle(2)');
 const selected=first.run('friendParty.selected.map(i=>coopKey(friendParty.options[i])).join()');
 await rosterCase([player,friend],0);
 assert.equal(first.run('friendParty.selected.map(i=>coopKey(friendParty.options[i])).join()'),selected);
}
const deadline=setTimeout(()=>{throw Error('Loan flow did not complete')},15000);
(async()=>{
 await partyResume();await gates();await defaults();await privateFromStart();
 assert.deepEqual(violations,[]);
 console.log('PASS: guest and linked 2-2 gates, disclosure, defaults, equipment sync, privacy, borrowed title, one character per friend, interrupted RPC, account switch and save isolation');
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>clearTimeout(deadline));
