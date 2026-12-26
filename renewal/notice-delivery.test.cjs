const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'notice-delivery.js'),'utf8');
function fixture(){
 let time=1000000,timers=[],intervals=[],nodes=[],listeners={},events=[],calls=[],unread=1;
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.open=false;this.isConnected=false;this.listeners={}}
  setAttribute(){}
  append(...els){for(const e of els){e.isConnected=true;this.children.push(e)}}
  prepend(e){this.append(e)}
  addEventListener(k,fn){this.listeners[k]=fn}
  showModal(){this.open=true}
  close(){if(this.open){this.open=false;this.listeners.close?.()}}
  remove(){this.isConnected=false;nodes=nodes.filter(n=>n!==this)}
  getBoundingClientRect(){return {top:20,bottom:100,width:320,height:80}}
 }
 const body=new El('body'),app=new El('app');app.id='app';app.isConnected=true;nodes.push(app);
 const card=new El('button');card.id='giftale-personal-notice';card.isConnected=true;nodes.push(card);
 const label=new El('span');label.id='giftale-personal-notice-count';label.isConnected=true;nodes.push(label);
 const doc={body,visibilityState:'visible',querySelector(s){if(s.startsWith('meta'))return {content:'aaaaaaaaaaaaaaaa'};if(s==='dialog[open]')return nodes.find(n=>n.tag==='dialog'&&n.open);return null},getElementById(id){return nodes.find(n=>n.id===id&&n.isConnected)},createElement(tag){const el=new El(tag);nodes.push(el);return el},addEventListener(k,fn){listeners[k]=fn}};
 function mkClient(){return {rpc(name,arg){calls.push([name,arg]);let hdr;return {setHeader(k,v){hdr=[k,v];return this},then(resolve){if(hdr)events.push(hdr);return Promise.resolve({data:{unread},error:null}).then(resolve)}}}}}
 let current=mkClient();
 const ctx={document:doc,location:{origin:'https://giftale.games',reload(){events.push('reload')}},navigator:{onLine:true},window:{addEventListener(k,fn){listeners[k]=fn}},innerHeight:800,getComputedStyle(el){return {display:el.style.display||'block',visibility:'visible'}},requestAnimationFrame(fn){fn()},setTimeout(fn){timers.push(fn)},setInterval(fn){intervals.push(fn);return intervals.length},Date:{now:()=>time},console,fetch:async()=>({ok:true,json:async()=>({version:'bbbbbbbbbbbbbbbb'})}),
  giftaleCloudUser:'test1',giftaleCloudClient:current,giftaleCloudReady:true,giftaleCloudLastOK:true,giftaleCloudBusy:false,giftaleLocalFailed:false,
  giftaleReading:false,giftaleFlowActive:false,giftaleRestorePending:()=>false,giftaleResetting:false,giftaleCloudConflict:false,giftalePlayPaused:false,guideOpen:false,storeBusy:false,screen:'home',
  storeAvailable(){return ctx.giftaleCloudReady&&!ctx.giftaleCloudConflict},
  async storePersonalCall(op){if(op==='personal_read'){unread=0;return {}}calls.push(['summary-original',op]);return {unread}},
  storePersonalUnread:()=>0,storePersonalBadge(){},storeStart(){void ctx.storePersonalCall('personal_summary')},storeOpen(kind){events.push(kind)}
 };
 vm.createContext(ctx);vm.runInContext(code,ctx);
 async function drain(){for(let i=0;i<10;i++){await Promise.resolve();await new Promise(r=>setImmediate(r));for(const fn of timers.splice(0))fn()}}
 return {ctx,doc,card,label,events,calls,drain,advance(v){time+=v;for(const f of intervals)f()},setUnread(n){unread=n},switchOwner(){ctx.giftaleCloudUser='test2';ctx.giftaleCloudClient=mkClient()}};
}
(async()=>{
 const f=fixture();f.ctx.storeStart();await f.drain();
 assert.equal(f.label.textContent,'1');assert.equal(f.card.style.display,'');
 const dlg=f.doc.getElementById('giftale-notice-prompt');assert.ok(dlg?.open);
 assert.equal(f.calls.filter(x=>x[0]==='summary-original').length,1,'store and notice refresh deduplicated');
 assert.ok(f.events.some(x=>Array.isArray(x)&&x[1]==='giftale-notice-display-v1/popup'));
 dlg.children[2].onclick();await f.drain();assert.ok(f.events.includes('inbox'));
 f.ctx.storeStart();await f.drain();assert.ok(!f.doc.getElementById('giftale-notice-prompt'),'not repeated for same count');
 await f.ctx.storePersonalCall('personal_read');f.ctx.storeStart();await f.drain();assert.equal(f.card.style.display,'none');
 f.setUnread(1);f.ctx.screen='battle';f.advance(31000);await f.drain();assert.ok(!f.doc.getElementById('giftale-notice-prompt'));
 f.ctx.screen='home';f.ctx.storeStart();await f.drain();assert.ok(f.doc.getElementById('giftale-notice-prompt')?.open);
 f.switchOwner();f.setUnread(0);f.ctx.storeStart();await f.drain();assert.equal(f.card.style.display,'none');assert.ok(!f.doc.getElementById('giftale-notice-prompt'));
 const update=f.doc.getElementById('giftale-release-update');assert.ok(update);
 f.ctx.giftaleCloudLastOK=false;update.children[2].onclick();assert.ok(!f.events.includes('reload'));
 f.ctx.giftaleCloudLastOK=true;update.children[2].onclick();assert.ok(f.events.includes('reload'));
 console.log('PASS: existing unread, delayed arrival, dedup, visible telemetry, read refresh, battle guard, account switch, safe update');
})().catch(e=>{console.error(e);process.exit(1)});
