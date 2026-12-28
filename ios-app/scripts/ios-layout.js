// Native-only UI. No game-state, DB, account, or checkout changes.
(() => {
  'use strict';
  const root = document.documentElement;
  root.dataset.giftaleIos = '1';
  let raf=0, prevHeight=0, prevScreen='', lastStatus;
  const app=()=>document.getElementById('app');
  const bridge=()=>window.Capacitor?.Plugins?.GiftaleDeviceUI;
  const fileBase64=file=>new Promise((resolve,reject)=>{
    const r=new FileReader();r.onerror=reject;r.onload=()=>resolve(String(r.result).split(',')[1]);r.readAsDataURL(file);
  });
  window.GiftaleIOS={
    async savePhoto(file){
      if(!bridge()?.savePhoto)throw new Error('写真保存はiPhoneアプリからご利用ください。');
      const base64=await fileBase64(file);
      await bridge().savePhoto({base64});
    }
  };
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(layout)};
  // Shrink only the board when the rest of the actual battle HUD needs space.
  // Never clip actionable buttons or shrink cells based on X-browser estimates.
  function layout(){
    raf=0;const body=document.body, a=app();if(!a||!body)return;
    const screen=body.dataset.screen;
    if(screen!==prevScreen){a.scrollTop=0;prevScreen=screen;}
    const v=window.visualViewport;
    if(v&&v.scale===1&&Math.abs(v.height-prevHeight)>1){prevHeight=v.height;body.style.setProperty('--ios-height',`${v.height}px`)}
    if(screen==='battle'){
      const board=a.querySelector('.battle-board');
      if(board){const available=a.clientHeight, width=Math.max(0,a.clientWidth-22);
        const own=board.getBoundingClientRect().height;
        const style=getComputedStyle(a);
        const px=value=>parseFloat(value)||0;
        const children=[...a.children].filter(el=>el.getClientRects().length&&getComputedStyle(el).display!=='none'&&!['absolute','fixed'].includes(getComputedStyle(el).position));
        const used=children.reduce((sum,el)=>{
          const css=getComputedStyle(el);return sum+el.getBoundingClientRect().height+px(css.marginTop)+px(css.marginBottom);
        },px(style.paddingTop)+px(style.paddingBottom)+Math.max(0,children.length-1)*px(style.rowGap));
        const occupied=Math.max(0,used-own);
        const desired=Math.max(190,Math.min(width,available-occupied-4));
        const previous=parseFloat(body.style.getPropertyValue('--ios-board'));
        if(!Number.isFinite(previous)||Math.abs(desired-previous)>2)body.style.setProperty('--ios-board',`${Math.floor(desired)}px`);
      }
    } else body.style.removeProperty('--ios-board');
    const header=body.querySelector('.giftale-header');
    if(header&&bridge()?.setStatusBar){let color=getComputedStyle(screen==='intro'||screen==='battle'?body:header).backgroundColor.match(/[\d.]+/g);if(color?.length>=3){const [r,g,b]=color.map(Number);const lightText=(.2126*r+.7152*g+.0722*b)<150;if(lastStatus!==lightText){lastStatus=lightText;bridge().setStatusBar({lightText}).catch(()=>{})}}}
  }
  document.addEventListener('DOMContentLoaded',()=>{const a=app();
    new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen','data-step','data-world','hidden','open','class']});
    if(a&&typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(a);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);schedule();
  },{once:true});
})();
