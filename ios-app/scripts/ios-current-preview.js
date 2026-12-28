// Applied only to the latest-release offline iPhone bundle. Never ship to Web.
(() => {
  'use strict';
  const deny=()=>alert('iPhone検証版では外部サイト・決済・アカウント連携を利用できません。');
  window.open=()=>{deny();return null};
  document.addEventListener('click',event=>{
    const a=event.target.closest?.('a[href]');if(!a)return;
    let u;try{u=new URL(a.href,location.href)}catch{return}
    if(u.protocol!==location.protocol||u.hostname!==location.hostname||u.port!==location.port){event.preventDefault();event.stopImmediatePropagation();deny()}
  },true);
  document.addEventListener('submit',event=>{event.preventDefault();event.stopImmediatePropagation();deny()},true);
  // Never leave a preview with active payment return or OAuth query/hash data.
  if(location.search||location.hash)history.replaceState(null,'',location.pathname);
})();
