import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Public campaign identifiers only, never raw URLs, click IDs, or search terms.
// The same parser is embedded in the funnel and GA4 to avoid mismatched labels.
export function parseXAttribution(search, hash='') {
 const empty={utm_source:null,utm_medium:null,utm_campaign:null,utm_content:null,utm_id:null};
 if(hash)return empty;
 const p=new URLSearchParams(search);
 const allowed=new Set(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','twclid','v']);
 if([...p.keys()].some(k=>!allowed.has(k))||[...allowed].some(k=>p.getAll(k).length>1))return empty;
 const source=(p.get('utm_source')||'').toLowerCase();
 const medium=(p.get('utm_medium')||'').toLowerCase();
 if(!['x','twitter'].includes(source)||!['cpc','paid_social','paid-social','paid','social','organic','organic_social','organic-social','referral','link'].includes(medium))return empty;
 const label=k=>{const v=p.get(k);return v&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(v)?v:null};
 const date=p.get('v');
 if(date!==null&&!/^20\d{6}$/.test(date))return empty;
 const campaign=label('utm_campaign'),explicitContent=label('utm_content'),content=explicitContent||(date?'date-'+date:null),id=label('utm_id');
 if((p.has('utm_campaign')&&!campaign)||(p.has('utm_content')&&!explicitContent)||(p.has('utm_id')&&!id)||!(campaign||content||id))return empty;
 return {utm_source:'x',utm_medium:medium,utm_campaign:campaign,utm_content:content,utm_id:id};
}
// Only a tab-scoped, consented acquisition snapshot; no URL, token or account ID.
export function readFirstTouch(storage, now=Date.now()) {
 try {
  const row=JSON.parse(storage.getItem('giftale-v2-first-touch-v1')||'null');
  if(!row||!Number.isFinite(row.at)||now-row.at<0||now-row.at>7200000)return null;
  if(!['x','google','other_search','social','campaign','other','direct'].includes(row.source))return null;
  const host=row.referrer_host;
  if(host!==null&&(typeof host!=='string'||host.length>253||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)))return null;
  const params=new URLSearchParams();
  for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_id'])if(row[k]!==null){if(typeof row[k]!=='string')return null;params.set(k,row[k])}
  const a=parseXAttribution(params.toString());
  if([...params].length&&(!a.utm_source||row.source!=='x'||Object.keys(a).some(k=>a[k]!==row[k])))return null;
  return {at:row.at,source:row.source,referrer_host:host,...a};
 }catch{return null}
}
export function writeFirstTouch(storage, entry) {
 try { if(!readFirstTouch(storage))storage.setItem('giftale-v2-first-touch-v1',JSON.stringify(entry));return true }catch{return false}
}
export function isGoogleAuthHost(host) {
 return typeof host==='string'&&/(^|\.)accounts\.google\.com$/.test(host);
}
// Small, consented first-journey checkpoints. No input values, URLs or raw DOM text.
function giftaleDetailPoint(current,step,progress,battle,ids,ui={}){
 const suffix=(x)=>['visible','below','pending'].includes(x)?':'+x:'';
 if(current==='intro'&&step==='reveal'){
  const phase=['play','result'].includes(progress?.returnMap?.lightStep)?progress.returnMap.lightStep:'story';
  return 'intro:reveal:'+phase+suffix(ui.lightButton);
 }
 if(current==='intro'&&['outside','drawing','title','concept','gender','genderConfirm'].includes(step))return 'intro:'+step;
 if(current==='battle'&&battle){
  if(battle.tutorial){
   if(battle.done)return 'battle:tutorial:finished';
   if(progress?.introGuideV1?.cast)return 'battle:tutorial:after-cast';
   const guide=battle.tutorialGuide||{};
   return 'battle:tutorial:'+(battle.phase==='move'?'move':battle.phase==='magic'?(!guide.picked?'spell':guide.aimed?'cast':'aim'):'other');
  }
  const id=ids[battle.id];
  if(['grass-cave','pack-forest','flame-ruins'].includes(id)&&Number.isInteger(battle.floor)&&battle.floor>=0&&battle.floor<=9){
   const prefix='battle:'+id+':'+(battle.floor+1);
   if(battle.done)return prefix+':finished';
   if(battle.phase==='stairs')return prefix+':stairs'+suffix(ui.stairsButton);
   if(battle.awakeMoment||battle.awakeStrike)return prefix+':awakening';
   if(['dex','log','resistance'].includes(ui.caveGuide))return prefix+':guide-'+ui.caveGuide;
   return prefix+':fight';
  }
 }
 const w=progress?.spellWorkshopV1;
 if(current==='dungeon'&&ui.resultDialog)return 'dungeon:first-result';
 if(current==='dungeon'&&ui.bookNav)return 'dungeon:book-navigation';
 if(current==='book'&&w?.viewed&&!w.tuned){
  if(!w.bookIntroSeen)return 'book:guide-'+([1,2,3].includes(w.bookIntroStep)?w.bookIntroStep+1:1)+suffix(ui.bookButton);
  return 'book:workshop-'+(['remove','equip','tune'].includes(ui.workshopStep)?ui.workshopStep:'other');
 }
 if(current==='lab'&&w?.viewed&&!w.tuned)return 'lab:first-improvement';
 return null;
}
function giftaleDetailVisibility(el){
 if(!el||el.hidden||el.disabled||el.closest('[hidden]'))return 'pending';
 const r=el.getBoundingClientRect(),view=window.visualViewport;
 const top=view?.offsetTop||0,left=view?.offsetLeft||0, height=view?.height||window.innerHeight,width=view?.width||window.innerWidth;
 return r.width>0&&r.height>0&&r.top>=top&&r.bottom<=top+height&&r.left>=left&&r.right<=left+width?'visible':'below';
}
function giftaleDetailCurrent(){
 try{
 const ui={};
 if(screen==='intro'&&introStep==='reveal'){
  const root=document.getElementById('first-light');
  const phase=p.returnMap?.lightStep;
  if(root)ui.lightButton=giftaleDetailVisibility(root.querySelector(phase==='result'?'.fl-go':'.fl-act'));
 }
 if(screen==='battle'&&b&&!b.tutorial){
  if(b.phase==='stairs')ui.stairsButton=giftaleDetailVisibility(document.querySelector('.stairs-next'));
  if(!b.busy&&!giftaleFlowActive&&b.id===0&&typeof giftaleFirstCaveGuideStep==='function')ui.caveGuide=giftaleFirstCaveGuideStep(p,b,!!document.querySelector('[data-resistance-badge]'),false);
 }
 if(screen==='dungeon'){
  ui.resultDialog=!!document.querySelector('dialog[open] [data-result-close],dialog[open] [data-result-forward]');
  ui.bookNav=!!document.getElementById('giftale-book-nav-guide');
 }
 if(screen==='book'&&p.spellWorkshopV1?.viewed&&!p.spellWorkshopV1.tuned){
  const guide=document.querySelector('.v2-book-guide');
  ui.bookButton=guide?.dataset.ready==='true'?giftaleDetailVisibility(guide.querySelector('button')||guide.parentElement.querySelector('.spell-tune')):'pending';
  if(p.spellWorkshopV1.bookIntroSeen)ui.workshopStep=giftaleWorkshopPlan()?.step;
 }
 return giftaleDetailPoint(screen,introStep,p,b,dungeonIds,ui);
 }catch{return null}
}
let giftaleDetailFrame=0;
function giftaleDetailSchedule(){
 if(giftaleDetailFrame)return;
 giftaleDetailFrame=requestAnimationFrame(()=>{giftaleDetailFrame=0;if(typeof accountSave!=='undefined'&&giftaleCloudReady)giftaleFunnelObserve()});
}

export function applyXAdAttribution(out) {
 const edit=(path,transform)=>{const f=join(out,path);writeFileSync(f,transform(readFileSync(f,'utf8')))};
 const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing expected attribution source: '+a);return s.replace(a,b)};
 const parser=[parseXAttribution,readFirstTouch,writeFirstTouch,isGoogleAuthHost].map(f=>f.toString()).join('\n');
 edit('core/funnel.js',s=>{
  s=replace(s,"if(raw==='google'||","if(isGoogleAuthHost(host)&&!raw)return 'other';\n if(raw==='google'||");
  s=replace(s,'const giftaleFunnelSourceAtEntry=giftaleFunnelSource(location.search,document.referrer);\nconst giftaleFunnelHostAtEntry=giftaleFunnelReferrerHost(document.referrer);',parser+`\nconst giftaleFunnelEntry=(()=>{const current={at:Date.now(),source:giftaleFunnelSource(location.search,document.referrer),referrer_host:giftaleFunnelReferrerHost(document.referrer),...parseXAttribution(location.search,location.hash)};try{if(giftaleHosted()&&giftaleBetaAccepted())return readFirstTouch(sessionStorage)||current}catch{}return current})();
let giftaleFunnelEntrySaved=false;\nfunction giftaleFunnelPreserveEntry(){try{if(!giftaleFunnelEntrySaved&&giftaleHosted()&&giftaleBetaAccepted())writeFirstTouch(sessionStorage,giftaleFunnelEntry)}catch{}}
function giftaleFunnelForgetEntry(){giftaleFunnelEntrySaved=true;try{const stored=readFirstTouch(sessionStorage);if(stored&&stored.at===giftaleFunnelEntry.at)sessionStorage.removeItem('giftale-v2-first-touch-v1')}catch{}}
const {at:giftaleFunnelEntryTime,source:giftaleFunnelSourceAtEntry,referrer_host:giftaleFunnelHostAtEntry,...giftaleFunnelAdAtEntry}=giftaleFunnelEntry;`);
  s=replace(s,"const point=giftaleFunnelPoint(","giftaleFunnelPreserveEntry();\n const point=giftaleFunnelPoint(");
  s=replace(s,"if(q.error)throw q.error;\n  giftaleFunnelLast=","if(q.error)throw q.error;\n  giftaleFunnelForgetEntry();\n  giftaleFunnelLast=");
  s=replace(s,'referrer_host:giftaleFunnelHostAtEntry,stages_seen:', 'referrer_host:giftaleFunnelHostAtEntry,...giftaleFunnelAdAtEntry,stages_seen:');
  const detail=[giftaleDetailPoint,giftaleDetailVisibility,giftaleDetailCurrent,giftaleDetailSchedule].map(f=>f.toString()).join('\n');
  s=replace(s,'function giftaleFunnelObserve(force=false){',detail+'\nlet giftaleDetailFrame=0,giftaleDetailAccount=null,giftaleDetailSeen=new Set();\nfunction giftaleFunnelObserve(force=false){');
  s=replace(s,"const key=point.last_stage+':'+point.stage_rank+':'+stages.join(',');","const detailStage=giftaleDetailCurrent();\n if(giftaleDetailAccount!==accountSave){giftaleDetailAccount=accountSave;giftaleDetailSeen=new Set()}\n if(detailStage&&giftaleDetailSeen.size<128)giftaleDetailSeen.add(detailStage);\n const key=point.last_stage+':'+point.stage_rank+':'+stages.join(',')+':'+(detailStage||'');");
  s=replace(s,'giftaleFunnelPending={point,key,stages,','giftaleFunnelPending={point,key,stages,detailStage,detailSeen:[...giftaleDetailSeen],');
  s=replace(s,'stages_seen:pending.stages,...pending.point,version','stages_seen:pending.stages,detail_stage:pending.detailStage,detail_stages_seen:pending.detailSeen,...pending.point,version');
  s+=`\n// Only the bounded guide/button checkpoint can change on scroll. The existing funnel deduplicates identical observations.\nwindow.addEventListener('scroll',giftaleDetailSchedule,{passive:true});window.addEventListener('resize',giftaleDetailSchedule,{passive:true});window.visualViewport?.addEventListener('resize',giftaleDetailSchedule,{passive:true});document.addEventListener('close',giftaleDetailSchedule,true);\n`;
  return s;
 });
 edit('game.js',s=>{
  s=replace(s,'giftaleSetAuthFlow(flow);giftaleRestoreGate();','giftaleFunnelPreserveEntry();giftaleSetAuthFlow(flow);giftaleRestoreGate();');
  s=replace(s,'giftaleAnalyticsScreen();giftaleAudio.screen','giftaleAnalyticsScreen();giftaleDetailSchedule();giftaleAudio.screen');
  s=replace(s,"guide.dataset.ready='true';","guide.dataset.ready='true';giftaleDetailSchedule();");
  s=replace(s,"target.focus({preventScroll:true});","target.focus({preventScroll:true});giftaleDetailSchedule();");
  s=replace(s,"d.showModal();d.scrollTop=0;if(title===","d.showModal();giftaleDetailSchedule();d.scrollTop=0;if(title===");
  return s;
 });
 edit('ui/first-light.js',s=>replace(s,"root.dataset.step=phase;","root.dataset.step=phase;giftaleDetailSchedule();"));
 edit('core/ga4.js',s=>{
  s=replace(s,"'utm_term','utm_id']);","'utm_term','utm_id','twclid','v']);");
  s=replace(s,"&&!u.hash&&[...u.searchParams.keys()].every(k=>allowedQuery.has(k))","&&!u.hash&&(!u.searchParams.has('v')||/^20\\d{6}$/.test(u.searchParams.get('v')))&&[...u.searchParams.keys()].every(k=>allowedQuery.has(k))");
  s=replace(s,'function pageLocation(){',parser+"\nconst firstTouch=(()=>{try{return PROD&&localStorage.getItem('giftale-v2-consent-v1')==='accepted'?readFirstTouch(sessionStorage):null}catch{return null}})();\nfunction pageLocation(){");
  s=replace(s,"const u=new URL(document.referrer);return /^https?:$/.test(u.protocol)?u.origin+'/':''","if(firstTouch)return firstTouch.referrer_host&&!isGoogleAuthHost(firstTouch.referrer_host)?'https://'+firstTouch.referrer_host+'/':'';const u=new URL(document.referrer);return /^https?:$/.test(u.protocol)&&!isGoogleAuthHost(u.hostname)?u.origin+'/':''");
  return replace(s,"return u.href}","const attribution=firstTouch||parseXAttribution(src.search,src.hash);if(attribution.utm_source){for(const [k,v] of Object.entries(attribution).filter(([k])=>k.startsWith('utm_'))){if(v!==null)u.searchParams.set(k,v);else u.searchParams.delete(k)}}return u.href}");
 });
}
