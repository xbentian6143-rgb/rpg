// Optional installation only. Never read, migrate or mutate gameplay or auth data.
(function(){
 'use strict';
 const supportedHost=['giftale.games','develop.rpg-7gh.pages.dev','develop.giftale.games','rpg-7gh.pages.dev'].includes(location.hostname);
 let pending=null,installed=false;
 const standalone=()=>navigator.standalone===true||['standalone','fullscreen','minimal-ui','window-controls-overlay'].some(mode=>window.matchMedia?.('(display-mode: '+mode+')').matches);
 const available=()=>supportedHost&&!installed&&!standalone();
 const ios=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
 function refresh(){
  document.querySelectorAll('[data-giftale-pwa-offer]').forEach(el=>{el.hidden=!available()});
  if(!available())document.getElementById('giftale-pwa-dialog')?.close();
 }
 window.addEventListener('beforeinstallprompt',e=>{if(!available())return;e.preventDefault();pending=e;refresh()});
 window.addEventListener('appinstalled',()=>{installed=true;pending=null;refresh()});
 window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change',refresh);
 function homeMarkup(){
  if(!available())return '';
  return '<div class="giftale-pwa-home" data-giftale-pwa-offer><button type="button" onclick="giftalePwaOpen()">＋ ホーム画面に追加</button></div>';
 }
 function open(linked=false){
  if(!available()||document.getElementById('giftale-pwa-dialog'))return;
  const d=document.createElement('dialog');d.id='giftale-pwa-dialog';d.className='guide-dialog giftale-pwa-dialog';
  d.setAttribute('aria-labelledby','giftale-pwa-title');
  d.innerHTML='<div class="giftale-pwa-heading"><img src="media/pwa-192.png" width="60" height="60" alt=""><div><h2 id="giftale-pwa-title">冒険を、いつでも。</h2><p>ホーム画面からすぐにGiftaleを開けます。</p></div></div>'+
   '<p class="giftale-pwa-help"></p>'+
   '<div class="giftale-pwa-notice"><strong>冒険データについて</strong><p>'+(linked?'ホーム画面版でデータが引き継がれない場合は、開始画面の「Googleでデータ引き継ぎ」から、連携済みの同じアカウントで復元してください。':'ブラウザとホーム画面版では、冒険データが別になることがあります。プレイ済みの方は、先にホームの「アカウント連携」でGoogleと連携しておくことをおすすめします。連携後、必要なら同じアカウントで引き継げます。')+'</p><p>元のブラウザのデータは、復元を確認するまで消さないでください。</p></div>'+
   '<div class="giftale-pwa-actions"><button type="button" class="primary" data-install hidden>インストール</button><button type="button" data-close autofocus>閉じる</button></div>';
  const help=d.querySelector('.giftale-pwa-help'),install=d.querySelector('[data-install]');
  function manual(){
   install.hidden=true;
   help.textContent=ios()?'Safariなどの共有メニュー →「ホーム画面に追加」→「ウェブアプリとして開く」をオン（表示される場合）→「追加」。アプリ内ブラウザの場合はSafariで開いてください。':'ブラウザのメニューから「アプリをインストール」または「ホーム画面に追加」を選んでください。項目が見つからない場合はChromeやEdgeなどの対応ブラウザで開いてください。';
  }
  if(pending){help.textContent='下のボタンからインストールできます。';install.hidden=false}else manual();
  install.onclick=async()=>{
   const event=pending;if(!event){manual();return}
   pending=null;install.disabled=true;
   try{await event.prompt();const choice=await event.userChoice;if(choice?.outcome==='accepted'){installed=true;refresh();return}}catch(e){/* Manual fallback */}
   if(d.isConnected){install.disabled=false;manual()}
  };
  d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});
  document.body.append(d);d.showModal();
 }
 window.giftalePwa={available,homeMarkup,open,refresh};
})();
