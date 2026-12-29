/* Keep browser identification independent from the conservative mobile layout.
   Display only: no redirects, storage, auth or game-state changes. */
const giftaleXBrowser = (() => {
  'use strict';
  const mobileUA=ua=>/Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const explicitX=ua=>/(?:TwitterAndroid|Twitter(?:\s+for\s+(?:iPhone|iPad|Android))?|\bX(?:App|\/\d+))\b/i.test(ua);
  function isXSource({href='',referrer=''}={}) {
    try {
      const u=new URL(href);
      if(['x','twitter'].includes((u.searchParams.get('utm_source')||'').toLowerCase())||u.searchParams.has('twclid'))return true;
    } catch {}
    try {
      const host=new URL(referrer).hostname.toLowerCase();
      return ['t.co','x.com','www.x.com','twitter.com','www.twitter.com','mobile.twitter.com','mobile.x.com','m.x.com','m.twitter.com'].includes(host);
    } catch {return false}
  }
  function looksLikeWebview(ua) {
    return /;\s*wv\)|\bwv\b/i.test(ua)||/iPhone|iPad|iPod/i.test(ua)&&/AppleWebKit/i.test(ua)&&
      !/Safari\/|Version\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\/|DuckDuckGo|GSA\//i.test(ua);
  }
  function isXInApp({ua='',referrer='',href='',standalone=false,preview=false}={}) {
    if(preview)return true;
    if(standalone||!mobileUA(ua))return false;
    return explicitX(ua)||(isXSource({href,referrer})&&looksLikeWebview(ua));
  }
  function legacyShell(input={}) {
    if(input.preview)return true;
    if(input.standalone||!mobileUA(input.ua||''))return false;
    const ua=input.ua||'';
    if(/(?:Twitter(?:\s+for\s+(?:iPhone|iPad|Android))?|\bX(?:App|\/\d+))\b/i.test(ua))return true;
    let source=false;
    try{const u=new URL(input.href);source=u.searchParams.get('utm_source')?.toLowerCase()==='x'||u.searchParams.has('twclid')}catch{}
    try{source ||= ['t.co','x.com','www.x.com','twitter.com','www.twitter.com','mobile.twitter.com'].includes(new URL(input.referrer).hostname.toLowerCase())}catch{}
    return source&&(/Android/i.test(ua)?/;\s*wv\)|\bwv\b/i.test(ua):/iPhone|iPad|iPod/i.test(ua)&&looksLikeWebview(ua));
  }
  function classifyBrowser(input={}) {
    if(input.preview)return 'preview';
    if(isXInApp(input))return 'x_in_app';
    if(!input.standalone&&looksLikeWebview(input.ua||''))return 'unknown_webview';
    return 'other_browser';
  }
  function viewportMetrics({layoutHeight=0,innerHeight=0,visualHeight=0,offsetTop=0,scale=1,reserveX=true}={}) {
    const positive=n=>Number.isFinite(n)&&n>0;
    const layout=positive(layoutHeight)?layoutHeight:positive(innerHeight)?innerHeight:0;
    if(!layout)return null;
    const inner=positive(innerHeight)?Math.min(layout,innerHeight):layout;
    // Native X chrome can overlay the page without reporting a smaller DOM viewport.
    // Take the maximum of the measured loss and reserve, not their sum.
    const reserve=reserveX?Math.min(88,Math.max(56,Math.round(layout*.115))):0;
    const measureVisual=scale===1&&positive(visualHeight);
    const visible=measureVisual?Math.min(inner,visualHeight):inner;
    const visibleBottom=measureVisual?Math.min(layout,Math.max(0,offsetTop||0)+visible):inner;
    const observed=Math.max(0,layout-visibleBottom);
    const avoid=Math.min(Math.max(0,layout-1),Math.max(observed,reserve));
    return {avoid:Math.round(avoid),usable:Math.max(1,Math.round(Math.min(visible,layout-avoid)))};
  }
  function layoutReason(input={},usableHeight=0) {
    if(input.preview)return 'preview';
    const mobile=mobileUA(input.ua||'')||input.touchMobile===true;
    if(!input.standalone&&isXInApp(input))return 'x_in_app';
    if(!input.standalone&&mobile&&isXSource(input))return 'x_source_mobile';
    if(mobile&&input.width>0&&input.width<=899&&usableHeight>0&&usableHeight<650)return 'short_viewport';
    return 'normal';
  }
  const readInput=()=>{
    const href=location.href;
    return {ua:navigator.userAgent,href,referrer:document.referrer,
      standalone:navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches,
      preview:location.hostname!=='giftale.games'&&!!document.querySelector('meta[name="giftale-dev-build"]')&&new URL(href).searchParams.get('x_browser_preview')==='1',
      width:document.documentElement.clientWidth||window.innerWidth||0,
      touchMobile:navigator.maxTouchPoints>1&&(document.documentElement.clientWidth||window.innerWidth)<=899};
  };
  let firstInput=null,metrics=null,nonReserved=null,reason='normal';
  function browserContext(){return classifyBrowser(firstInput||readInput())}
  function heightBand(n){return !n?'unknown':n<450?'under_450':n<550?'450_549':n<650?'550_649':n<750?'650_749':'750_plus'}
  function widthBand(n){return !n?'unknown':n<360?'under_360':n<400?'360_399':n<520?'400_519':n<900?'520_899':'900_plus'}
  function telemetry(){
    const input=firstInput||readInput();
    const screen=document.body?.dataset.screen;
    const compact=reason!=='normal'&&(legacyShell(input)||!screen||screen==='intro'||screen==='battle'||(['story','book','lab','dungeon'].includes(screen)&&document.body?.hasAttribute('data-early-layout')));
    return {browser_context:browserContext(),x_source:isXSource(input)?'yes':'no',
      compact_layout:compact?'yes':'no',layout_reason:reason,
      viewport_height_band:heightBand(nonReserved?.usable),safe_height_band:heightBand(metrics?.usable),
      viewport_width_band:widthBand(document.documentElement.clientWidth||input.width)};
  }
  function checkAwakening(dialog,button,step){
    if(!dialog||!button||!['story','heartbeat','play','revealed','result'].includes(step))return;
    // Wait for the next layout/paint after the new controls are mounted.
    const afterPaint=f=>window.requestAnimationFrame?window.requestAnimationFrame(f):setTimeout(f,0);
    afterPaint(()=>afterPaint(()=>{
      if(!dialog.open||!button.isConnected||button.hidden)return;
      let status='unknown';
      try{
        const r=button.getBoundingClientRect(),v=window.visualViewport;
        const top=v?.scale===1?(v.offsetTop||0):0;
        const left=v?.scale===1?(v.offsetLeft||0):0;
        const bottom=Math.min((document.documentElement.clientHeight||window.innerHeight)-(metrics?.avoid||0),top+(v?.scale===1?v.height:window.innerHeight),dialog.getBoundingClientRect().bottom);
        const right=left+(v?.scale===1?v.width:window.innerWidth);
        if(r.width>0&&r.height>0&&Number.isFinite(bottom)&&Number.isFinite(right)){
          const inside=r.top>=top-1&&r.bottom<=bottom+1&&r.left>=left-1&&r.right<=right+1;
          const hit=inside&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          status=inside&&hit&&(hit===button||button.contains(hit))?'in_safe_viewport':'outside_safe_viewport';
        }
      }catch{}
      // GA module enforces consent and production-only; no native-sheet measurement claim.
      window.giftaleGAViewportEvent?.(step,status);
    }));
  }
  function init() {
    firstInput=readInput();
    const root=document.documentElement;
    let queued=false;
    function syncScreen(){
      const screen=document.body?.dataset.screen;
      const eligible=!screen||screen==='intro'||screen==='battle'||(['story','dungeon','book','lab'].includes(screen)&&document.body?.hasAttribute('data-early-layout'));
      if(reason!=='normal'&&(legacyShell(firstInput)||eligible))root.dataset.giftaleXBrowser='1';
      else delete root.dataset.giftaleXBrowser;
    }
    function update(){
      queued=false;
      const vv=window.visualViewport;
      const m={layoutHeight:root.clientHeight,innerHeight:window.innerHeight,visualHeight:vv?.height,offsetTop:vv?.offsetTop,scale:vv?.scale};
      nonReserved=viewportMetrics({...m,reserveX:false});
      if(!nonReserved)return;
      reason=layoutReason({...firstInput,width:root.clientWidth||window.innerWidth||0,standalone:navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches},nonReserved.usable);
      const reserveX=['preview','x_in_app','x_source_mobile'].includes(reason);
      metrics=viewportMetrics({...m,reserveX});
      syncScreen();

      // Only genuinely detected X (or explicit developer preview) retains the old
      // all-screen shell and title recommendation. UTM-only/short-height fallback
      // is restricted to onboarding and combat, not Home or checkout.
      if(legacyShell(firstInput))root.dataset.giftaleXConfirmed='1';
      else delete root.dataset.giftaleXConfirmed;
      root.dataset.giftaleLayoutReason=reason;
      root.style.setProperty('--giftale-x-avoid-bottom',metrics.avoid+'px');
      root.style.setProperty('--giftale-x-usable-height',metrics.usable+'px');
    }
    function schedule(){
      if(queued)return;
      queued=true;
      if(window.requestAnimationFrame)window.requestAnimationFrame(update);else update();
    }
    update();
    // The guide runs in <head>. Observe screen changes, not game state or storage.
    function observeScreen(){
      syncScreen();
      if(document.body&&typeof MutationObserver!=='undefined')new MutationObserver(syncScreen).observe(document.body,{attributes:true,attributeFilter:['data-screen','data-early-layout']});
    }
    if(document.body)observeScreen();else document.addEventListener?.('DOMContentLoaded',observeScreen,{once:true});
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('pageshow',schedule,{passive:true});
    window.visualViewport?.addEventListener('resize',schedule,{passive:true});
    window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  }
  if(typeof window!=='undefined'&&typeof document!=='undefined')init();
  // Keep cached game callers compatible; never open or recommend a different
  // browser just because the traffic has an X campaign parameter.
  return {isXSource,isXInApp,classifyBrowser,viewportMetrics,layoutReason,browserContext,telemetry,checkAwakening,
    active:()=>typeof document!=='undefined'&&document.documentElement.dataset.giftaleXConfirmed==='1',mountTitle:()=>false};
})();
