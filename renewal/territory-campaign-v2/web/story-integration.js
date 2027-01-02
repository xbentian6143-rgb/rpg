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
 function resultRanking(campaign){
  const lists=campaign?.rankings;
  if(!Array.isArray(lists?.A)||!Array.isArray(lists?.B))return '<section class="panel tw-result-rankings"><h3>武勲ランキング</h3><p class="muted">ランキングを取得できませんでした。</p><button class="tw-entry-secondary" onclick="window.GiftaleChapter6Story.refreshWaiting()">再確認</button></section>';
  const safe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  return '<section class="panel tw-result-rankings"><h3>武勲ランキング</h3>'+['A','B'].map(side=>{
    const rows=lists[side];let rank=0,previous=null;
    return '<section class="tw-result-country"><h4 class="tw-'+side+'">'+T.countries[side]+'</h4>'+(rows.length?'<ol class="tw-result-list">'+rows.map((x,i)=>{
      if(x.merit!==previous)rank=i+1;previous=x.merit;
      return '<li><span class="tw-result-rank">'+rank+'位</span><span class="tw-result-name">'+safe(x.name)+'</span><strong>'+safe(x.merit.toLocaleString('ja-JP'))+'</strong></li>';
    }).join('')+'</ol>':'<p class="muted">該当旅団なし</p>')+'</section>';
  }).join('')+'</section>';
 }
 function waiting(owner=p){
  const v=status(owner);
  if(!v.unlocked)return '<h2>領地戦</h2><section class="panel"><p>第6章をクリアすると解放されます。</p></section>';
  const m=window.GiftaleStage1Membership.current(), side=m?.side, label=m?side?T.countries[side]:'配属待ち':'所属確認中';
  const check=sameWaiting(waitingCheck,owner)?waitingCheck:null, checking=check?.pending, failed=check?.failed;
  const eligible=!!(m?.qualified&&side);
  const winner=eligible&&check?.campaign?.reason==='finished'&&['A','B'].includes(check.campaign.winner)?check.campaign.winner:null;
  const opened=eligible&&!winner&&check?.campaign?.opened===true;
  const retry='<button type="button" class="tw-entry-secondary" onclick="window.GiftaleChapter6Story.refreshWaiting()">再確認</button>';
  const rules='<button type="button" class="tw-entry-secondary" onclick="window.GiftaleTerritoryRuleGuide.open()">ルールを確認</button>';
  const launch='<button type="button" class="tw-campaign-launch" onclick="window.GiftaleTerritoryLive.open()">領地戦へ</button>';
  // Date-limited announcement only; the server still controls campaign access.
  const startsAt=Date.parse('2027-01-01T18:00:00+09:00'), today=Date.parse('2027-01-01T00:00:00+09:00'), now=Date.now();
  const startNotice=check?.campaign?.opens_at&&!opened?'<p class="tw-start-notice">'+new Date(check.campaign.opens_at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'（日本時間）'+' 開戦予定</p>':'';
  let content;
  if(winner)content=(check.campaign.previousCampaign?'<p class="muted">前回の領地戦</p>':'')+'<strong class="tw-campaign-winner tw-'+winner+'">'+T.countries[winner]+'勝利！</strong><p>次回出兵までしばしお待ちください。</p>'+startNotice+'<p>フィードバックがあればぜひこちらへ。</p><button type="button" class="tw-campaign-launch" onclick="window.GiftaleTerritoryFeedback.open(\'waiting\')">フィードバック</button>';
  else if(opened)content='<span class="tw-campaign-live">開戦中</span>'+launch+rules;
  else if(checking)content='<p role="status" aria-live="polite">所属・参加資格・開戦状況を確認中…</p>'+rules;
  else if(failed)content='<p role="status">開戦状況または所属を確認できませんでした。</p>'+retry+rules;
  else if(m?.qualified&&!side)content='<p>参加資格獲得済み</p>'+startNotice+'<p class="muted">配属待ちです。今は操作不要です。</p>'+rules;
  else if(eligible)content='<p>参加資格獲得済み</p>'+startNotice+'<p class="muted">出兵待ち：開戦後に領地戦へ進めます。</p>'+retry+rules;
  else content='<p role="status">参加資格を確認しています。</p>'+retry+rules;
  return '<h2>領地戦</h2><section class="panel tw-waiting'+(opened?' tw-active-campaign':winner?' tw-finished-campaign':'')+'"><div class="tw-waiting-art" aria-hidden="true"></div><div class="tw-waiting-body"><span class="tw-'+(side||'reserve')+'">所属：'+label+'</span><h3>領地戦 <span class="tw-beta-tag">β版</span></h3>'+content+'</div></section>'+(winner?resultRanking(check.campaign)+(Array.isArray(check.campaign.myHistory)&&window.GiftaleTerritoryLive?.historyMarkup?'<section class="panel tw-result-history">'+window.GiftaleTerritoryLive.historyMarkup(check.campaign.myHistory)+'</section>':''):opened?'':'<section class="panel tw-merit-preview"><div><span>累積武勲</span><strong>—</strong></div><p class="muted">戦績は領地戦の画面で確認できます。</p></section>');
 }
 async function refreshWaiting(){
  if(!status(p).unlocked)return;
  if(sameWaiting(waitingCheck)&&waitingCheck.pending)return waitingCheck.promise;
  const check={owner:p,characterId:accountSave.activeCharacterId,pending:true,failed:false,campaign:null,promise:null};
  waitingCheck=check;
  const redraw=()=>{if(waitingCheck===check&&sameWaiting(check)&&screen==='dungeon'&&endgameTab==='territory')render()};
  check.promise=Promise.resolve().then(()=>window.GiftaleStage1Membership.confirmQualification()).then(m=>{
   if(m?.qualified&&m.side&&window.GiftaleTerritoryLive?.campaignStatus)return window.GiftaleTerritoryLive.campaignStatus().then(v=>{check.campaign=v});
  }).catch(()=>{check.failed=true}).finally(()=>{check.pending=false;redraw()});
  redraw();return check.promise;
 }
 async function returnTo(destination='dungeon'){
  if(destination==='territory'){endgameTab='territory';await go('dungeon');void refreshWaiting();return}
  if(destination==='home'){await go('home');return}
  endgameTab='story';await go('dungeon');if(screen==='dungeon')requestAnimationFrame(()=>document.getElementById('chapter6-section')?.scrollIntoView({block:'start'}));
 }
 return {field,chapters,valid,read,firstPartDone,progress,status,next,membership,create,access,persist,party,current,context,store,section,waiting,refreshWaiting,returnTo};
});
