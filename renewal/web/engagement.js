/* Giftale release engagement. */
const giftaleEngagement = (() => {
  'use strict';
  const DEV = 'https://giftale-v2-check.poeticanvil18.chatgpt.site';
  const day = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
  const interval = 20 * 60 * 1000;
  const returnGap = 60 * 60 * 1000;
  const options = {
    return: { label:'翌日以降の再訪', title:'おかえりなさい、{name}！', copy:'あなたの冒険の続きが待っています。今日も、自分の才能を探求する旅へ。', icon:'media/nav-dungeon.png', action:'探索へ', close:'閉じる' },
    shortcut: { label:'第1章クリア後・ホーム', title:'ブックマークしておきましょう！', copy:'お使いのブラウザでブックマークするとすぐにアクセスできます！', icon:'media/pwa-192.png', action:'閉じる' },
    outfit: { label:'3人目の冒険者が参加した後', title:'仲間との旅を、あなたらしく。', copy:'三人での冒険が始まりました。主人公や仲間の衣装を変えて、自分だけの冒険者パーティを楽しめます。', icon:'media/nav-shop.png', action:'ショップで衣装を見にいく',close:'今はしない' },
    membership: { label:'4-3クリア後', title:'お気に入りの仲間と、もっと自由な冒険を。', copy:'育てた仲間をリーダーに。主人公を外した編成で、ソロ探索や共闘にも挑戦できます。', icon:'media/ticket-series.png', action:'月額パスの詳細を見る',close:'今はしない' },
    shopIntro: {label:'ショップ初来訪時', title:'ショップへようこそ！', copy:'装備は見た目にしか影響しません。強さとは関係ありません。',icon:'media/nav-shop.png',action:'閉じる'}
  };
  // No real-game initialization or persistence from the standalone studio.
  const enabled = () => location.origin === 'https://giftale.games' && typeof giftaleProduction !== 'undefined' && giftaleProduction && !giftaleReading;
  const escText = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state = a => {
    if(!a.engagementV1){
      const seen={};
      // Existing adventures must not receive a backlog of onboarding prompts.
      if(p.records?.['flame-ruins'])seen.bookmark=true;
      if(p.records?.['union-sanctuary']||(typeof roster==='function'&&roster().length>=2))seen.outfitParty=true;
      if(p.records?.['forgotten-palace'])seen.shopIntro=true;
      a.engagementV1={seen,lastPromptAt:0,returnDay:''};
    }
    return a.engagementV1;
  };
  function returnEligible(last,now=Date.now()){
    return Number.isFinite(last)&&last>0&&now-last>=returnGap&&day(last)<day(now);
  }
  function choose({records={},companions=0,memberActive=false,memberKnown=true,seen={},lastPromptAt=0,now=Date.now(),returnPending=false,returnDay='',today=day(now),standalone=false,screen='dungeon'}) {
    if(screen==='shop')return seen.shopIntro?null:'shopIntro';
    if (returnPending && returnDay!==today && records['grass-cave']) return 'return';
    // Milestone prompts wait for existing story/guide queues, not a time delay.
    if (records['forgotten-palace'] && companions>=2 && memberKnown && !memberActive && !seen.membershipChapter4) return 'membership';
    if (screen==='home'&&records['flame-ruins'] && !standalone && !seen.bookmark) return 'shortcut';
    if (companions>=2 && !seen.outfitParty) return 'outfit';
    return null;
  }
  const seenKey=kind=>({membership:'membershipChapter4',outfit:'outfitParty',shortcut:'bookmark'})[kind]||kind;
  function markup(kind,context={}) {
    const o=options[kind];if(!o)return '';
    const title=escText(o.title.replace('{name}',context.name||'冒険者'));
    const action=kind==='return'&&context.finished?'共闘の塔へ':o.action;
    const next=kind==='return'&&context.next?'<div class="engagement-next"><small>次の目標</small><strong>'+escText(context.next)+'</strong><span>Lv.'+escText(context.level||1)+' の冒険者</span></div>':'';
    const body=kind==='membership'?'<div class="engagement-price"><span>月額</span> <strong>500円</strong></div><ul class="engagement-perks"><li>リーダー切り替え</li><li>毎月1枚の衣装シリーズ交換チケット</li><li>対象のゲームテーマを自由に利用</li></ul><small class="engagement-note">能力値や魔法の強さは変わりません。</small>':kind==='outfit'?'<p class="engagement-note">衣装は試着してから選べます。能力値は変わりません。</p>':'';
    return '<img class="engagement-icon" src="'+o.icon+'" alt="" width="64" height="64"><h2 id="engagement-title">'+title+'</h2><p class="engagement-copy">'+escText(o.copy)+'</p>'+next+body+
      '<div class="engagement-actions"><button type="button" class="engagement-primary" data-primary>'+action+'</button>'+(o.close?'<button type="button" class="engagement-dismiss" data-dismiss>'+o.close+'</button>':'')+'</div>';
  }
  function show(kind,context={},onEvent=()=>{},onAction=()=>{}) {
    if(!options[kind]||document.querySelector('.engagement-dialog[open]'))return false;
    const d=document.createElement('dialog');d.className='engagement-dialog';d.setAttribute('aria-labelledby','engagement-title');
    d.innerHTML=markup(kind,context);
    let outcome='dismiss';
    if(d.querySelector('[data-dismiss]'))d.querySelector('[data-dismiss]').onclick=()=>d.close();
    d.querySelector('[data-primary]').onclick=()=>{
      outcome='click';onEvent('click');
      d.close();onAction(kind);
    };
    d.addEventListener('close',()=>{if(outcome==='dismiss')onEvent('dismiss');d.remove()},{once:true});
    document.body.append(d);
    try{d.showModal()}catch{d.remove();return false}
    onEvent('view');return true;
  }
  // Shared campaign components. No entitlement is awarded by this presentation layer.
  function campaignHomeCard(count,iconMarkup='✉'){
    const n=Math.max(0,Math.floor(Number(count)||0));
    if(!n)return '';
    return '<button type="button" class="star-home star-home-ready engagement-campaign-home" id="star-home" onclick="starOpen()"><span class="engagement-campaign-icon" aria-hidden="true">'+iconMarkup+'</span><span><b>リリースキャンペーン</b><span class="engagement-campaign-count">未受け取り'+n+'件</span></span><span class="star-arrow" aria-hidden="true">›</span></button>';
  }
  let timer=null,shopGuide=null;
  function noteVisit(a,today=day(),now=Date.now()){
    if(!enabled()||!a)return;
    const s=state(a);
    if(returnEligible(s.lastActiveAt,now)&&s.returnDay!==today)s.pendingReturnDay=today;
    if(s.pendingReturnDay&&s.pendingReturnDay!==today)delete s.pendingReturnDay;
    noteActivity(a,now);
    schedule();
  }
  function noteActivity(a,now=Date.now()){
    if(!enabled()||!a)return;
    const s=state(a);
    s.lastActiveAt=Math.max(Number(s.lastActiveAt)||0,now);
  }
  // Non-blocking guide: the marked control is the actual navigation button.
  function shopGuideMarkup(){return '<strong>ショップはこちら</strong><p>「ショップ」を押して、衣装を見にいきましょう！</p><button type="button" data-shop-guide-close>閉じる</button>'}
  function clearShopGuide(){
    if(!shopGuide)return;
    shopGuide.cleanup();shopGuide=null;
  }
  function startShopGuide(root=document,navSelector='#nav [data-engagement-nav-shop]',onNavigate=()=>{}){
    clearShopGuide();
    const bubble=document.createElement('aside');bubble.className='engagement-shop-guide';bubble.innerHTML=shopGuideMarkup();bubble.setAttribute('role','status');
    document.body.append(bubble);
    let target=null;
    function position(){
      const current=root.querySelector(navSelector);
      if(!current||current.disabled){clearShopGuide();return}
      if(current!==target){target?.classList.remove('engagement-shop-highlight');target=current;target.classList.add('engagement-shop-highlight')}
      const r=target.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
      bubble.style.left=Math.max(8,Math.min(w-bubble.offsetWidth-8,r.left+r.width/2-bubble.offsetWidth/2))+'px';
      bubble.style.top=Math.max(8,Math.min(h-bubble.offsetHeight-8,r.top>bubble.offsetHeight+16?r.top-bubble.offsetHeight-10:r.bottom+10))+'px';
    }
    function click(e){if(e.target.closest(navSelector)){clearShopGuide();onNavigate()}else if(e.target.closest('#nav button'))clearShopGuide()}
    bubble.querySelector('[data-shop-guide-close]').onclick=clearShopGuide;
    root.addEventListener('click',click,true);window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
    shopGuide={position,cleanup(){target?.classList.remove('engagement-shop-highlight');bubble.remove();root.removeEventListener('click',click,true);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true)}};
    position();return !!shopGuide;
  }
  function workshopHint(){return enabled()&&p.workshopNextHintV1&&!p.records?.['pack-forest']}
  function workshopMove(){if(!enabled()||!p.tutorialCompleteV2||p.records?.['pack-forest'])return; p.workshopNextHintV1=true;endgameTab='story';go('dungeon');save();}
  function workshopHintMarkup(){return '<p class="engagement-workshop-hint">改良した魔法を試してみましょう！</p>'}
  function track(key){
    if(!enabled()||!accountSave||giftaleRestorePending()||giftaleResetting||giftalePlayPaused||giftaleCloudConflict)return;
    const a=accountSave.analyticsV1??={milestones:{},runs:{},tutorial:{},screens:{}};
    const e=a.engagementV1??={};e[key]=(e[key]||0)+1;save();
  }
  function target(){
    if(p.records?.['world-tree'])return '無限の塔・共闘';
    const index=dungeonIds.slice(0,endgameStoryCount).findIndex(id=>!p.records?.[id]);
    return index<0?'無限の塔・共闘':(Math.floor(index/3)+1)+'-'+(index%3+1)+' '+D[index][0];
  }
  function safe(){
    return enabled()&&['home','dungeon','shop'].includes(screen)&&p.giftaleIntro==='done'&&(screen==='shop'||p.records?.['grass-cave'])&&!renewalWorkshopRequired(p)&&!giftaleWorkshopNeedsNav(p)&&!giftaleRestorePending()&&!giftaleResetting&&!giftalePlayPaused&&!giftaleCloudConflict&&!giftaleFlowActive&&!guideOpen&&!guideQueue.length&&!storeBusy&&!friendBusy&&!p.returnMap?.pending&&!p.returnMap?.result&&!p.returnMap?.memory&&!shopGuide&&!document.querySelector('dialog[open]')&&document.visibilityState==='visible';
  }
  function check(){
    if(!safe())return;
    const a=accountSave, s=state(a), now=Date.now(), today=day(now);
    const kind=choose({records:p.records,companions:roster().length,memberActive:storeMembershipActive(),memberKnown:(giftaleLinkKnownState==='guest'&&giftaleLinkKnownUser===giftaleCloudUser)||(storeOwner===giftaleCloudUser&&!!storeSummary?.membership),seen:s.seen||{},lastPromptAt:s.lastPromptAt||0,now,returnPending:s.pendingReturnDay===today,returnDay:s.returnDay,screen,standalone:navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches});
    if(!kind)return;
    show(kind,{name:p.avatarName,level:p.level,next:target(),finished:!!p.records?.['world-tree']},event=>{
      if(a!==accountSave)return;
      if(event==='view'){
        const x=state(a);x.seen??={};x.lastPromptAt=now;
        if(kind==='return'){x.returnDay=today;delete x.pendingReturnDay}else x.seen[seenKey(kind)]=true;
      }
      track(kind+'_'+event);
    },action=>{
      if(a!==accountSave)return;
      if(action==='return'){endgameTab=p.records?.['world-tree']?'party':'story';go('dungeon')}
      else if(action==='outfit')startShopGuide(document,'#nav [data-engagement-nav-shop]',()=>track('outfit_nav_click'));
      else if(action==='membership')void storeOpen('shop','membership');
    });
  }
  function schedule(){
    if(!enabled())return;
    if(shopGuide){if(!['home','dungeon'].includes(screen)||document.querySelector('dialog[open]'))clearShopGuide();else shopGuide.position()}
    clearTimeout(timer);timer=setTimeout(()=>{timer=null;check()},350);
  }
  function homeTarget(){return enabled()&&p.records?.['grass-cave']?'<small class="engagement-home-target">次の目標：'+escText(target())+'</small>':''}
  if(typeof document!=='undefined'){document.addEventListener('close',()=>schedule(),true)}
  return {options,day,choose,markup,show,noteVisit,schedule,track,homeTarget,enabled,campaignHomeCard,returnEligible,noteActivity,startShopGuide,clearShopGuide,shopGuideMarkup,workshopHint,workshopMove,workshopHintMarkup};
})();
