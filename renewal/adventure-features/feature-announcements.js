/* One-time introductions for the report and leaderboard. No reward or entitlement changes. */
const giftaleFeatureAnnouncements=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const keys=['ranking','report'];
 const chapters={ranking:['union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree'],report:['silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree']};
 const options={
  ranking:{title:'三人の冒険の足跡',name:'ギルドランキング',icon:'ranking',copy:'三人での冒険が、これからも続いていきます。パーティに名前をつけて、これまでの踏破実績を見てみましょう！',update:'これまでの踏破実績がギルドポイントに。自分たちが積み重ねてきた冒険の実績を見てみましょう！',action:'ギルドランキングを見る'},
  report:{title:'あなたたちは、どんな魔法使い？',name:'冒険の記録',icon:'report',copy:'冒険の記録では、魔法発動回数や累計与ダメージ、敵撃破数などの数字で、これまでの冒険を振り返れます。三人それぞれの得意な戦い方も見つけてみましょう。',update:'魔法発動回数、累計与ダメージ、敵撃破数など、冒険の成果を数字で振り返れます。三人の戦い方や魔法の使用傾向も確認できます。',action:'冒険の記録を見る'}
 };
 // A saved first-clear can be waiting for the story sequence to finish.
 // Such a player has not yet passed the actual introduction point.
 const recorded=r=>r===true||!!(r&&typeof r==='object'&&(r.count===undefined||Number(r.count)>0));
 const reached=(owner,key)=>chapters[key].some(id=>recorded(owner?.records?.[id]));
 function waitingAtMilestone(owner,key){
  const m=owner?.returnMap;
  if(key==='ranking'&&['invite','joined','leader','leaderBook'].includes(m?.pending))return true;
  const latest=key==='ranking'?'union-sanctuary':'silver-city';
  const names=key==='ranking'?['共闘の聖域']:['白銀の廃都','白銀の都'];
  return !!(m?.result?.story&&names.includes(m.result.name)&&recorded(owner?.records?.[latest])&&!chapters[key].slice(1).some(id=>recorded(owner?.records?.[id])));
 }
 // Capture each character's progress at first load on the new version, before
 // user actions. Store only notification metadata in the normal adventure save.
 function capture(owner){
  if(!owner)return null;
  if(owner.featureAnnouncementsV1?.mode&&owner.featureAnnouncementsV1?.seen)return owner.featureAnnouncementsV1;
  return owner.featureAnnouncementsV1={mode:Object.fromEntries(keys.map(k=>[k,reached(owner,k)&&!waitingAtMilestone(owner,k)?'update':'story'])),seen:{ranking:false,report:false}};
 }
 // Updates are shown only on home. Story introductions occur after the
 // corresponding first clear, on the first safe exploration/home screen.
 function choose(owner,state,screen,companions){
  if(!state||companions<2||!['home','dungeon'].includes(screen))return null;
  if(screen==='home'){
   const pending=keys.filter(k=>!state.seen[k]&&state.mode[k]==='update'&&reached(owner,k)&&!waitingAtMilestone(owner,k));
   if(pending.length)return {kind:'update',features:pending};
  }
  const next=keys.find(k=>!state.seen[k]&&state.mode[k]==='story'&&reached(owner,k)&&!waitingAtMilestone(owner,k));
  return next?{kind:'story',features:[next]}:null;
 }
 function mark(state,notice){for(const k of notice.features)state.seen[k]=true}
 const enabled=()=>typeof giftaleEngagement!=='undefined'&&giftaleEngagement.enabled();
 let visitOwner=null,visitScreen=null,shownThisVisit=false;
 function noteScreen(owner,place){
  if(owner!==visitOwner||place!==visitScreen){visitOwner=owner;visitScreen=place;shownThisVisit=false}
 }
 const symbol=key=>key==='ranking'?'<span class="feature-symbol feature-trophy" aria-hidden="true">🏆</span>':'<span class="feature-symbol feature-graph" aria-hidden="true"><i></i><i></i><i></i></span>';
 const actions=(key,classes='engagement-primary')=>'<button type="button" class="'+classes+'" data-feature-action="'+key+'">'+options[key].action+'</button>';
 function markup(notice,people=[]){
  if(!notice?.features?.length)return '';
  if(notice.kind==='update')return '<small class="feature-kicker">Giftale アップデート</small><h2 id="feature-title">冒険が、もっと楽しく。</h2><div class="feature-update-list">'+notice.features.map(k=>'<section class="feature-update-item">'+symbol(k)+'<div><h3>'+options[k].name+'</h3><p>'+options[k].update+'</p><div class="engagement-actions">'+actions(k,'engagement-primary')+'</div></div></section>').join('')+'</div><div class="engagement-actions"><button type="button" class="engagement-dismiss" data-feature-dismiss>閉じる</button></div>';
  const key=notice.features[0],o=options[key];if(!o)return '';
  const preview=key==='report'&&people.length?'<div class="feature-party">'+people.map(m=>'<div><span>'+esc(m.name)+'</span><strong>'+esc(m.label)+'</strong></div>').join('')+'</div>':'';
  return symbol(key)+(key==='ranking'?'<small class="feature-kicker">冒険者ギルド</small>':'')+'<h2 id="feature-title">'+(key==='report'?'あなたたちは、<br>どんな魔法使い？':o.title)+'</h2><p class="engagement-copy">'+o.copy+'</p>'+preview+'<div class="engagement-actions">'+actions(key)+'<button type="button" class="engagement-dismiss" data-feature-dismiss>あとで見る</button></div>';
 }
 function show(notice,people=[],onEvent=()=>{},onAction=()=>{}){
  if(!notice||document.querySelector('dialog[open]'))return false;
  const d=document.createElement('dialog');d.className='engagement-dialog feature-dialog';d.setAttribute('aria-labelledby','feature-title');d.innerHTML=markup(notice,people);
  let outcome='dismiss';
  d.querySelector('[data-feature-dismiss]').onclick=()=>d.close();
  d.querySelectorAll('[data-feature-action]').forEach(btn=>btn.onclick=()=>{
   outcome='click';const key=btn.dataset.featureAction;onEvent('click',key);d.close();d.remove();onAction(key);
  });
  d.addEventListener('close',()=>{if(outcome==='dismiss')onEvent('dismiss');d.remove()},{once:true});
  document.body.append(d);try{d.showModal()}catch{d.remove();return false}
  onEvent('view');return true;
 }
 function people(){
  return [{name:giftalePlayerName(p.avatarName),owner:p},...roster().slice(0,2).map(c=>({name:c.name,owner:c}))].map(m=>({name:m.name,label:giftaleDetailAnalysis.castProfile(m.owner?.achievementStats?.styleV1?.casts).label}));
 }
 // Called exclusively inside the existing engagement safe gate (no active
 // combat, result, story, workshop, synchronization conflict or dialog).
 function check(){
  if(!enabled())return false;
  noteScreen(p,screen);
  if(shownThisVisit)return true;
  const owner=p,state=capture(owner),notice=choose(owner,state,screen,roster().length);if(!notice)return false;
  const account=accountSave,character=account.activeCharacterId;
  const same=()=>accountSave===account&&p===owner&&accountSave.activeCharacterId===character&&!giftaleResetting&&!giftaleCloudConflict&&!giftalePlayPaused;
  const label=notice.kind+'_'+notice.features.join('_');
  return show(notice,notice.kind==='story'&&notice.features[0]==='report'?people():[],(event,key)=>{
   if(!same())return;
   if(event==='view'){mark(state,notice);shownThisVisit=true}
   giftaleEngagement.track('feature_'+label+'_'+event+(key?'_'+key:''));
  },key=>{
   if(!same())return;
   if(key==='ranking')giftaleGuildRanking.open();
   else if(key==='report'){if(screen!=='home')go('home');if(screen==='home')giftaleDetailAnalysis.open()}
  });
 }
 return {capture,choose,mark,reached,waitingAtMilestone,markup,show,noteScreen,check,enabled,options};
})();
