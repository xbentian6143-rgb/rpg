// Optional, isolated sandbox rehearsal. Never run this against a release build.
// stdin is the same development JSON settings used by build.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {settings} from './targets.mjs';
import {slotStorage} from './dev-preview.mjs';
import {withWelcomeMail} from './welcome-mail.mjs';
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
   // The server lists checkout-eligible products only. Keep all local art,
   // merged footwear, earring slots, bundle discounts and old entitlements.
   const owner=giftaleCloudUser;
   let catalog=null;
   if(storeStripeDev()){
    try{catalog=await storeStripeCall('catalog')}catch{/* Local previews remain available. */}
   }
   const ready=owner===giftaleCloudUser&&storeOwner===owner&&storeSummary?.ready===true&&
     storeSummary.linked===true&&catalog?.ready===true&&storeStripeDev();
   const stars=ready&&Array.isArray(catalog.products)&&catalog.products.some(y=>y.id==='theme-stars'&&y.amount===500);
   return storeWardrobeCatalog(renewalStoreCatalog).map(x=>({
    ...x,checkout_available:!!(stars&&x.kind==='theme'&&x.id==='theme-stars'&&x.price_yen===500&&
     (x.effective_price??x.price_yen)===500&&x.for_sale&&!x.owned)
   }));
  }
  throw Error('現在は対応していません');
 }`],
 ["functions.invoke('giftale-checkout'","functions.invoke('giftale-v2-checkout'"],
 ["u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'","u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'||u.username||u.password||u.port"],
 [/!giftaleHosted\(\)\?'決済未接続':giftaleBetaProduction\(\)\?'β期間中は購入不可':'Stripeテスト購入'/g,"x.checkout_available?'Stripeテスト購入':'試着のみ・購入準備中'"],
 [/!giftaleHosted\(\)\|\|giftaleBetaProduction\(\)\|\|storeBusy\|\|!x\.for_sale/g,"!storeStripeDev()||storeBusy||!x.checkout_available"],
 ["!giftaleHosted()?'試遊版では商品の閲覧と試着ができます。表示は予定価格で、購入はできません。':giftaleBetaProduction()?'βテスト中は閲覧・試着のみ。表示価格は予定価格で、購入・決済はできません。':'Stripeサンドボックス：テストカード専用。実際の決済は発生しません。'","storeSummary?.ready&&storeStripeDev()?'Stripeサンドボックス：テーマ「星詠み」のみテスト購入できます。実際の支払いは発生しません。':'閲覧・試着ができます。テスト決済は設定確認後に利用できます。'"],
 ["x.owned||!x.for_sale","x.owned||!x.checkout_available||x.id!=='theme-stars'||storeOwner!==giftaleCloudUser||!storeSummary?.ready||storeOwn(x.id)"],
 ["storeRefresh()},5000)","storeRefresh()},30000)"]
];
for(const [a,b] of transforms)js=replace(js,a,b);
js=withWelcomeMail(slotStorage(js),replace);
new Function(js);
if(/\b(giftale_store|giftale-checkout)\b/.test(js))throw Error('Legacy purchase route detected');
writeFileSync(join(out,'core/store.js'),js);
const html=readFileSync(join(out,'index.html'),'utf8');
writeFileSync(join(out,'index.html'),replace(html,/core\/store\.js\?[^"]+/,'core/store.js?v='+createHash('sha256').update(js).digest('hex').slice(0,12)));
console.log('Development-only checkout rehearsal built. Normal build and production remain disabled.');
