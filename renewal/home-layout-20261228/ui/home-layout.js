// Compact home presentation. Uses the existing game actions and state; no save,
// account, membership or checkout changes are performed by this renderer.
const giftaleHome = (() => {
 const paths={
  mail:'M3 5h18v14H3z M3 6l9 7 9-7', gift:'M3 10h18v11H3z M2 7h20v4H2z M12 7v14 M12 7C5 7 4 1 8 3c2 1 4 4 4 4 M12 7c7 0 8-6 4-4-2 1-4 4-4 4',
  gear:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M9 2h6l1 3 3 1 3 5-2 2v3l-2 4-3-1-3 3-3-3-3 1-2-4v-3l-2-2 3-5 3-1z',
  shirt:'M8 3 3 6 1 11l5 2v9h12v-9l5-2-2-5-5-3c-1 4-7 4-8 0z',
  honor:'M6 3h12l-2 9-4 3-4-3z M10 15v5 M14 15v5 M8 21h8 M3 5h3v5H3z M18 5h3v5h-3z',
  share:'M7 12l10-6 M7 12l10 6 M7 12a3 3 0 1 0 0 .1 M20 5a3 3 0 1 0 0 .1 M20 19a3 3 0 1 0 0 .1',
  book:'M12 5C8 2 4 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-2-1-6-2-10 1z M12 5v16 M5 8h4 M15 8h4 M5 12h4 M15 12h4',
  friends:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-3a7 7 0 0 1 14 0v3z M17 4a4 4 0 0 1 0 8 M18 14c3 0 4 2 4 4v3h-3',
  flag:'M5 22V3h14l-3 5 3 5H5 M2 22h6',
  pencil:'M4 16 15 5l4 4L8 20 3 21z M15 5l2-2 4 4-2 2',
  spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  palette:'M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 0-4h-.5a1.5 1.5 0 0 1 0-3h4a4 4 0 0 0 4-4c0-4-4-7-9-7z M7 9h.1 M11 6h.1 M16 7h.1 M6 14h.1',
  crown:'M3 6l4 4 5-7 5 7 4-4-2 12H5z M5 21h14',
  report:'M3 20h18 M5 16v-5h3v5z M11 16V7h3v9z M17 16V3h3v13z',
 };
 const icon=k=>'<svg class="gh-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
 const nam=c=>c===p?giftalePlayerName(p.avatarName):c.name;
 const look=c=>c===p?playerAvatar():(c.appearance||avatarData(c.seed));
 const action=(k,label,code,{badge='',cls='',id='',hideLabel=false}={})=>'<button type="button" class="gh-action '+cls+'"'+(id?' id="'+id+'"':'')+' aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+code+'">'+icon(k)+(hideLabel?'':'<span>'+esc(label)+'</span>')+badge+'</button>';
 function campaignView(active,count=0){
  return active? action('gift','特典','starOpen()',{id:'star-home',cls:(count?' gh-reward-ready':''),badge:count?'<span class="gh-badge" aria-label="未受取'+count+'件">'+count+'</span>':''}):'<span id="star-home" hidden></span>';
 }
 function campaign(){
  const s=starState(),ready=starRewards.filter(k=>starReady(s,k)).length;
  return campaignView(s?.active!==false,ready);
 }
 function header(){
  const host=document.getElementById('giftale-home-tools');if(!host)return;
  host.hidden=true;host.replaceChildren();
 }
 const themes=['classic','abyss','stars','parchment','sakura','holy','forest','ocean','flame','frost','clockwork','dream','aurora'];
 // Use pixel backgrounds for all themes; keep saved theme keys and original assets.
 function themeArt(key){return (themes.includes(key)?key:'classic')+'-pixel'}
 function background(key){return '/media/hideouts/'+themeArt(key)+'.webp'}
 function roomBackground(key){return '/media/rooms/'+themeArt(key)+'.webp'}
 function profile(v){return '<div class="gh-profile-chip" aria-label="パーティ経験値"><span><small>パーティ Lv.<strong>'+esc(v.level)+'</strong></small><progress value="'+esc(v.xp)+'" max="'+esc(v.need)+'" aria-label="経験値"></progress><small class="gh-xp-value">EXP '+esc(v.xp)+' / '+esc(v.need)+'</small></span></div>'}
 function party(v){const members=v.members.slice(),li=members.findIndex(m=>m.leader);if(li>=0){const leader=members.splice(li,1)[0];members.splice(Math.floor((v.members.length-1)/2),0,leader)}return '<div class="gh-party-scene" data-count="'+v.members.length+'" aria-label="旅の仲間">'+members.map(m=>'<button type="button" class="gh-scene-member'+(m.leader?' leader':'')+'" onclick="giftaleHome.openMember('+m.index+')" aria-label="'+esc(m.name)+'の仲間画面">'+m.avatar+'<span>'+esc(m.name)+'</span>'+(m.leader?'<b aria-label="リーダー">♛</b>':'')+'</button>').join('')+'</div>'}
 function markup(v){
  const mail=v.mail===false?'':action('mail','お知らせ',"storeOpen('inbox')",{id:'giftale-personal-notice',badge:v.mailBadge||''});
  const reward=v.campaign===undefined?'':v.campaign;
  const rune=v.rune?action('spark','魔法陣特典','arcaneOpen()',{cls:'gh-reward-ready',badge:'<span class="gh-badge">!</span>'}):'';
  const record=v.record===false?'':action('report','冒険の記録','giftaleDetailAnalysis.open()',{cls:'da-home-button'});
  const guild=v.guild?action('flag','ギルド','giftaleGuildRanking.open()',{cls:'home-guild-ranking'}):action('flag','ギルド 🔒',"giftaleHome.locked('ギルド','冒険を進めると利用できるようになります。')");
  const friend=v.friend?action('friends','フレンド','friendOpen()',{badge:v.friendBadge}):action('friends','フレンド 🔒',"giftaleHome.locked('フレンド','冒険を進めると利用できるようになります。')");
  return '<section class="gh-home gh-hideout" aria-label="ホーム" style="--gh-bg:url('+background(v.theme)+')">'+
   '<div class="gh-hud">'+profile(v)+rune+'</div>'+
   '<div class="gh-stage"><div class="gh-side left">'+mail+reward+action('book','図鑑','giftaleCollectionOpen()')+action('palette','背景変更',"go('themes')")+'</div>'+
   '<div class="gh-side right">'+record+guild+friend+action('gear','設定','giftaleHome.settings()')+'</div>'+
   party(v)+'</div>'+
   '<div class="gh-adventure"><div class="gh-next-chapter">'+esc(v.finished?'ストーリークリア':v.next?.chapter||'冒険を続けよう')+'</div>'+
   '<div class="home-actions gh-explore"><button type="button" class="home-primary" onclick="giftaleHome.explore()"><strong>'+esc(v.finished?'共闘の塔へ':v.next?.name?v.next.name+'へ':'探索へ出発')+'</strong></button></div>'+
   '<small>ストーリー '+v.clears+'/'+v.total+'</small>'+
   '<div class="gh-progress" aria-label="ストーリー '+v.clears+'/'+v.total+'">'+Array.from({length:v.total},(_,i)=>'<i class="'+(i<v.clears?'done':'')+'"></i>').join('')+'</div></div></section>';
 }
 function memberMarkup(v){
  const selected=v.members.find(m=>m.selected),locked=v.index>=0&&!v.equipAllowed;
  const tabs='<div class="gm-tabs" data-count="'+v.members.length+'" aria-label="表示する仲間">'+v.members.map(m=>'<button type="button" class="'+(m.selected?'current':'')+'" onclick="giftaleHome.selectMember('+m.index+')" aria-pressed="'+m.selected+'" title="'+esc(m.name)+'">'+m.avatar+'<span>'+esc(m.name)+'</span>'+(m.leader?'<small aria-label="リーダー">♛</small>':'')+'</button>').join('')+'</div>';
  const elements=v.elements.map(a=>'<span>'+a.icon+esc(a.name)+'</span>').join('<b> × </b>');
  const control=(k,label,code,opts={})=>action(k,label,code,{...opts,cls:'gm-tool '+(opts.cls||'')});
  const left=control('shirt','着せ替え',v.index<0?'playerAppearanceEdit()':'companionAppearanceOpen('+v.index+')')+
   (v.titleAllowed?control('honor','称号を選ぶ','titleOpen('+v.index+')'):'')+
   control('share','冒険者カード','giftaleProfileShare()');
  const leader=v.members.length>1?(selected?.leader?'<div class="gm-tool gm-leader-current" aria-label="リーダー設定中">'+icon('crown')+'<span>リーダー<br>設定中</span></div>':control('crown','リーダー変更'+(v.index>=0&&!v.paid?' 🔒':''),'leaderPickerAction()')):'';
  const right=leader+(v.record?control('report','冒険の記録','giftaleDetailAnalysis.open()'):'')+
   (v.talent?control('spark','得意な魔法','giftaleHome.talents()'):'');
  return '<section class="gm-hub" aria-label="仲間" style="--gm-bg:url('+roomBackground(v.theme)+')"><header class="gm-title"><h2>仲間</h2></header>'+tabs+
   '<div class="gm-stage"><div class="gm-rail">'+left+'</div><div class="gm-character"><div class="gm-portrait">'+v.avatar+'</div></div><div class="gm-rail">'+right+'</div></div>'+
   '<div class="gm-identity"><div class="gm-identity-line"><small title="'+esc(v.title||'')+'">'+esc(v.title||'')+'</small><div class="gm-name-row"><h2 title="'+esc(v.name)+'">'+esc(v.name)+'</h2>'+(v.rename?action('pencil','名前を変更','playerNameEdit()',{cls:'gm-rename',hideLabel:true}):'')+'</div></div><div class="gm-elements">'+elements+'</div></div>'+
   '<div class="gm-stats">'+[['HP',v.hp],['MP',v.mp],['魔力',v.power],['防御',v.defense]].map(([k,n])=>'<div><small>'+k+'</small><strong>'+esc(n)+'</strong></div>').join('')+'</div>'+
   '<button type="button" class="gm-main" data-workshop-nav-magic onclick="giftaleHome.magic()">'+icon('book')+'<span><strong>魔法書(装備変更・改良)</strong><small>装備中 '+esc(v.deckCount??0)+'/6 ・ 習得 '+esc(v.spellCount??0)+'種'+(locked?' ・ 編集 🔒':'')+'</small></span><b aria-hidden="true">›</b></button></section>';
 }
 function explore(){
  const finished=!!p.records?.[dungeonIds[endgameStoryCount-1]];
  endgameTab=finished&&!endgameTabLocked('party')?'party':'story';
  return go('dungeon');
 }
 function membersPage(){
  // Recruitment is a story screen; never replace the candidate-selection step.
  if(pendingRecruit()&&recruitChapter===pendingRecruit())return giftaleRecruitmentPage();
  const c=mainCompanion(),shown=c?companionBuild(c.seed,p.level):p;
  return memberMarkup(model(shown))+(pendingRecruit()?giftaleRecruitmentPage():'');
 }
 function navBook(){
  if(giftaleWorkshopNeedsNav(p))return go('dex');
  if(renewalWorkshopRequired(p))return go('book');
  return go('dex');
 }
 async function openMember(i){
  if(giftaleWorkshopNeedsNav(p))return go('dex');
  if(renewalWorkshopRequired(p))return go('book');
  await go('dex');if(screen==='dex'&&homeCharacterSwitchUnlocked()&&i!==((mainCompanion()?roster().indexOf(mainCompanion()):-1)))setMainCompanion(i);
 }
 function selectMember(i){if(screen==='dex')setMainCompanion(i)}
 function magic(){
  if(screen!=='dex')return;
  if(giftaleWorkshopNeedsNav(p))return go('book');
  const c=mainCompanion();if(c)companionManageMagic(roster().indexOf(c));else go('book');
 }
 function profileDialog(){return giftaleProfileShare()}
 function locked(label,message){modal(label,'<p>'+esc(message)+'</p>')}
 function model(shown){
  const member=mainCompanion(),c=member||p,index=member?roster().indexOf(member):-1;
  const state=shown.learning||p.learning,known=new Set(state?.spells?.map(s=>s.core)||[]);
  const elements=(state?.active||[]).filter(x=>known.has(x)).map(id=>learningAttributes.find(a=>a.id===id)).filter(Boolean).slice(0,2).map(a=>({name:a.name,icon:giftaleIcons.icon(a.id)}));
  const talent=!!giftaleCharacterTalents(member);
  return {name:nam(c),index,avatar:avatarSVG(look(c)),title:titleName(c),level:p.level,leader:leaderPickerMarkup(),
   elements,talent,members:[p,...roster()].map((x,i)=>({index:i-1,name:nam(x),avatar:avatarSVG(look(x)),selected:x===c,leader:x===selectedLeader()})),
   titleAllowed:index<0||companionTitleManagementUnlocked(),rename:index<0&&!p.nameChangedOnce,
   hp:shown.hp,mp:shown.mp,power:shown.power,defense:shown.defense,xp:p.xp,need:need(),
   friend:friendListEnabled()&&friendChapterUnlocked(),friendBadge:storeBadge(storeSummary?.friends||0,'giftale-friend-badge'),guild:!!giftaleGuildRanking.entry(),
   theme:giftaleTheme('world'),mail:storeEnabled(),mailBadge:storeBadge(v2InboxUnread(),'giftale-mail-badge'),campaign:campaign(),
   rune:typeof arcanePending==='function'&&arcanePending()&&arcaneHomeReady(),record:typeof giftaleDetailAnalysis!=='undefined'&&giftaleDetailAnalysis.enabled(),
   deckCount:shown.learningDeck?.length||0,spellCount:state?.spells?.length||0,paid:storeMembershipActive(),equipAllowed:index<0||giftaleCanEquip(c),
   finished:!!p.records?.[dungeonIds[endgameStoryCount-1]],next:nextStory(),clears:dungeonIds.slice(0,endgameStoryCount).filter(id=>p.records[id]).length,total:endgameStoryCount};
 }
 function nextStory(){
  const n=dungeonIds.slice(0,endgameStoryCount).findIndex(id=>!p.records?.[id]);
  if(p.records?.[dungeonIds[endgameStoryCount-1]]||n<0)return {chapter:'ストーリークリア',name:'共闘の塔'};
  const ch=Math.floor(n/3);
  return {chapter:'第'+(ch+1)+'章：'+(chapterTitles[ch]||''),name:D[n]?.[0]||'次のダンジョン'};
 }
 function mount(){
  if(screen!=='home')return;
  const canvas=document.querySelector('.gh-landscape');if(canvas&&typeof giftaleHorizon==='function')giftaleHorizon(canvas,false);
 }
 function modal(label,content){
  if(!['home','dex'].includes(screen)||document.querySelector('dialog[open]'))return;
  const d=document.createElement('dialog');d.className='guide-dialog gh-menu-dialog';d.setAttribute('aria-label',label);
  d.innerHTML='<header><h2>'+esc(label)+'</h2><button class="gh-close" type="button" aria-label="閉じる" onclick="this.closest(\'dialog\').close()">×</button></header><div class="gh-menu-content">'+content+'</div>';
  d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;
 }
 function closeThen(fn){
  const d=document.querySelector('.gh-menu-dialog[open]');if(d)d.close();fn();
 }
 function settings(){
  const row=(label,desc,handler)=>'<button type="button" class="gh-menu-row" onclick="giftaleHome.closeThen(()=>'+handler+')"><span><strong>'+label+'</strong>'+(desc?'<small>'+esc(desc)+'</small>':'')+'</span><span aria-hidden="true">›</span></button>';
  const actions=row('アカウント連携',giftaleLinkHomeLabel(),'giftaleAccountDialog()')+row('音量設定','BGM・効果音','giftaleAudio.open()')+
   (helpText.home?row('操作・仕組み','','openHelp()'):'')+row('不具合報告・要望','','giftaleFeedbackOpen()')+
   (typeof pioneerHomeCard==='function'&&giftaleBetaProduction()?row('βテスター特典','','pioneerOpen()'):'')+
   (typeof v2DevOrigin!=='undefined'&&v2DevOrigin?row('開発用リセット','検証用セーブの切り替え','v2DevResetDialog()'):'')+
   (MVP_DEBUG?row('開発者メニュー','','go(\'debug\')'):'')+
   (!MVP_DEBUG&&['develop.rpg-7gh.pages.dev','develop.giftale.games'].includes(location.hostname)?row('開発者権限を再確認','','giftaleRetryDeveloperAccess()'):'');
  const extra=giftaleAwakeEntry()+giftaleOfficialXHome()+pioneerMugenHome()+v2AnalyticsLinks()+
   '<a class="gh-menu-link" href="./privacy.html" target="_blank" rel="noopener">プライバシーポリシー</a>'+
   (!giftaleProduction&&giftaleEngagement.enabled()?'<a class="gh-menu-link" href="./engagement-studio.html" target="_blank" rel="noopener">再訪・課金導線スタジオ</a><a class="gh-menu-link" href="./home-layout-check.html" target="_blank" rel="noopener">ホーム画面確認</a>':'');
  const d=modal('設定',actions+'<div class="gh-menu-extra">'+extra+'</div>');
  if(d){giftaleOfficialXWatch();d.addEventListener('click',e=>{if(e.target.closest('.aw-entry[onclick]'))d.close()},true)}
 }
 function talents(){
  const member=mainCompanion(),index=member?roster().indexOf(member):-1,build=member?companionBuild(member.seed,p.level):p;
  const d=modal('得意な魔法',giftaleTalentPanel(build.learning,{heading:false,hero:!member,ownerIndex:index,deck:build.learningDeck}));
  if(d)d.addEventListener('click',e=>{if(e.target.closest('button[data-spell]'))d.close()},true);
 }
 return {markup,model,header,explore,campaign,campaignView,mount,settings,talents,closeThen,action,icon,background,roomBackground,membersPage,memberMarkup,navBook,openMember,selectMember,magic,profile:profileDialog,locked};
})();
