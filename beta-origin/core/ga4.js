// Optional, first-party consent control for GA4. No GA requests on development hosts.
(function(){
'use strict';
const ID='G-YKP92GH191',KEY='giftale-ga4-consent-v1',PROD=location.hostname==='giftale.games',PREVIEW=location.hostname==='develop.rpg-7gh.pages.dev';
const allowed=new Set(['game_start','character_start','initial_draw','tutorial_start','tutorial_complete','tutorial_loss','dungeon_attempt','dungeon_clear','dungeon_defeat','dungeon_retreat','spell_equip','spell_tune','story_clear','official_x_home_view','official_x_home_click','official_x_chapter1_view','official_x_chapter1_click','official_x_story_view','official_x_story_click']);
let loaded=false,seen=new Set();
function choice(){try{return localStorage.getItem(KEY)}catch{return null}}
function safeUrl(){try{const u=new URL(location.href);return !u.hash&&![...u.searchParams.keys()].some(k=>/^(code|state|access_token|refresh_token|id_token|token|email|error|error_description)$/i.test(k))}catch{return false}}
function pageLocation(){const u=new URL(location.origin+location.pathname);const src=new URL(location.href);for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id']){const v=src.searchParams.get(k);if(v&&/^[A-Za-z0-9_-]{1,64}$/.test(v))u.searchParams.set(k,v)}return u.href}
function referrer(){try{const u=new URL(document.referrer);return /^https?:$/.test(u.protocol)?u.origin+'/':''}catch{return ''}}
function tag(){window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};return window.gtag}
function start(){
 if(!PROD||choice()!=='yes'||!safeUrl())return false;
 if(loaded){window['ga-disable-'+ID]=false;return true}
 try{
  window['ga-disable-'+ID]=false;
  const g=tag();
  g('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  g('consent','update',{analytics_storage:'granted'});
  g('js',new Date());
  const context={page_location:pageLocation(),page_referrer:referrer(),page_title:'Giftale'};
  g('set',context);
  g('config',ID,{...context,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
  const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.append(script);
  loaded=true;
  g('event','page_view',context);
  return true;
 }catch{return false}
}
function setChoice(value){
 try{localStorage.setItem(KEY,value)}catch{return}
 if(value==='yes'){if(loaded){window['ga-disable-'+ID]=false;tag()('consent','update',{analytics_storage:'granted'})}start()}
 else if(loaded){window['ga-disable-'+ID]=true;tag()('consent','update',{analytics_storage:'denied'})}
 document.getElementById('giftale-ga-preferences')?.remove();window.dispatchEvent(new Event('giftale-ga-consent-change'));
}
function preferences(){
 if(!PROD&&!PREVIEW)return;
 if(document.getElementById('giftale-ga-preferences'))return;
 const el=document.createElement('section');el.id='giftale-ga-preferences';el.setAttribute('aria-label','アクセス解析設定');
 el.style.cssText='position:fixed;bottom:max(10px, env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(92vw,440px);box-sizing:border-box;z-index:1000;background:#202936;color:#f0e4c9;border:1px solid #a99469;border-radius:12px;padding:12px;box-shadow:0 4px 20px #0006;font:14px/1.5 system-ui';
 const p=document.createElement('p');p.style.margin='0 0 8px';p.textContent='任意のアクセス解析（Google Analytics）に協力しますか？ 拒否してもゲームは遊べます。';
 const link=document.createElement('a');link.href='beta-info.html';link.target='_blank';link.rel='noopener';link.textContent='詳細';link.style.color='#e9d2a1';p.append(' ',link);el.append(p);
 const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
 for(const [value,label] of [['no','協力しない'],['yes','協力する']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='flex:1;min-height:40px;color:#35291b;background:#e8d09a;border:1px solid #b99a60;border-radius:6px';b.onclick=()=>setChoice(value);row.append(b)}
 el.append(row);document.body.append(el)
}
window.giftaleGAPreferences=preferences;
window.giftaleGAEvent=function(name,dungeon){
 try{if(!allowed.has(name)||!start())return false;const params={};if(typeof dungeon==='string'&&/^[a-z0-9-]{1,64}$/.test(dungeon))params.dungeon_id=dungeon;tag()('event',name,params);return true}catch{return false}
};
window.giftaleGAMark=function(stage){
 const name=({concept:'game_start',character_start:'character_start',tutorial_start:'tutorial_start'})[stage];
 if(name&&!seen.has(name)){seen.add(name);window.giftaleGAEvent(name)}
};
function init(){if(!PROD&&!PREVIEW||!safeUrl())return;if(choice()==='yes')start();else if(choice()!=='no')preferences()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
window.addEventListener('storage',e=>{if(e.key!==KEY)return;if(choice()==='yes'){if(loaded){window['ga-disable-'+ID]=false;tag()('consent','update',{analytics_storage:'granted'})}start()}else if(loaded){window['ga-disable-'+ID]=true;tag()('consent','update',{analytics_storage:'denied'})}});
})();
