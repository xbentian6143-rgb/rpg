function releaseResumeTests(){
 const console={warn(){}};let n=0;function check(v,m){if(!v)throw Error(m);n++}
 let p={giftaleIntro:'done',learning:{spells:[{id:'spell1'}]},level:36},accountSave={activeCharacterId:'char1'},screen='home',b=null,introStep='title',endgameTab='story',MVP_DEBUG=false,queued=0;
 let sessionStorage={getItem:()=>null},dungeonIds=['grass-cave'],D=[['洞窟',1,[[],[],[]]]],storyMonsterNames={},storyMonsterName=n=>n;
 let endgameStage=()=>null,friendEnabled=()=>false,storeEnabled=()=>false,roster=()=>[],partyLoad=()=>{},setTimeout=f=>f(),queueGuide=()=>{queued++};
 function giftaleRestoreResume(){
 screen=p.giftaleIntro==='done'?'home':'intro';
 if(sessionStorage.getItem('giftale-oauth-restore')){screen='intro';return}
 const r=accountSave.resume;
 if(!r||r.version!==1||r.characterId!==accountSave.activeCharacterId)return;
 const c=r.context||{};
 try{
  if(r.screen==='battle'){
   const state=JSON.parse(JSON.stringify(r.battle));
   if(!state||state.done||!['move','magic','stairs'].includes(state.phase)||!Number.isInteger(state.id)||dungeonIds[state.id]!==r.dungeonId||!Number.isInteger(state.floor)||state.floor<0||state.floor>=(D[state.id]?.[2]?.length||3)||!Array.isArray(state.enemies)||!Array.isArray(state.walls)||!Array.isArray(state.fields)||!Array.isArray(state.deck))throw Error('invalid battle checkpoint');
   if(!state.tutorial&&p.giftaleIntro!=='done')throw Error('invalid intro checkpoint');
   if(state.party){
    if(!Array.isArray(state.party)||!state.party.length||!state.party[state.actor])throw Error('invalid party checkpoint');
    state.party=state.party.map((m,i)=>{
     const {owner,seed,...rest}=m;
     if(owner==='player')return {...rest,character:p};
     if(owner==='friend'&&m.friendUid&&m.character?.learning&&m.companion)return rest;
     if(owner!=='npc')throw Error('unknown member');
     const npc=roster().find(x=>m.memberId?x.memberId===m.memberId:x.seed===seed);
     if(!npc||!m.character?.learning)throw Error('companion missing');
     const character={...m.character,achievementStats:npc.achievementStats??={},uses:npc.uses??={},spellUses:npc.spellUses??={}};
     return {...rest,character,companion:npc};
    });
   }
   const chars=state.party?state.party.map(m=>m.character):[p];
   state.styleRun=new Map(chars.flatMap((ch,i)=>state.styleRows?.[i]?[[ch,state.styleRows[i]]]:[]));
   delete state.styleRows;
   state.busy=false;state.fx=null;
   for(const m of state.party||[{character:p,deck:state.deck}]){if(!m.deck?.length||!m.deck.every(id=>m.character.learning.spells.some(s=>s.id===id)))throw Error('spell unavailable')}
   for(const e of state.enemies)e.name=storyMonsterName(e.name);if(Array.isArray(state.log))state.log=state.log.map(line=>typeof line==='string'?Object.entries(storyMonsterNames).sort((a,b)=>b[0].length-a[0].length).reduce((t,[oldName,newName])=>t.split(oldName).join(newName),line):line);
   b=state;if(endgameStage(b.id))endgameTab=endgameStage(b.id).type==='raid'?'raid':endgameStage(b.id).mode;if(b.party)partyLoad(b.actor);screen='battle';return;
  }
  if(r.screen==='intro'){
   introStep=['title','concept','gender','reveal'].includes(c.introStep)?c.introStep:'title';
   if(p.giftaleIntro==='done')introStep='title';
   else if(introStep!=='title')introStep=p.giftaleIntro||'concept';
   screen='intro';return;
  }
  if(p.giftaleIntro!=='done')return;
  if(['home','book','lab','dungeon','dex','appearance','collection','themes','theory','story','companionAppearance','companionMagic','companionTune'].includes(r.screen)||r.screen==='debug'&&MVP_DEBUG||['friends','friendLend','friendWardrobe','friendParty'].includes(r.screen)&&friendEnabled()||['shop','inbox'].includes(r.screen)&&storeEnabled())screen=r.screen;
  if(['dungeon','friendParty'].includes(screen)&&['story','solo','party','raid'].includes(c.endgameTab))endgameTab=c.endgameTab;
  if(screen==='book'){learnBookCore=c.learnBookCore||'all';learnBookQuery=String(c.learnBookQuery||'');learnBookMode=c.learnBookMode==='deck'?'deck':'all'}
  if(screen==='lab'&&p.learning.spells.some(s=>s.id===c.learnEditId)){learnEditId=c.learnEditId;learnPatch=c.learnPatch||{}}
  if(screen==='story'||screen==='dex'){storyChapter=Number.isInteger(c.storyChapter)&&c.storyChapter>=1&&c.storyChapter<=5?c.storyChapter:1;recruitChapter=c.recruitChapter===pendingRecruit()?c.recruitChapter:0;joinedCompanionIndex=Number.isInteger(c.joinedCompanionIndex)?Math.max(0,c.joinedCompanionIndex):0}
  if(['appearance','companionAppearance','friendLend','friendWardrobe'].includes(screen))wardrobeTab=c.wardrobeTab;
  if(screen==='companionAppearance'){const d=c.companionAppearanceDraft;if(d&&roster()[d.i]?.seed===d.seed)companionAppearanceDraft=d;else screen='dex'}
  if(screen==='friendLend'||screen==='friendWardrobe'){if(partyManagementUnlocked()&&c.friendLendDraft?.deck&&c.friendLendDraft.appearance)friendLendDraft=c.friendLendDraft;else screen='friends'}
  if(screen==='companionMagic'||screen==='companionTune'){if(!partyManagementUnlocked()||!roster()[c.joinedCompanionIndex])screen='dex';else{joinedCompanionIndex=c.joinedCompanionIndex;companionTuneDraft=c.companionTuneDraft;if(screen==='companionTune'&&(!companionTuneDraft||companionTuneDraft.i!==joinedCompanionIndex||!companionBuild(roster()[joinedCompanionIndex].seed,p.level).learning.spells.some(s=>s.id===companionTuneDraft.id)))screen='companionMagic'}}
  if(screen==='friendParty'){if(partyManagementUnlocked()&&Number.isInteger(c.partyId)&&chapterAvailable(c.partyId)){friendParty={id:c.partyId,options:[],selected:[],loading:true,resumeSelection:c.selected||[]}}else screen='dungeon'}
  if(screen==='shop'){storeFilter=['outfit','theme','owned'].includes(c.storeFilter)?c.storeFilter:'outfit';storeSub=c.storeSub in storePartLabels?c.storeSub:'bundle'}
 }catch(e){console.warn('Resume checkpoint unavailable',e);b=null;screen=p.giftaleIntro==='done'?'dungeon':'intro';delete accountSave.resume;setTimeout(()=>queueGuide('再開データを読み込めませんでした','保存済みの成長・魔法・攻略記録は保持されています。探索一覧から再挑戦してください。'),0)}
}
 const checkpoint=()=>({version:1,characterId:'char1',screen:'battle',dungeonId:'grass-cave',battle:{id:0,floor:1,phase:'magic',deck:['spell1'],enemies:[{name:'スライム',hp:10}],walls:[],fields:[],hp:50,mp:30,busy:true,fx:{kind:'magic'},styleRows:[{actions:2,casts:1}]}});
 accountSave.resume=checkpoint();giftaleRestoreResume();check(screen==='battle'&&b.floor===1&&b.phase==='magic','valid battle restored');check(b.hp===50&&b.mp===30,'hp/mp retained');check(b.busy===false&&b.fx===null,'transient animation reset');check(b.styleRun.get(p).casts===1,'style restored');
 accountSave.resume=checkpoint();accountSave.resume.battle.deck=['missing'];giftaleRestoreResume();check(screen==='dungeon'&&b===null,'missing spell fallback');check(!accountSave.resume&&p.level===36&&queued===1,'progress retained');
 accountSave.resume=checkpoint();accountSave.resume.battle.floor=99;giftaleRestoreResume();check(screen==='dungeon'&&!accountSave.resume,'invalid floor rejected');accountSave.resume=checkpoint();accountSave.resume.characterId='different';giftaleRestoreResume();check(screen==='home','foreign checkpoint ignored');
 accountSave.resume={version:1,characterId:'char1',screen:'dungeon',context:{endgameTab:'solo'}};giftaleRestoreResume();check(screen==='dungeon'&&endgameTab==='solo','dungeon screen restored');return n
}
console.log(releaseResumeTests()+' assertions passed');
