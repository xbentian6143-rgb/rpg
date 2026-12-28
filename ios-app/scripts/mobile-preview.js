// Applied only to the separately packaged preview, never to the Web release.
(() => {
  'use strict';
  const deny = () => alert('アプリ検証版では外部サイト・課金・アカウント連携を利用できません。');
  window.open = () => { deny(); return null; };
  document.addEventListener('click', event => {
    const a = event.target.closest?.('a[href]');
    if (!a) return;
    let url;
    try { url = new URL(a.href, location.href); } catch { return; }
    if (url.protocol !== location.protocol || url.hostname !== location.hostname) {
      event.preventDefault(); event.stopImmediatePropagation(); deny();
    }
  }, true);
  document.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation(); deny(); }, true);
  window.addEventListener('DOMContentLoaded', () => {
    const banner = document.createElement('div');
    banner.setAttribute('role','status');
    const platform = window.Capacitor?.getPlatform?.() || 'web';
    const name = platform === 'ios' ? 'iPhone' : platform === 'android' ? 'Android' : 'アプリ';
    banner.textContent = name + ' 検証版｜端末内保存・購入不可';
    Object.assign(banner.style, {background:'#352c22',color:'#f8dfa5',textAlign:'center',font:'bold 12px system-ui',padding:'5px',position:'relative',zIndex:'1'});
    document.body.prepend(banner);
  }, {once:true});
})();
