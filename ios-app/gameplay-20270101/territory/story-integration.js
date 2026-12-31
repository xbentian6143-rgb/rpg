/* Chapter 6 belongs to the adventure's story progression. The multiplayer QA
 * seats and the scene-review checkpoints are intentionally NOT adventure saves. */
(function(root,factory){
 if(typeof module==='object')module.exports=factory(require('./chapter6.js'),require('./rules.js'));
 else root.GiftaleChapter6Story=factory(root.GiftaleChapter6,root.GiftaleTerritoryRules);
})(globalThis,function(T,R){
 'use strict';
 const field='territoryChapter6V1',trainee='trainee';
 const chapters=[
  {title:'故郷からの便り',start:'letter'},
  {title:'見えない守備隊',start:'second'},
  {title:'敵の本陣',start:'deploy'}
 ];
 function valid(s){return !!(s?.version===1&&s.tutorial&&T.stages[s.chapter]&&s.players?.[trainee]&&['A','B'].includes(s.players[trainee].side)&&Array.isArray(s.nodes)&&s.attacks)}
 function read(owner){return valid(owner?.[field])?owner[field]:null}
 // Legacy stories have only the original training faction. Keep it intact;
 // membership is a separate mutable setting, including an unassigned reserve.
 function membership(s){
  if(!valid(s))return {side:null,changedAt:null,revision:0};
  const m=s.membership;
  return m&&[null,'A','B'].includes(m.side)
   ?{side:m.side,changedAt:m.changedAt??null,revision:m.revision??0}
   :{side:s.players[trainee].side,changedAt:null,revision:0};
 }
 function firstPartDone(owner){return !!owner?.records?.['world-tree']|| (typeof dungeonIds!=='undefined'&&typeof endgameStoryCount!=='undefined'&&!!owner?.records?.[dungeonIds[endgameStoryCount-1]])}
 // Do not add combat IDs to the original fifteen dungeons: rewards, rankings,
 // tower unlocks, and old records depend on that fixed index range.
 function progress(s){
  if(!valid(s))return {current:1,clears:0,complete:false,side:null,homeSide:null,stage:'letter'};
  const stage=s.chapter,current=['letter','briefing','first','first-clear'].includes(stage)?1:['second','second-clear'].includes(stage)?2:stage==='done'?4:3;
  const clears=stage==='done'?3:stage==='second-clear'?2:stage==='first-clear'?1:current-1;
  return {current,clears,complete:stage==='done',side:membership(s).side,homeSide:s.players[trainee].side,stage};
 }
 function status(owner){
  const first=firstPartDone(owner),v=progress(first?read(owner):null);
  return {...v,first,available:first,unlocked:first&&v.complete};
 }
 function next(owner){const v=status(owner);return v.available&&!v.complete?{chapter:'第6章：故郷の旗',name:'6-'+v.current+'　'+chapters[v.current-1].title}:null}
 // Local preview only. Production must assign using the authoritative roster
 // of real brigades in a transaction. Count first, total level as tie-breaker.
 // Unassigned reserve members do not contribute to either country's balance.
 function create(owner,characters,guild,now=Date.now(),options={}){
  if(!['A','B'].includes(options.homeSide))throw Error('所属情報が必要です。');
  const s=T.create(trainee,guild,options.homeSide,now);
  s.membership={side:options.reserve===true?null:options.homeSide,changedAt:now,revision:0};
  return s;
 }
 // Internal development transition; no player-facing self-transfer control.
 // An authenticated server administrator must approve the equivalent real
 // operation between campaigns, using the stable user/brigade ID.
 function access(owner,index){
  const v=status(owner);
  if(!v.available||!Number.isInteger(index)||index<1||index>3||index>v.current)return 'locked';
  if(index<v.current)return 'review';
  return v.stage==='letter'||v.stage===chapters[index-1].start?'start':'resume';
 }
 function persist(owner,s){
  if(!valid(s)||!firstPartDone(owner))return false;
  const prior=read(owner),next=R.copy(s);
  // A stale training screen must not overwrite a later membership decision.
  next.membership=prior?membership(prior):membership(s);
  if(JSON.stringify(owner[field])===JSON.stringify(next))return true;
  owner[field]=next;return true;
 }
 // The functions below look up the real active character only when the
 // normal game is initialized. No separate fixture is used for story battle.
 function party(){try{
  const value=window.GiftaleChapter6Party();
  return value?.chars?.length===3&&value.chars.every(c=>c.spells?.length)?value:null;
 }catch{return null}}
 function current(){return status(p)}
 function context(){return {owner:p,characters:accountSave.characters,battleKey:ACCOUNT_SAVE_KEY+':chapter6:'+accountSave.activeCharacterId}}
 function store(owner,s){
  if(owner!==p||!persist(owner,s))return false;
  save();return true;
 }
 function section(owner=p){
  const v=status(owner);
  return '<section class="chapter-section tw-chapter-section" id="chapter6-section"><h3>第6章：故郷の旗</h3><div class="dungeon-grid">'+chapters.map((chapter,j)=>{
   const i=j+1,kind=access(owner,i),cleared=i<=v.clears,available=kind!=='locked';
   const note=kind==='locked'?(i===1?'第5章クリアで解放':'6-'+j+'クリアで解放'):kind==='review'?'クリア済み':kind==='resume'?'進行中':'初回攻略に挑戦';
   return giftaleDungeonCard(cleared,available,'<strong>6-'+i+'　'+chapter.title+'</strong><p class="muted">'+note+'</p>'+btn(kind==='review'?'回想':kind==='resume'?'続きから':'挑戦','window.GiftaleChapter6Training.openStory('+i+')',!available));
  }).join('')+'</div></section>';
 }
 let waitingCheck=null;
 function sameWaiting(check,owner=p){return !!check&&check.owner===owner&&check.characterId===accountSave.activeCharacterId;}
 function waiting(owner=p){
  const v=status(owner), practice=window.GiftaleTerritoryNpcPractice?.entry()||'';
  if(!v.unlocked)return '<h2>領地戦</h2><section class="panel"><p>第6章をクリアすると解放されます。</p>'+practice+'</section>';
  const m=window.GiftaleStage1Membership.current();
  const side=m?.side, label=m?side?T.countries[side]:'配属待ち':'所属確認中';
  const checking=sameWaiting(waitingCheck,owner)&&waitingCheck.pending;
  const failed=sameWaiting(waitingCheck,owner)&&waitingCheck.failed;
  const qualification=m?.qualified?'<p>参加資格獲得済み</p>'+(!side?'<p class="muted">配属は開戦準備中に決まります。今は操作不要です。</p>':''):checking?'<p role="status" aria-live="polite">所属・参加資格を確認中…</p>':'<p role="status">'+(failed?'所属・参加資格を確認できませんでした。':'参加資格を確認しています。')+'</p><button type="button" onclick="window.GiftaleChapter6Story.refreshWaiting()">再確認</button>';
  const feedback=window.GiftaleTerritoryFeedback?'<button type="button" onclick="window.GiftaleTerritoryFeedback.open()">フィードバックを送る</button>':'';
  const battle=m?.qualified&&m.side&&window.GiftaleTerritoryLive?'<button type="button" onclick="window.GiftaleTerritoryLive.open()">領地戦へ</button>':'';
  return '<h2>領地戦</h2><section class="panel tw-waiting"><div class="tw-waiting-art" aria-hidden="true"></div><div class="tw-waiting-body"><span class="tw-'+(side||'reserve')+'">所属：'+label+'</span><h3>領地戦 <span class="tw-beta-tag">β版</span></h3><p class="muted">β版として公開し、皆さまのご意見をもとに調整していきます。</p>'+feedback+'<button type="button" onclick="window.GiftaleTerritoryRuleGuide.open()">ルールを確認</button><p>開戦前は出兵待ちです。開戦後は領地戦へ進めます。</p>'+qualification+battle+practice+'</div></section><section class="panel tw-merit-preview"><div><span>累積武勲</span><strong>—</strong></div><p class="muted">戦績は領地戦の画面で確認できます。</p></section>';
 }
 async function refreshWaiting(){
  if(!status(p).unlocked)return;
  if(sameWaiting(waitingCheck)&&waitingCheck.pending)return waitingCheck.promise;
  const check={owner:p,characterId:accountSave.activeCharacterId,pending:true,failed:false,promise:null};
  waitingCheck=check;
  const redraw=()=>{if(waitingCheck===check&&sameWaiting(check)&&screen==='dungeon'&&endgameTab==='territory')render()};
  check.promise=Promise.resolve().then(()=>window.GiftaleStage1Membership.confirmQualification()).catch(()=>{check.failed=true}).finally(()=>{check.pending=false;redraw()});
  redraw();return check.promise;
 }
 async function returnTo(destination='dungeon'){
  if(destination==='territory'){endgameTab='territory';await go('dungeon');void refreshWaiting();return}
  if(destination==='home'){await go('home');return}
  endgameTab='story';await go('dungeon');if(screen==='dungeon')requestAnimationFrame(()=>document.getElementById('chapter6-section')?.scrollIntoView({block:'start'}));
 }
 return {field,chapters,valid,read,firstPartDone,progress,status,next,membership,create,access,persist,party,current,context,store,section,waiting,refreshWaiting,returnTo};
});
