import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Keep immediate durable local saves and all owner/revision checks. Limit only
// automatic cloud transports; explicit account/coop/manual flushes stay immediate.
export function applySyncLoadRelease(out){
 const path=join(out,'game.js');let s=readFileSync(path,'utf8');
 const patch=(from,to)=>{if(s.split(from).length!==2)throw Error('Sync load anchor mismatch: '+from.slice(0,100));s=s.replace(from,to)};
 patch('try{writeAccount(localStorage,accountSave);v2RememberDevice();giftaleLocalSaved=true;giftaleLocalFailed=false;giftaleCloudLastOK=false}catch(e)',
 'try{const before=localStorage.getItem(ACCOUNT_SAVE_KEY);writeAccount(localStorage,accountSave);v2RememberDevice();giftaleLocalSaved=true;giftaleLocalFailed=false;if(before!==localStorage.getItem(ACCOUNT_SAVE_KEY))giftaleCloudLastOK=false}catch(e)');
 patch('function giftaleCloudSchedule(){\n giftaleSyncPaint();clearTimeout(giftaleCloudTimer);\n if(giftaleDrawPending()||giftaleResetting||giftaleRestorePending()||!giftaleCloudReady||giftaleCloudConflict||giftaleLocalFailed||navigator.onLine===false)return;\n giftaleCloudTimer=setTimeout(giftaleCloudFlush,Math.max(1500,(giftaleCloudRetryAt||0)-Date.now()));\n}',
 `// A fixed deadline prevents continuous game input from starving the cloud save.
// These are var declarations because save() runs before this section on boot.
var giftaleCloudLastAttemptAt,giftaleCloudDueAt;
function giftaleCloudSchedule(){
 giftaleSyncPaint();clearTimeout(giftaleCloudTimer);
 if(giftaleDrawPending()||giftaleResetting||giftaleRestorePending()||!giftaleCloudReady||giftaleCloudConflict||giftaleLocalFailed||navigator.onLine===false||giftaleCloudLastOK){giftaleCloudDueAt=0;return}
 const now=Date.now();
 if(!giftaleCloudDueAt)giftaleCloudDueAt=now+1500;
 const due=Math.max(giftaleCloudDueAt,giftaleCloudLastAttemptAt?giftaleCloudLastAttemptAt+20000:0,giftaleCloudRetryAt||0);
 giftaleCloudTimer=setTimeout(()=>{giftaleCloudDueAt=0;if(!giftaleCloudLastOK)void giftaleCloudFlush()},Math.max(0,due-now));
}
// Best effort on leaving the page. Local storage is already committed even if
// the browser suspends the network. Never bypass retry/backoff or in-flight I/O.
function giftaleCloudLeave(){
 if(!giftaleCloudReady||giftaleCloudLastOK||giftaleCloudBusy||giftaleCloudConflict||giftaleResetting||giftaleRestorePending()||giftaleLocalFailed||giftaleDrawPending()||navigator.onLine===false)return;
 const now=Date.now();if((giftaleCloudRetryAt||0)>now||(giftaleCloudLastAttemptAt&&now-giftaleCloudLastAttemptAt<5000))return;
 void giftaleCloudFlush();
}`);
 patch('if(!v2DeviceCurrent())return;giftaleCloudBusy=true;giftaleCloudLastOK=false;giftaleSyncPaint();',
 'if(!v2DeviceCurrent())return;clearTimeout(giftaleCloudTimer);giftaleCloudDueAt=0;giftaleCloudLastAttemptAt=Date.now();giftaleCloudBusy=true;giftaleCloudLastOK=false;giftaleSyncPaint();');
 // Keep the existing 15-second local playtime checkpoint. Only cloud cadence changes.
 patch("visible=document.visibilityState==='visible';if(visible){stats.days[day()]", "visible=document.visibilityState==='visible';if(!visible)giftaleCloudLeave();if(visible){stats.days[day()]");
 patch("window.addEventListener('pagehide',()=>{tick(true);visible=false});", "window.addEventListener('pagehide',()=>{tick(true);visible=false;giftaleCloudLeave()});");
 writeFileSync(path,s);
}
