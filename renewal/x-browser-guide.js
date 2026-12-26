/* X in-app browser entry and viewport safety. No game/save/account mutations. */
const giftaleXBrowser = (() => {
  'use strict';
  const dismissKey = 'giftale-x-browser-guide-dismissed-v1'+(typeof location!=='undefined'&&/^\/x-browser-check(?:\.html)?\/?$/.test(location.pathname)?'-check':'');
  const sensitive = /^(?:access_token|refresh_token|id_token|code|state|error|error_description|token|session|session_id|payment_intent|client_secret)$/i;
  const attribution = /^(?:utm_(?:source|medium|campaign|content|term|id)|twclid|v)$/i;

  function isXInApp({ua='',referrer='',href='',standalone=false,preview=false}={}) {
    if (preview) return true;
    if (standalone) return false;
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    if (!mobile) return false;
    if (/(?:Twitter(?:\s+for\s+(?:iPhone|iPad|Android))?|\bX(?:App|\/\d))\b/i.test(ua)) return true;
    let xSource=false;
    try {
      const url=new URL(href);
      xSource=url.searchParams.get('utm_source')?.toLowerCase()==='x'||url.searchParams.has('twclid');
    } catch {}
    try {
      const host=new URL(referrer).hostname.toLowerCase();
      xSource ||= ['t.co','x.com','www.x.com','twitter.com','www.twitter.com','mobile.twitter.com'].includes(host);
    } catch {}
    if (!xSource) return false;
    // Referrer/UTM alone cannot distinguish Safari or Chrome from an in-app webview.
    if (/Android/i.test(ua)) return /;\s*wv\)|\bwv\b/i.test(ua);
    const iOS=/iPhone|iPad|iPod/i.test(ua);
    return iOS && /AppleWebKit/i.test(ua) && !/Safari\/|Version\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\/|DuckDuckGo|GSA\//i.test(ua);
  }

  function handoffUrl(href) {
    const original=new URL(href), safe=new URL(original.origin+original.pathname);
    // Preserve campaign identifiers; never copy OAuth callbacks, session or payment credentials.
    for(const [key,value] of original.searchParams) if(attribution.test(key))safe.searchParams.append(key,value);
    return safe.href;
  }
  function hasSensitiveReturn(href) {
    try {
      const url=new URL(href);
      return [...url.searchParams.keys(),...new URLSearchParams(url.hash.replace(/^#/, '')).keys()].some(key=>sensitive.test(key));
    } catch {return true;}
  }
  function chromeIntent(href) {
    const url=new URL(handoffUrl(href));
    if (url.protocol!=='https:') return '';
    return 'intent://'+url.host+url.pathname+url.search+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(url.href)+';end';
  }

  let active=false, dismissed=false, dialog=null;
  function detect(){
    const href=location.href;
    const preview=location.hostname!=='giftale.games'&&!!document.querySelector('meta[name="giftale-dev-build"]')&&new URL(href).searchParams.get('x_browser_preview')==='1';
    return isXInApp({ua:navigator.userAgent,referrer:document.referrer,href,standalone:navigator.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches,preview});
  }
  function viewport(){
    if(!active)return;
    const vv=window.visualViewport;
    const height=vv&&vv.scale===1?Math.min(window.innerHeight,vv.height):window.innerHeight;
    if(Number.isFinite(height)&&height>0)document.documentElement.style.setProperty('--giftale-x-visible-height', Math.round(height)+'px');
  }
  function init(){
    if(!detect())return;
    active=true;
    document.documentElement.dataset.giftaleXBrowser='1';
    viewport();
    window.addEventListener('resize',viewport,{passive:true});
    window.visualViewport?.addEventListener('resize',viewport,{passive:true});
  }
  function rememberDismissal(){
    dismissed=true;
    try{sessionStorage.setItem(dismissKey,'1')}catch{}
  }
  function dismissedAlready(){
    if(dismissed)return true;
    try{return sessionStorage.getItem(dismissKey)==='1'}catch{return false}
  }
  function copyLink(field,status){
    const value=field.value;
    const fallback=()=>{field.focus();field.select();try{field.setSelectionRange(0,value.length)}catch{}status.textContent='URLを選択しました。コピーしてSafariまたはChromeで開いてください。'};
    if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>{status.textContent='URLをコピーしました。SafariまたはChromeのアドレス欄に貼り付けてください。'}).catch(fallback);
    else fallback();
  }
  function mountTitle(opts={}){
    if(!active||dismissedAlready()||hasSensitiveReturn(location.href)||document.querySelector('dialog[open]')||!document.querySelector('.giftale-title'))return false;
    const started=!!opts.started, android=/Android/i.test(navigator.userAgent);
    dialog=document.createElement('dialog');dialog.className='giftale-x-browser-dialog';
    dialog.setAttribute('aria-labelledby','giftale-x-guide-title');
    dialog.innerHTML=`<div class="giftale-x-dialog-heading"><img src="media/pwa-180.png" width="48" height="48" alt=""><h2 id="giftale-x-guide-title">ブラウザで冒険を始めよう</h2></div>
      <p>快適に遊ぶため、SafariやChromeなどのブラウザでのプレイをおすすめします。</p>
      <p class="giftale-x-save-note">${started?'すでに冒険を始めている場合は、今のブラウザでGoogle連携を済ませてから移動してください。':'冒険開始後にブラウザを変えると、セーブデータが引き継がれない場合があります。'}</p>
      <button type="button" class="giftale-x-primary" data-x-open>ブラウザで開く</button>
      <div class="giftale-x-instructions" hidden>
        <p><strong>下の「⋮」メニューを開き、「ブラウザで開く」や「Safariで開く」などを選んでください。</strong></p>
        <p>項目が見つからない場合は、URLをコピーして外部ブラウザで開けます。</p>
        <input data-x-url aria-label="開くURL" readonly type="url" inputmode="url">
        <button type="button" data-x-copy>URLをコピー</button>
        ${android?'<a data-x-chrome class="giftale-x-chrome">Chromeで開く（試す）</a>':''}
        <p class="giftale-x-copy-status" role="status" aria-live="polite"></p>
      </div>
      <button type="button" class="giftale-x-continue" data-x-continue>このままプレイする</button>`;
    const field=dialog.querySelector('[data-x-url]');field.value=handoffUrl(location.href);
    const chrome=dialog.querySelector('[data-x-chrome]');
    if(chrome){const intent=chromeIntent(location.href);if(intent)chrome.href=intent;else chrome.hidden=true;}
    const opened=dialog.querySelector('[data-x-open]'), instructions=dialog.querySelector('.giftale-x-instructions');
    opened.addEventListener('click',()=>{
      instructions.hidden=false;opened.hidden=true;
      // iOS has no dependable public API to force X to open Safari. Use the real menu,
      // or the explicit copy fallback; Android offers an optional user-initiated intent.
      instructions.querySelector('p').setAttribute('tabindex','-1');
      instructions.querySelector('p').focus({preventScroll:true});
    });
    dialog.querySelector('[data-x-copy]').addEventListener('click',()=>copyLink(field,dialog.querySelector('.giftale-x-copy-status')));
    dialog.querySelector('[data-x-continue]').addEventListener('click',()=>dialog?.close());
    dialog.addEventListener('close',()=>{rememberDismissal();dialog?.remove();dialog=null;},{once:true});
    document.body.append(dialog);
    try{dialog.showModal()}catch{dialog.remove();dialog=null;return false;}
    return true;
  }
  if(typeof window!=='undefined'&&typeof document!=='undefined')init();
  return {isXInApp,handoffUrl,hasSensitiveReturn,chromeIntent,mountTitle};
})();
