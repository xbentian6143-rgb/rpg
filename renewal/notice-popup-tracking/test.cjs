const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2];
(async()=>{
 let code;
 if(dir){
  code=fs.readFileSync(path.join(dir,'core/notice-popup-tracking-20261228-v1.js'),'utf8');
  for(const page of ['index.html','notice-check-20261225-v3.html']){
   const h=fs.readFileSync(path.join(dir,page),'utf8');
   assert.match(h,/core\/notice-popup-tracking-20261228-v1\.js\?v=/);
   assert.ok(h.includes('content="'+JSON.parse(fs.readFileSync(path.join(dir,'release-version.json'))).version+'"'));
  }
 }else{
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../home-layout-20261228/manifest.json')));
  const p=manifest.patches.find(x=>x.src.includes('notice-delivery')),lines=fs.readFileSync(path.join(__dirname,'../notice-delivery.js'),'utf8').match(/[^\n]*\n|[^\n]+$/g);
  for(const [i,j,v] of [...p.changes].reverse())lines.splice(i,j-i,v);
  code=(await import('./apply.mjs')).patchPopupTracking(lines.join(''));
 }
 const noticeIds=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
 function fixture({supported=true,hidden=false,screen='home'}={}){
  let timers=[],frames=[],nodes=[],events=[],ops=[],n=2,nextId=0;
  class El{
   constructor(tag){this.tag=tag;this.children=[];this.open=false;this.isConnected=false;this.listeners={};this.style={}}
   setAttribute(){} append(...els){for(const e of els){e.isConnected=true;this.children.push(e)}}
   addEventListener(k,fn){this.listeners[k]=fn}
   showModal(){this.open=true}
   close(){if(this.open){this.open=false;this.listeners.close?.()}}
   remove(){this.isConnected=false;nodes=nodes.filter(x=>x!==this)}
   getBoundingClientRect(){return {top:5,bottom:100,width:320,height:95}}
  }
  const document={body:new El('body'),visibilityState:hidden?'hidden':'visible',querySelector(s){if(s.startsWith('meta'))return {content:'abc'};if(s==='dialog[open]')return nodes.find(x=>x.open);return null},getElementById(id){return nodes.find(x=>x.id===id&&x.isConnected)},createElement(tag){const e=new El(tag);nodes.push(e);return e},addEventListener(){}};
  function mkClient(){return {rpc(name,arg){ops.push({name,...arg});if(name==='giftale_notice_popup'&&arg.op==='summary')return Promise.resolve({data:supported?{supported:true,unread:n,notice_ids:noticeIds.slice(0,n)}:{supported:false}});if(name==='giftale_notice_popup')return Promise.resolve({data:{ok:true}});return {setHeader(){return Promise.resolve({data:{unread:n}})}}}}}
  const ctx={document,screen,location:{origin:'https://giftale.games'},navigator:{onLine:true},window:{addEventListener(){}},innerHeight:800,getComputedStyle:()=>({display:'block',visibility:'visible'}),setTimeout:f=>timers.push(f),setInterval(){},requestAnimationFrame:f=>frames.push(f),crypto:{randomUUID:()=>String(++nextId)},console,Date,
   giftaleCloudUser:'owner1',giftaleCloudClient:mkClient(),giftaleReading:false,giftaleFlowActive:false,giftaleRestorePending:()=>false,giftaleResetting:false,giftaleCloudConflict:false,giftalePlayPaused:false,guideOpen:false,storeBusy:false,storeAvailable:()=>true,
   storePersonalCall:async(op)=>{ops.push({name:'legacy',op});return {unread:n}},storePersonalUnread:()=>0,storePersonalBadge(){},storeStart(){void ctx.storePersonalCall('personal_summary')},storeOpen(kind){events.push(kind)}
  };
  vm.runInNewContext(code,ctx);
  async function drain(){for(let i=0;i<8;i++){await new Promise(r=>setImmediate(r));for(const fn of timers.splice(0))fn()}}
  return {ctx,ops,events,document,drain,frames,popup:()=>document.getElementById('giftale-notice-prompt'),marks:()=>ops.filter(x=>x.name==='giftale_notice_popup'&&x.op!=='summary'),start:async()=>{ctx.storeStart();await drain()},switchOwner(){ctx.giftaleCloudUser='owner2';ctx.giftaleCloudClient=mkClient()}};
 }
 const f=fixture();await f.start();assert.ok(f.popup()?.open);assert.equal(f.marks().length,0,'no event before paint');
 f.frames.shift()();await f.drain();assert.deepEqual(JSON.parse(JSON.stringify(f.marks()[0].arg.notice_ids)),noticeIds);
 f.popup().children[3].onclick();await f.drain();assert.deepEqual(f.marks().map(x=>x.op),['shown','dismiss']);assert.equal(f.marks()[0].arg.popup_id,f.marks()[1].arg.popup_id);assert.equal(f.events.length,0);assert.ok(!f.popup());
 await f.start();assert.equal(f.marks().length,2,'do not redisplay the same popup');
 const g=fixture();await g.start();g.popup().children[2].onclick();await g.drain();g.frames.shift()();await g.drain();assert.deepEqual(g.marks().map(x=>x.op),['open'],'fast click counts as show via server');assert.deepEqual(g.events,['inbox']);
 const x=fixture();await x.start();x.switchOwner();x.popup().children[3].onclick();x.frames.shift()();await x.drain();assert.equal(x.marks().length,0,'no stale account telemetry');
 const h=fixture({hidden:true});await h.start();assert.ok(!h.popup());assert.equal(h.marks().length,0);
 const b=fixture({screen:'battle'});await b.start();assert.ok(!b.popup());assert.equal(b.marks().length,0);
 const l=fixture({supported:false});await l.start();assert.ok(l.popup()?.open);l.frames.shift()();l.popup().children[3].onclick();await l.drain();assert.equal(l.marks().length,0);assert.ok(l.ops.some(x=>x.name==='legacy'),'old DB fallback');
 console.log('PASS: popup paint, close/open distinction, exact notice snapshot, quick click, dedup, account switch, hidden/battle, old DB fallback');
})().catch(e=>{console.error(e);process.exit(1)});
