import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {patchStore,patchDialog} from './apply.mjs';
const root=process.argv[2];
assert(root,'Pass generated release output directory');
const read=p=>readFileSync(join(root,p),'utf8');
const rawStore=read('core/store-combined-20261230-v1.js'),rawDialog=read('core/custom-dialog-20261226-v1.js');
const store=patchStore(rawStore),dialog=patchDialog(rawDialog);
const src=readFileSync(new URL('./telemetry.js',import.meta.url),'utf8');
const get=name=>{const start=store.indexOf('async function '+name+'(');assert(start>=0,name);return store.slice(start,store.indexOf('\n}',start)+2)};
const order={id:'00000000-0000-4000-8000-000000000001',status:'pending'};
const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
function fixture(){
 let rows=[],requests=[],redirects=[],active=null,databaseFail=false,apiFail=null,redirectFail=false,openFail=false,ls=new Map(),listeners={};
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.dataset={};this.open=false;this.isConnected=true}
  append(...children){this.children.push(...children)}
  addEventListener(k,f){this.events[k]=f}
  setAttribute(){}
  focus(){}
  remove(){this.isConnected=false;if(active===this)active=null}
  showModal(){if(openFail)throw Error('modal');this.open=true;active=this}
  close(){if(!this.open)return;this.open=false;this.events.close?.()}
 }
 const ctx=vm.createContext({
  console:{error(){},warn(){}},Date,crypto:{randomUUID},localStorage:{getItem:k=>ls.get(k)||null,setItem:(k,v)=>ls.set(k,v)},
  document:{createElement:t=>new El(t),body:{append(){}},querySelector:()=>null,activeElement:null},
  giftaleCloudUser:'user-a',giftaleCloudClient:{rpc:async(name,{arg})=>{assert.equal(name,'giftale_checkout_telemetry');if(databaseFail)return {error:{message:'offline'}};rows.push({...arg});return {data:{ok:true}}}},
  giftaleBetaTrackingAllowed:()=>true,giftaleReading:false,giftaleResetting:false,giftaleCloudConflict:false,giftalePlayPaused:false,giftaleRestorePending:()=>false,
  addEventListener:(k,f)=>listeners[k]=f,setInterval:()=>1,storeCatalog:[{id:'revival-4-hat',kind:'hat',name:'世界樹の葉冠',price_yen:100,checkout_available:true,revival:true}],
  storeStripeDev:()=>true,giftaleBetaProduction:()=>false,storyRevivalSaleOpen:()=>true,storeBusy:false,screen:'shop',storeOwner:'user-a',storeSummary:{linked:true,ready:true},
  storeOwn:()=>false,storeMessage:'',storeDetailDialog:null,storeDetailRender(){},storeRefresh:async()=>{},storeRPC:async()=>[],storeStripeStatusLabel:s=>s,
  giftaleProduction:true,render(){},storeMembership:()=>({ready:true}),storeMembershipActive:()=>false,
  giftaleMonetization:{product(){},passClick(){},passCheckout(){}},
  storeStripeCall:async(op,arg)=>{requests.push({op,arg});if(apiFail)throw apiFail;return {url:'https://checkout.stripe.com/c/pay/example',order}},
  storeStripeRedirect:(url,o)=>{if(redirectFail)throw Error('決済URLが不正です');redirects.push({url,o})},
 });
 ctx.window=ctx;vm.runInContext(src+'\n'+dialog+'\n'+get('storeBuy')+'\n'+get('storeMembershipJoin'),ctx);
 const click=cls=>{const walk=e=>e.className?.split(' ').includes(cls)?e:e.children.map(walk).find(Boolean);const button=walk(active);assert(button,cls);button.onclick()};
 return {ctx,rows,requests,redirects,ls,click,active:()=>active,failApi:e=>{apiFail=e},failRedirect:()=>{redirectFail=true},failOpen:()=>{openFail=true},failDb:v=>{databaseFail=v},events:()=>rows.map(x=>x.event),reasons:()=>rows.map(x=>x.reason),settle};
}
{
 const f=fixture(),p=f.ctx.storeBuy(0);assert(f.active());f.click('giftale-custom-no');await p;await settle();
 assert.deepEqual(f.events(),['confirm_shown','confirm_cancel']);assert.equal(f.rows[1].reason,'cancel_button');assert.equal(f.requests.length,0);
}
{
 const f=fixture(),p=f.ctx.storeBuy(0);f.active().events.cancel({preventDefault(){}});await p;await settle();assert.equal(f.rows.at(-1).reason,'dismiss');
}
{
 const f=fixture(),p=f.ctx.storeBuy(0);f.active().close();await p;await settle();assert.equal(f.rows.at(-1).reason,'external_close');
}
{
 const f=fixture();f.failOpen();await f.ctx.storeBuy(0);await settle();assert.deepEqual(f.events(),['prepare_error']);assert.equal(f.rows[0].reason,'dialog_open_error');
}
{
 const f=fixture();f.ctx.storeCatalog[0].checkout_available=false;await f.ctx.storeBuy(0);await settle();assert.deepEqual(f.events(),['prepare_error']);assert.equal(f.rows[0].reason,'product_unavailable');
}
{
 const f=fixture(),p=f.ctx.storeBuy(0);f.ctx.storeCatalog[0].price_yen=200;f.click('giftale-custom-yes');await p;await settle();
 assert.deepEqual(f.events(),['confirm_shown','confirm_click','prepare_error']);assert.equal(f.rows.at(-1).reason,'price_changed');assert.equal(f.requests.length,0);
}
{
 const f=fixture();f.failApi(Error('以前の注文の決済結果を確認中です'));const p=f.ctx.storeBuy(0);f.click('giftale-custom-yes');await p;await settle();
 assert.deepEqual(f.events(),['confirm_shown','confirm_click','prepare_start','prepare_error']);assert.equal(f.rows.at(-1).reason,'pending_order');assert.equal(f.rows.at(-1).stage,'api');assert.equal(f.redirects.length,0);
}
{
 const f=fixture();f.failRedirect();const p=f.ctx.storeBuy(0);f.click('giftale-custom-yes');await p;await settle();
 assert.deepEqual(f.events(),['confirm_shown','confirm_click','prepare_start','session_ready','prepare_error']);assert.equal(f.rows.at(-1).stage,'redirect');
}
{
 const f=fixture(),p=f.ctx.storeBuy(0);f.click('giftale-custom-yes');await p;await settle();
 assert.deepEqual(f.events(),['confirm_shown','confirm_click','prepare_start','session_ready','redirect_requested']);
 assert.equal(f.rows[0].product,'revival-4-hat');assert.equal(new Set(f.rows.map(x=>x.attempt_id)).size,1);assert.equal(f.requests.length,1);assert.equal(f.requests[0].arg.expected_amount,100);assert.equal(f.redirects.length,1);assert.equal(f.rows.at(-1).order_id,order.id);
}
{
 const f=fixture(),p=f.ctx.storeMembershipJoin();f.click('giftale-custom-yes');await p;await settle();assert.deepEqual(f.events(),['confirm_shown','confirm_click','prepare_start','session_ready','redirect_requested']);assert.equal(f.requests[0].op,'membership_start');assert(f.rows.every(x=>x.kind==='pass'));
}
{
 const f=fixture();f.failDb(true);const p=f.ctx.storeBuy(0);f.click('giftale-custom-yes');await p;await settle();assert.equal(f.redirects.length,1);assert.equal(f.rows.length,0);
 assert(f.ls.get('giftale-checkout-telemetry-v1:user-a').includes('confirm_click'));
 f.failDb(false);f.ctx.giftaleCloudUser='user-b';f.ctx.giftaleCheckoutTelemetry.flush();await settle();assert.equal(f.rows.length,0);
 f.ctx.giftaleCloudUser='user-a';f.ctx.giftaleCheckoutTelemetry.flush();await settle();assert.deepEqual(f.events(),['confirm_shown','confirm_click','prepare_start','session_ready','redirect_requested']);assert.equal(f.ls.get('giftale-checkout-telemetry-v1:user-a'),'[]');
}
assert(store.includes("giftaleCheckoutTelemetry.attempt('resume'"));
assert(store.includes("checkout=managed?null:giftaleCheckoutTelemetry.attempt('pass'"));
assert(!/card_number|payment_method|client_secret/.test(src));
console.log('PASS real checkout and dialog code: confirm, explicit cancel, dismiss, external close, dialog failure, guards, API failure, invalid redirect, item and pass success, retry and account isolation.');
if(process.argv.includes('--final')){
 const html=read('index.html');assert.equal(html,read('notice-check-20261225-v3.html'));
 assert.equal(JSON.parse(read('release-version.json')).version,html.match(/name="giftale-release-version" content="([a-f0-9]+)"/)[1]);
 for(const asset of ['core/custom-dialog-checkout-telemetry-v1.js','core/store-checkout-telemetry-v1.js','core/checkout-telemetry-v1.js','data/release-notes.js']){
  const bytes=read(asset),hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  assert(html.includes('src="'+asset+'?v='+hash+'"'));
 }
 assert.equal(read('core/store-checkout-telemetry-v1.js'),store);assert.equal(read('core/custom-dialog-checkout-telemetry-v1.js'),dialog);
 const notes=vm.runInNewContext(read('data/release-notes.js')+'\n giftaleReleaseNotes');
 assert.equal(notes[0].id,'checkout-telemetry-20261230');assert.match(notes[0].publishedAt,/^\d{4}-\d{2}-\d{2}$/);
 assert(notes.some(x=>x.id==='hotfix-20261230'));assert(notes.some(x=>x.id==='sparring-20261229'));assert.equal(new Set(notes.map(x=>x.id)).size,notes.length);
 console.log('PASS active script hashes, both release entries and preserved update history.');
}
