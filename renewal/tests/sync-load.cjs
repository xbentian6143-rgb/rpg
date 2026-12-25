'use strict';
// Test the actual generated code against an isolated fake database and clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const game=fs.readFileSync(require('node:path').join(process.argv[2],'game.js'),'utf8');
const take=(start,end)=>game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)));
const save=take('const save=()=>',';save();\nconst esc')+';';
const cloud=take('var giftaleStarting,','var giftalePlaySession,');
let now=100000,serial=0,revision=1,requests=0,owners=0,error=null,hold=null,localRaw;
const timers=new Map(),storage=new Map(),account={account:{id:'u'},progress:0};
const FakeDate=class extends Date{static now(){return now}};
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))};
const ctx=vm.createContext({Date:FakeDate,console:{warn(){}},navigator:{onLine:true},document:{getElementById:()=>null},
 localStorage,ACCOUNT_SAVE_KEY:'save',GIFTALE_RESTORE_KEY:'restore',accountSave:account, p:{}, giftaleReading:false,giftaleResetting:false,giftaleFlowActive:false,giftalePlayPaused:false,giftaleResumeReady:false,
 giftaleRestorePending:()=>false,v2DeviceCurrent:()=>true,writeAccount:(s,a)=>s.setItem('save',JSON.stringify(a)),v2RememberDevice(){},v2DevKey:k=>k,
 giftaleOwnerMatches:(a,u,m)=>a.account.id===u&&m.user===u,giftaleMarker:()=>JSON.parse(storage.get('giftale-v2-cloud-marker')), giftaleReleaseError(){},giftaleRestoreGate(){ctx.gated=true},giftalePausePlay(){ctx.giftaleCloudConflict=true},starOnSave(){},friendDrain(){},
 setTimeout(fn,ms){let id=++serial;timers.set(id,{fn,at:now+ms});return id},clearTimeout(id){timers.delete(id)},
 giftaleCloudClient:{auth:{async getSession(){owners++;return {data:{session:{user:{id:'u'}}}}}},from(){return {row:null,rev:null,update(row){this.row=row;return this},eq(k,v){if(k==='revision')this.rev=v;return this},select(){return this},async maybeSingle(){requests++;if(hold)await hold;if(error)return {error};if(this.rev!==revision)return {data:null};revision++;localRaw=JSON.stringify(this.row.payload);return {data:{revision}}}}}}
});
vm.runInContext(cloud+'\n'+save,ctx);
Object.assign(ctx,{giftaleCloudReady:true,giftaleCloudUser:'u',giftaleCloudRevision:1,giftaleCloudLastOK:true});
localStorage.setItem('giftale-v2-cloud-marker',JSON.stringify({user:'u',revision}));localStorage.setItem('save',JSON.stringify(account));
const run=cmd=>vm.runInContext(cmd,ctx);const settle=async()=>{for(let n=0;n<10;n++)await Promise.resolve()};
async function advance(ms){const target=now+ms;for(;;){let next=[...timers].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].fn();await settle()}now=target;await settle()}
(async()=>{
 run('save()');await advance(2000);assert.equal(requests,0,'identical, already synced saves make no requests');
 account.progress=1;run('save()');assert.equal(JSON.parse(storage.get('save')).progress,1);await advance(1500);assert.equal(requests,1);assert.equal(owners,1);assert.equal(ctx.giftaleCloudLastOK,true);
 for(let i=0;i<60;i++){account.progress++;run('save()');await advance(1000)}
 assert.equal(requests,4,'continuous play: initial write plus three in 60 seconds');assert.equal(owners,requests,'owner check still runs for every write');assert.equal(JSON.parse(storage.get('save')).progress,61);
 // Explicit critical flush bypasses ordinary cadence.
 account.progress++;run('save()');await run('giftaleCloudFlush()');assert.equal(requests,5);assert.equal(JSON.parse(localRaw).progress,62);assert.equal(ctx.giftaleCloudLastOK,true);
 // A slow request never overlaps another; changes during it remain local and sync later.
 let release;hold=new Promise(r=>release=r);account.progress++;run('save()');await advance(20000);assert.equal(requests,6);assert(ctx.giftaleCloudBusy);
 account.progress++;run('save()');await advance(1000);assert.equal(requests,6);release();hold=null;await settle();assert.equal(ctx.giftaleCloudLastOK,false);await advance(20000);assert.equal(requests,7);assert.equal(JSON.parse(localRaw).progress,64);
 // Temporary failures retain the local save and obey retry window; no extra leave request.
 error=Error('timeout');account.progress++;run('save()');await advance(20000);assert.equal(requests,8);assert.equal(JSON.parse(storage.get('save')).progress,65);assert.equal(ctx.giftaleCloudLastOK,false);run('giftaleCloudLeave()');assert.equal(requests,8);error=null;await advance(20000);assert.equal(requests,9);assert.equal(JSON.parse(localRaw).progress,65);
 // Offline: local checkpoint still works; reconnection schedules it.
 ctx.navigator.onLine=false;account.progress++;run('save()');await advance(30000);assert.equal(requests,9);assert.equal(JSON.parse(storage.get('save')).progress,66);ctx.navigator.onLine=true;run('giftaleCloudSchedule()');await advance(1500);assert.equal(requests,10);
 // Page leave after the minimum gap is best effort, not delayed to the next autosave.
 await advance(6000);account.progress++;run('save()');run('giftaleCloudLeave()');await settle();assert.equal(requests,11);assert.equal(JSON.parse(localRaw).progress,67);
 // Optimistic revision conflict remains fail-closed. No overwrite of remote.
 revision++;account.progress++;run('save()');await advance(20000);assert.equal(requests,12);assert(ctx.giftaleCloudConflict);assert.equal(JSON.parse(localRaw).progress,67);assert.equal(JSON.parse(storage.get('save')).progress,68);await advance(60000);assert.equal(requests,12);
 console.log('PASS: no-op, immediate local persistence, 60s rate, owner verification, manual flush, slow request, retry, offline, page leave, revision conflict.');
})().catch(e=>{console.error(e);process.exitCode=1});
