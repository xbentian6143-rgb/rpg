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
  // Render synchronously before the game's spotlight calculations. Retain
  // every real control and node; only their native presentation changes.
  function organizeBattle(a){
    if(document.body.dataset.screen!=='battle'||!a)return;
    const stage=a.querySelector('.battle-stage'),top=stage?.querySelector('.battle-top');
    const panel=stage?.closest('.panel');
    if(!top||!panel||a.querySelector('.ios-battle-controls'))return;
    const lower=document.createElement('section');
    lower.className='ios-battle-controls';
    lower.setAttribute('aria-label','戦闘操作');
    const guidance=document.createElement('aside');
    guidance.className='ios-battle-guidance spell-spotlight-inline';
    guidance.setAttribute('aria-hidden','true');
    guidance.hidden=true;
    top.append(guidance);
    // Move the optional lesson and event with the controls, never with the board.
    for(const lesson of [...top.querySelectorAll(':scope > .cave-resistance-overlay')])top.append(lesson);
    const actions=document.createElement('div');actions.className='ios-battle-actions';
    for(const el of [...stage.children])if(el!==top)actions.append(el);
    if(actions.childElementCount)lower.append(actions);
    for(const el of [...a.children])if(el!==panel)lower.append(el);
    a.append(lower);
    for(const prompt of [...lower.querySelectorAll("[data-spotlight-prompt]")])top.append(prompt);
  }
  window.GiftaleIOS={
    organizeBattle,
    async savePhoto(file){
      if(!bridge()?.savePhoto)throw new Error('写真保存はiPhoneアプリからご利用ください。');
      const base64=await fileBase64(file);
      await bridge().savePhoto({base64});
    }
  };
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(layout)};
  // Board size is a function of the safe viewport only, not turn state,
  // active spells, enemy count, or measured child heights.
  function layout(){
    raf=0;const body=document.body, a=app();if(!a||!body)return;
    const screen=body.dataset.screen;
    if(screen!==prevScreen){a.scrollTop=0;prevScreen=screen;}
    const v=window.visualViewport;
    if(v&&v.scale===1&&Math.abs(v.height-prevHeight)>1){prevHeight=v.height;body.style.setProperty('--ios-height',`${v.height}px`)}
    const header=body.querySelector('.giftale-header');
    if(header&&bridge()?.setStatusBar){let color=getComputedStyle(screen==='intro'||screen==='battle'?body:header).backgroundColor.match(/[\d.]+/g);if(color?.length>=3){const [r,g,b]=color.map(Number);const lightText=(.2126*r+.7152*g+.0722*b)<150;if(lastStatus!==lightText){lastStatus=lightText;bridge().setStatusBar({lightText}).catch(()=>{})}}}
  }
  document.addEventListener('DOMContentLoaded',()=>{const a=app();
    new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen','data-step','data-world','hidden','open','class']});
    if(a&&typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(a);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);schedule();
  },{once:true});
})();
