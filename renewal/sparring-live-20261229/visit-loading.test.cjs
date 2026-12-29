'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=process.argv[2],source=fs.readFileSync(root+'/core/sparring-live-20261229-v1.js','utf8'),css=fs.readFileSync(root+'/ui/sparring-live-20261229-v1.css','utf8');
assert.match(css,/data-visit-loading\] iframe\{visibility:hidden\}/);
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
const tick=()=>new Promise(r=>setImmediate(r)),key='a'.repeat(64);
const status={history:[],pending:[],gp:0,visits:{},daily:{opponents:[],count:0}};
function fixture(handler){
 const els=[],calls=[],timers=new Map();let seq=0,rendered=0,saved=0;
 class El{
  constructor(tag){this.tagName=tag;this.dataset={};this.children=[];this.listeners={};this.open=false;}
  setAttribute(k,v){this[k]=v}addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
  dispatchEvent(e){for(const f of this.listeners[e.type]||[])f(e)}
  showModal(){this.open=true}close(){if(this.open){this.open=false;this.dispatchEvent({type:'close'})}}
  append(x){this.children.push(x);x.parent=this}prepend(x){this.append(x)}
  remove(){this.removed=true}
  querySelector(q){if(q==='.spar-visit-loading-panel')return{remove:()=>this.panelRemoved=true};
    if(q==='.gr-body')return this; if(q==='[data-spar-server-error]')return this.children.find(x=>x.dataset.sparServerError==='')||null;return null}
  scrollIntoView(){this.scrolled=true}
 }
 const ranking=new El('dialog');ranking.open=true;
 const document={body:{append:x=>els.push(x)},createElement:x=>new El(x),querySelector:s=>s==='.gr-dialog[open]'&&ranking.open?ranking:null};
 const p={records:{'demon-castle':true},level:40};
 const client={auth:{getSession:async()=>({data:{session:{user:{id:'qa'}}}})},functions:{invoke:async(_,x)=>{const op=x.body.op;calls.push(op);return handler(op,x.body)}}};
 const ctx=vm.createContext({console:{warn(){}},document,window:{},p,screen:'home',giftaleHome:{roomBackground(){}},roster:()=>[{},{}],giftaleCloudReady:true,giftaleCloudConflict:false,giftaleResetting:false,giftaleFlowActive:false,giftaleReading:false,giftalePlayPaused:false,giftaleDrawPending:()=>false,giftaleRestorePending:()=>false,v2DeviceCurrent:()=>true,giftaleCloudClient:client,giftaleCloudUser:'qa',crypto:{randomUUID:()=>key},structuredClone,render:()=>rendered++,save:()=>saved++,setTimeout:(f,ms)=>{const id=++seq;timers.set(id,{f,ms});return id},clearTimeout:id=>timers.delete(id),Event:class{constructor(type){this.type=type}}});
 vm.runInContext(source,ctx);return{ctx,bridge:ctx.window.GiftaleSparring,els,ranking,calls,timers,p,saved:()=>saved,rendered:()=>rendered,fire(ms){const x=[...timers.entries()].find(([,t])=>t.ms===ms);assert(x);timers.delete(x[0]);x[1].f()},note:()=>ranking.querySelector('[data-spar-server-error]')};
}
(async()=>{
 let d=deferred();let f=fixture(op=>op==='status'?d.promise:Promise.resolve({data:{...status,opponent:{chars:[{},{},{}]}}}));
 const pending=f.bridge.open(key);
 assert.equal(f.els.length,1);assert.match(f.els[0].innerHTML,/拠点へ移動中です/);assert(f.els[0].open);
 await f.bridge.open(key);await tick();assert.deepEqual(f.calls,['status']);
 d.resolve({data:status});await pending;
 assert.deepEqual(f.calls,['status','visit']);assert.equal(f.els.length,1);
 const modal=f.els[0],frame=modal.children[0];assert.equal(modal.dataset.visitLoading,'true');assert(!modal.panelRemoved);
 frame.contentDocument={querySelector:()=>({})};frame.dispatchEvent({type:'load'});assert(modal.panelRemoved);assert.equal(modal.dataset.visitLoading,undefined);assert(modal.open);
 assert.equal(f.saved(),0);assert.equal(f.p.sparringLiveV1,undefined);f.bridge.close();assert(!modal.open&&modal.removed);
 // Rejected server request restores the ranking. No late iframe or additional request.
 f=fixture(op=>op==='status'?Promise.resolve({data:status}):Promise.resolve({error:{message:'network'}}));await f.bridge.open(key);assert(!f.els[0].open&&f.els[0].removed);assert(f.note()?.textContent.includes('通信に失敗'));
 // After the deadline, the in-flight status is allowed to finish, but the visit is not sent.
 d=deferred();f=fixture(()=>d.promise);const timed=f.bridge.open(key);await tick();f.fire(25000);await timed;assert(!f.els[0].open&&f.note().textContent.includes('時間がかかっています'));d.resolve({data:status});await tick();assert.deepEqual(f.calls,['status']);assert.equal(f.els[0].children.length,0);
 // A stale account cannot display another party or send a visit.
 d=deferred();f=fixture(()=>d.promise);const switched=f.bridge.open(key);await tick();f.ctx.giftaleCloudUser='other';d.resolve({data:status});await switched;assert(!f.els[0].open);assert.deepEqual(f.calls,['status']);
 // iframe failure clears the modal alone and shows a retryable error.
 f=fixture(op=>Promise.resolve({data:op==='status'?status:{...status,opponent:{chars:[{},{},{}]}}}));await f.bridge.open(key);f.els[0].children[0].contentDocument={querySelector:()=>null};f.els[0].children[0].dispatchEvent({type:'load'});assert(!f.els[0].open);assert(f.note().textContent.includes('表示に失敗'));
 // An iframe that never becomes ready is bounded, too.
 f=fixture(op=>Promise.resolve({data:op==='status'?status:{...status,opponent:{chars:[{},{},{}]}}}));await f.bridge.open(key);f.fire(20000);assert(!f.els[0].open);assert(f.note().textContent.includes('表示に失敗'));
 // Status refresh must re-read after applying previously unfinished receipts.
 const recoverySource=source.slice(source.indexOf('async function refresh(){'),source.indexOf('async function settle('));
 const trace=[];const ctx=vm.createContext({recovering:null,p:{sparringLiveV1:{pending:{id:'local',complete:true,trace:[]}}},setRemote:x=>{trace.push('remember');return x},api:async(op,b)=>{trace.push(op+(''+(b?.id||'')));return op==='status'?{pending:['remote']}:{receipt:{id:b.id}}},applyReceipt:async r=>trace.push('apply'+r.id),syncTrace:async()=>{throw Error('unexpected')}});
 vm.runInContext(recoverySource,ctx);await ctx.refresh();
 assert.deepEqual(trace,['status','remember','receiptlocal','applylocal','receiptremote','applyremote','status','remember']);
 console.log('PASS visit button: immediate loading, duplicate suppression, two requests, preserved receipt recovery, frame-ready handoff, both timeouts, error recovery, no save writes, stale account rejection.');
})().catch(e=>{console.error(e);process.exitCode=1});
