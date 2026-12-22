// Optional, isolated sandbox rehearsal. Never run this against a release build.
// stdin is the same development JSON settings used by build.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {settings} from './targets.mjs';
import {slotStorage} from './dev-preview.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const config=JSON.parse(readFileSync(0,'utf8'));
if(settings(config).release||config.googleOrigin!=='https://giftale-v2-check.poeticanvil18.chatgpt.site')throw Error('Checkout rehearsal requires the isolated development origin');
if(!process.argv[2])throw Error('Supply an empty output directory');
const out=resolve(process.argv[2]);
execFileSync(process.execPath,[join(here,'build.mjs'),out],{input:JSON.stringify(config),stdio:['pipe','inherit','inherit']});
const base=readFileSync(join(out,'core/store.js'),'utf8');
if(!base.includes('決済は無効です')||!base.includes('giftale-v2-stripe-return'))throw Error('Unexpected development store');
const source=readFileSync(join(here,'../trial/dist/core/store.js'),'utf8');
const replace=(s,a,b)=>{let t=s.replace(a,()=>b);if(t===s)throw Error('Checkout overlay changed: '+a);return t};
let js=source;
const transforms=[
 [/giftale-stripe-return/g,'giftale-v2-stripe-return'],
 [/giftale_checkout/g,'giftale_v2_checkout'],
 [/^function storeStripeDev\(\).*$/m,"function storeStripeDev(){return window.v2GoogleEnabled===true&&location.origin==='https://giftale-v2-check.poeticanvil18.chatgpt.site'&&giftaleCloudUser&&giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkKnownState==='linked'&&storeAvailable()}"],
 [/^async function storeRPC\(.*$/m,`async function storeRPC(op){
  if(op==='inbox')return [];
  const empty={owned:[],unread:0,friends:storeSummary?.friends||0,linked:false,ready:false};
  if(op==='summary'){
   if(!storeStripeDev())return empty;
   let x=await storeStripeCall('summary');return {...empty,owned:x.owned,linked:x.linked===true,ready:x.ready===true};
  }
  if(op==='catalog'){
   let catalog=storeStripeDev()?await storeStripeCall('catalog'):{products:[],ready:false};
   let owned=storeOwner===giftaleCloudUser?storeSummary?.owned||[]:[];
   return renewalStoreCatalog.map(x=>{
    const product=catalog.products?.find(y=>y.id===x.id&&y.amount===x.price_yen);
    return {...x,owned:owned.includes(x.id),checkout_available:!!(catalog.ready&&product&&!owned.includes(x.id))}
   });
  }
  throw Error('現在は対応していません');
 }`],
 ["functions.invoke('giftale-checkout'","functions.invoke('giftale-v2-checkout'"],
 ["u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'","u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'||u.username||u.password||u.port"],
 ["!giftaleHosted()?'決済未接続':giftaleBetaProduction()?'β期間中は購入不可':'Stripeテスト購入'","x.checkout_available?'Stripeテスト購入':'試着のみ・購入準備中'"],
 ["!giftaleHosted()||giftaleBetaProduction()||storeBusy||!x.for_sale","!storeStripeDev()||storeBusy||!x.checkout_available"],
 ["!giftaleHosted()?'開発版：旧開発版の商品で閲覧・試着ができます。購入・決済は未接続です。':giftaleBetaProduction()?'βテスト中は閲覧・試着のみ。表示価格は予定価格で、購入・決済はできません。':'Stripeサンドボックス：テストカード専用。実際の決済は発生しません。'","storeSummary?.ready&&storeStripeDev()?'Stripeサンドボックス：テーマ「星詠み」のみテスト購入できます。実際の支払いは発生しません。':'閲覧・試着ができます。テスト決済は設定確認後に利用できます。'"],
 ["x.owned||!x.for_sale","x.owned||!x.checkout_available"],
 ["storeRefresh()},5000)","storeRefresh()},30000)"]
];
for(const [a,b] of transforms)js=replace(js,a,b);
js=slotStorage(js);
new Function(js);
if(/\b(giftale_store|giftale-checkout)\b/.test(js))throw Error('Legacy purchase route detected');
writeFileSync(join(out,'core/store.js'),js);
const html=readFileSync(join(out,'index.html'),'utf8');
writeFileSync(join(out,'index.html'),replace(html,/core\/store\.js\?[^"]+/,'core/store.js?v=v2-checkout-test-1'));
console.log('Development-only checkout rehearsal built. Normal build and production remain disabled.');
