import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
// Wait for effects and modal/guide interactions. Never advance a stale,
// hidden or paused battle, including a restored stair checkpoint.
export function giftaleAutoStairsReady(){
 return screen==='battle'&&!!b&&!b.tutorial&&!b.done&&!b.busy&&b.phase==='stairs'&&
  !b.floorGrowth&&!giftaleFlowActive&&!guideOpen&&!guideQueue.length&&!giftaleReading&&
  !giftaleResetting&&!giftaleCloudConflict&&!giftalePlayPaused&&!giftaleRestorePending()&&
  giftaleResumeReady&&v2DeviceCurrent()&&!document.hidden&&!document.querySelector('dialog[open]');
}
export function giftaleScheduleAutoStairs(){
 if(!giftaleAutoStairsReady()){
  if(giftaleAutoStairsTimer){clearTimeout(giftaleAutoStairsTimer);giftaleAutoStairsTimer=0;giftaleAutoStairsOrigin=null}
  return;
 }
 if(giftaleAutoStairsTimer&&giftaleAutoStairsOrigin===b&&giftaleAutoStairsFloor===b.floor)return;
 if(giftaleAutoStairsTimer)clearTimeout(giftaleAutoStairsTimer);
 const origin=b,floor=b.floor;
 giftaleAutoStairsOrigin=origin;giftaleAutoStairsFloor=floor;
 giftaleAutoStairsTimer=setTimeout(()=>{
  giftaleAutoStairsTimer=0;giftaleAutoStairsOrigin=null;
  if(b===origin&&b.floor===floor&&giftaleAutoStairsReady())nextStairs();
 },1000);
}
export function applyEarlyJourneyPace(out){
 const edit=(path,fn)=>{const f=join(out,path);writeFileSync(f,fn(readFileSync(f,'utf8')))};
 const rep=(s,a,b)=>{if(!s.includes(a))throw Error('Missing pace source: '+a.slice(0,100));return s.replace(a,b)};
 edit('core/renewal.js',s=>rep(s,'const count=solo?5:boss||floor>0||id>=6?6:5;', 'const count=id===1?([3,3,2][floor]??base.length):solo?5:boss||floor>0||id>=6?6:5;'));
 edit('core/turn-flow.js',s=>rep(s,'階層クリア！次の階層へ進めます。','階層クリア！次の階層へ進みます。'));
 edit('game.js',s=>{
  const definitions=[giftaleAutoStairsReady,giftaleScheduleAutoStairs].map(f=>f.toString().replace(/^export /,'')).join('\n');
  s=rep(s,"function nextStairs(){",definitions+"\nlet giftaleAutoStairsTimer=0,giftaleAutoStairsOrigin=null,giftaleAutoStairsFloor=-1;\ndocument.addEventListener('visibilitychange',giftaleScheduleAutoStairs);\ndocument.addEventListener('close',()=>queueMicrotask(giftaleScheduleAutoStairs),true);\nwindow.addEventListener('pageshow',giftaleScheduleAutoStairs);\nfunction nextStairs(){");
  s=rep(s,"function showNextGuide(){if(guideOpen||!document.createElement)return;if(!guideQueue.length){", "function showNextGuide(){if(guideOpen||!document.createElement)return;if(!guideQueue.length){giftaleScheduleAutoStairs();");
  s=rep(s,"giftaleWorkshopSpotlightSchedule();giftalePwaLinkCompleteCheck();","giftaleWorkshopSpotlightSchedule();giftaleScheduleAutoStairs();giftalePwaLinkCompleteCheck();");
  s=rep(s,"b.phase==='stairs'?'<button class=\"stairs-next\" onclick=\"nextStairs()\">次の階層へ</button>'","b.phase==='stairs'?'<div class=\"stairs-next\" role=\"status\">次の階層へ進みます…</div>'");
  s=rep(s,"innerHTML=h+v2AnalyticsLinks();if(introStep==='reveal')","innerHTML=h+v2AnalyticsLinks(introStep==='title');if(introStep==='reveal')");
  return s;
 });
 edit('core/release.js',s=>{
  s=rep(s,"function v2AnalyticsLinks(){","function v2AnalyticsLinks(controls=true){");
  return rep(s,'<button type="button" onclick="giftaleGAPreferences()">アクセス解析設定</button>',"'+(controls?'<button type=\"button\" onclick=\"giftaleGAPreferences()\">アクセス解析設定</button>':'')+'");
 });
 edit('core/ga4.js',s=>rep(s,"function init(){if(!PROD||!safeUrl())return;if(choice()==='yes')start();else if(choice()!=='no')preferences()}","function init(){if(!PROD||!safeUrl())return;if(choice()==='yes')start()}"));
 edit('ui/game.css',s=>s+'\n.battle-stage .stairs-next[role=status]{display:grid;place-items:center;min-height:44px;padding:8px 6px;border-radius:8px;text-align:center;color:#f0d7a1!important;background:#203249!important;border:1px solid #8d7850;box-sizing:border-box}\n');
 edit('core/funnel.js',s=>rep(s,"if(b.phase==='stairs')ui.stairsButton=giftaleDetailVisibility(document.querySelector('.stairs-next'));","if(b.phase==='stairs')ui.stairsButton=undefined;"));
}
