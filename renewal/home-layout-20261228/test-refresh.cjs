'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(process.argv[2]+'/core/daily-refresh.js','utf8');
async function fixture(){
 let now=Date.UTC(2026,11,27,14,59,59),timers=[],listeners={},navigations=[],goCalls=[],toast,interval;
 class FakeDate extends Date{static now(){return now}}
 const ctx=vm.createContext({Date:FakeDate,URL,setTimeout(fn,ms){timers.push({fn,ms});return timers.length},setInterval(fn){interval=fn},window:{addEventListener(k,fn){listeners[k]=fn}},document:{visibilityState:'visible',querySelector:()=>null,getElementById:()=>toast,createElement:()=>({setAttribute(){},style:{},remove(){toast=null}}),body:{append(el){toast=el}},addEventListener(k,fn){listeners[k]=fn}},navigator:{onLine:true},location:{href:'https://giftale-v2-check.poeticanvil18.chatgpt.site/?utm_source=x',replace:url=>navigations.push(url)},p:{giftaleIntro:'done',tutorialCompleteV2:true},screen:'home',giftaleResumeReady:true,giftaleReading:false,renewalWorkshopRequired:()=>false,giftaleWorkshopNeedsNav:()=>false,giftaleCloudReady:true,giftaleCloudUser:'uid',giftaleCloudBusy:false,giftaleCloudConnecting:false,giftaleCloudConflict:false,giftaleCloudLastOK:true,giftaleLocalSaved:true,giftaleLocalFailed:false,giftaleResetting:false,giftalePlayPaused:false,giftaleRestorePending:()=>false,v2DeviceCurrent:()=>true,giftaleFlowActive:false,giftaleAuthActionBusy:false,storeBusy:false,friendBusy:false,guideOpen:false,guideQueue:[],giftaleStoryLocked:()=>false,giftaleStarting:false,accountSave:{resume:{screen:'home'}},go(s){goCalls.push(s);ctx.screen=s;ctx.accountSave.resume.screen=s;ctx.giftaleCloudLastOK=false;}});
 vm.runInContext(source,ctx);
 const flush=async(ms)=>{let i=timers.findIndex(t=>t.ms===ms);assert(i>=0,'timer '+ms);timers.splice(i,1)[0].fn();await Promise.resolve();await Promise.resolve()};
 await flush(100);assert.equal(navigations.length,0,'same date no refresh');
 now+=2000;
 return {ctx,goCalls,navigations,toast:()=>toast,check:async()=>{interval();await flush(100)},flush};
}
(async()=>{
 const a=await fixture();a.ctx.screen='battle';await a.check();assert.equal(a.navigations.length,0);assert.equal(a.goCalls.length,0);
 a.ctx.screen='dungeon';a.ctx.accountSave.resume.screen='dungeon';a.ctx.storeBusy=true;await a.check();assert.equal(a.goCalls.length,0);
 a.ctx.storeBusy=false;a.ctx.p.returnMap={result:{}};await a.check();assert.equal(a.goCalls.length,0);delete a.ctx.p.returnMap;
 await a.check();assert.deepEqual(a.goCalls,['home']);assert.equal(a.navigations.length,0);
 assert.match(a.toast().textContent,/日付が変わった/);await a.check();assert.equal(a.navigations.length,0,'wait for existing cloud sync');
 a.ctx.giftaleCloudLastOK=true;await a.check();await a.flush(650);assert.equal(a.navigations.length,1);
 assert.match(a.navigations[0],/utm_source=x&giftale_daily=2026-12-28/);
 await a.check();assert.equal(a.navigations.length,1,'at most one reload per loaded document');
 const b=await fixture();await b.check();b.ctx.screen='battle';await b.flush(650);assert.equal(b.navigations.length,0,'new battle always wins');
 const c=await fixture();c.ctx.location.href+='&giftale_v2_checkout=return';await c.check();assert.equal(c.navigations.length,0);assert.equal(c.goCalls.length,0);
 const d=await fixture();d.ctx.giftaleCloudConflict=true;await d.check();assert.equal(d.navigations.length,0);
 const e=await fixture();e.ctx.p.tutorialCompleteV2=false;await e.check();assert.equal(e.navigations.length,0);
 console.log('Daily JST refresh: no same-day reload, waits for tutorial/battle/guide/checkout/sync, returns Home safely, revalidates, once per document, preserves URL params.');
})().catch(e=>{console.error(e);process.exitCode=1});
