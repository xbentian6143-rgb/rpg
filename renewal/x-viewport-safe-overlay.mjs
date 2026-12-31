import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Viewport baseline mismatch: '+a.slice(0,120));return s.replace(a,()=>b)};
const scoped='html[data-giftale-x-browser]:where([data-giftale-x-confirmed],:has(body:is([data-screen=intro],[data-screen=battle],[data-early-layout]:is([data-screen=story],[data-screen=book],[data-screen=lab],[data-screen=dungeon]))))';
export function applyXViewportSafe(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const source=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
 let ga=read('core/ga4-browser-20261227-v1.js');
 ga=once(ga,'let loaded=false,seen=new Set();',`let loaded=false,seen=new Set(),seenViewport=new Set();
function viewportContext(){try{return typeof giftaleXBrowser==='undefined'?{browser_context:'unknown'}:giftaleXBrowser.telemetry()}catch{return {browser_context:'unknown'}}}`);
 const old="browser_context:typeof giftaleXBrowser==='undefined'?'unknown':giftaleXBrowser.browserContext(),";
 if(ga.split(old).length!==3)throw Error('GA context baseline mismatch');
 ga=ga.replaceAll(old,'...viewportContext(),');
 ga=once(ga,'window.giftaleGAMark=function(stage){',`window.giftaleGAViewportEvent=function(step,visibility){
 try{
  if(!['story','heartbeat','play','revealed','result'].includes(step)||!['in_safe_viewport','outside_safe_viewport','unknown'].includes(visibility)||!start())return false;
  const ctx=viewportContext(),key=[step,visibility,ctx.layout_reason,ctx.safe_height_band].join(':');
  if(seenViewport.has(key))return true;
  tag()('event','tutorial_viewport_check',{...ctx,game_edition:'v2',tutorial_step:'awakening_'+step,button_visibility:visibility,page_location:pageLocation(),page_referrer:referrer(),page_title:'Giftale'});
  seenViewport.add(key);return true;
 }catch{return false}
};
window.giftaleGAMark=function(stage){`);
 let awake=read('ui/awake-journey.js');
 awake=once(awake,"  again.hidden=!alt;again.textContent=alt||'';again.onclick=other||null;",`  again.hidden=!alt;again.textContent=alt||'';again.onclick=other||null;
  if(body.boss&&!body.replay&&typeof giftaleXBrowser!=='undefined'){
   const viewportStep=({'次へ':'story','鼓動に耳を澄ます':'heartbeat','演出をスキップ':'play','魔法を確かめる':'revealed','新しい魔法で道を開く':'result','新しい魔法で戦う':'result'})[label];
   if(viewportStep)giftaleXBrowser.checkAwakening(d,next,viewportStep);
  }`);
 if(awake.split('魔法を確かめる').length!==4)throw Error('Unexpected awakening CTA baseline');
 awake=awake.replaceAll('魔法を確かめる','新習得した魔法を確認する');
 awake=once(awake,"discovery.append(name+'に目覚めた');","discovery.append(name+'属性に目覚めた');");
 const mappings=[
 ['ui/x-browser-guide-20261227-v1.js','ui/x-browser-guide-20261227-v2.js',source('x-viewport-safe-guide.js')],
 ['ui/x-browser-guide-20261227-v1.css','ui/x-browser-guide-20261227-v2.css',read('ui/x-browser-guide-20261227-v1.css').replaceAll('html[data-giftale-x-browser]',scoped)],
 ['ui/early-x-layout-20261227-v1.css','ui/early-x-layout-20261227-v2.css',read('ui/early-x-layout-20261227-v1.css').replaceAll('html[data-giftale-x-browser]',scoped)],
 ['core/ga4-browser-20261227-v1.js','core/ga4-viewport-20261227-v1.js',ga],
 ['ui/awake-journey.js','ui/awake-journey-viewport-20261227-v1.js',awake]];
 for(const [,dest,code] of mappings)put(dest,code);
 const css='ui/x-viewport-safe-20261227-v1.css';put(css,source('x-viewport-safe.css'));
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let html=read(file);
  for(const [src,dest,code] of mappings){
   const re=new RegExp('(?:src|href)="'+src.replaceAll('.','\\.')+'\\?v=[a-f0-9]+"','g');
   const matches=html.match(re);if(matches?.length!==1)throw Error('Viewport asset mismatch: '+file+' '+src);
   html=once(html,matches[0],matches[0].slice(0,matches[0].indexOf('"')+1)+dest+'?v='+hash(code).slice(0,12)+'"');
  }
  const links=html.match(/<link rel="stylesheet" href="ui\/battle-awakening-viewport-20261227-v1\.css\?v=[a-f0-9]+">/g);
  if(links?.length!==1)throw Error('Viewport CSS ordering mismatch');
  html=once(html,links[0],links[0]+'<link rel="stylesheet" href="'+css+'?v='+hash(read(css)).slice(0,12)+'">');
  if(!version)version=hash(html).slice(0,16);
  html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
  put(file,html);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
