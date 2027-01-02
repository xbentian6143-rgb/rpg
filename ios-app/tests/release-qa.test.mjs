import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createSandboxShop} from '../billing/apple-sandbox-shop.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
const token='20000000-0000-4000-8000-000000000001';
const item='games.giftale.app.item.star_held',pass='games.giftale.app.pass.monthly';
const tx=(productId,id)=>({productId,transactionId:id,signedTransaction:'signed.fixture.x',appAccountToken:token,quantity:1});
function fixture(){
 let user=owner;const events=[];
 const native={products:async({productIds})=>{events.push(['products',...productIds]);return {products:productIds.map(productId=>({productId,displayName:'Fixture',displayPrice:'¥100'}))}},purchase:async({productId})=>{events.push(['purchase',productId]);return {status:'verified',transaction:tx(productId,'1')}},unfinished:async()=>({transactions:[tx(item,'1'),tx(pass,'2')]}),restore:async()=>({transactions:[tx(item,'1'),tx(pass,'2')]}),finish:async({transactionId})=>{events.push(['finish',transactionId])}};
 const shop=createSandboxShop({oneTimeOnly:true,native,session:async()=>({userId:user,accessToken:'fixture'}),invoke:async(b)=>{
  if(b.op==='account')return {id:user,appAccountToken:token};
  if(b.op==='catalog')return {ready:true,products:[{sku:'star-held',productId:item,kind:'consumable'},{sku:'pass-monthly',productId:pass,kind:'subscription'}]};
  if(b.op==='prepare'){events.push(['prepare',b.sku]);return {id:'intent',kind:'consumable',productId:item,quantity:1,accountId:user,appAccountToken:token}}
  if(b.op==='confirm'){events.push(['confirm',b.transactionId]);return {status:'already_committed',accountId:user,productId:item,transactionId:b.transactionId,quantity:1}}
  throw Error('unsupported');
 }});
 return {shop,events,native,setUser:u=>user=u};
}
test('initial release: StoreKit catalog excludes pass; direct new pass cannot reach preparation or Apple sheet',async()=>{
 const f=fixture();assert.deepEqual((await f.shop.offers()).map(x=>x.sku),['star-held']);
 assert.deepEqual(f.events,[['products',item]]);
 await assert.rejects(f.shop.purchase('pass-monthly',1,owner));
 assert.ok(!f.events.some(x=>['prepare','purchase'].includes(x[0])));
});
test('restore and unfinished reconcile do not grant or finish deferred subscription',async()=>{
 for(const restore of [true,false]){
  const f=fixture(),r=await f.shop.reconcile({restore,expectedOwner:owner});
  assert.equal(r.completed.length,1);assert.deepEqual(r.deferred,['2']);
  assert.deepEqual(f.events,[['confirm','1'],['finish','1']]);
 }
});
test('switch before purchase or restore cannot use an unintended owner',async()=>{
 const f=fixture();f.setUser(other);await assert.rejects(f.shop.purchase('star-held',1,owner),/Account changed/);
 await assert.rejects(f.shop.reconcile({expectedOwner:owner}),/Account changed/);assert.deepEqual(f.events,[]);
});
test('normal shop uses localized quotes, no Web checkout, no external price or pass CTA',async()=>{
 const calls=[],rows=[{id:'star-held',kind:'held',for_sale:true,price_yen:100},{id:'theme-stars',kind:'theme',for_sale:true,owned:true},{id:'unregistered',kind:'held',for_sale:true,price_yen:200}];
 const box={window:{GiftaleAppleSandbox:{offers:async()=>[{sku:'star-held',kind:'consumable',displayPrice:'¥123'},{sku:'theme-stars',kind:'nonConsumable',displayPrice:'¥456'}],purchase:async(...arg)=>{calls.push(arg);return {status:'committed'}}},GiftaleNativeAccounts:{purchaseProtected:async()=>true}},
  giftaleCloudUser:owner,storeOwner:owner,storeAvailable:()=>true,storeSummary:{ready:true},storeBusy:false,screen:'shop',storeCatalog:[],storeDetailId:'star-held',storeMessage:'',storeFilter:'outfit',storeSub:'bundle',storePartLabels:{},storeCommerceRPC:async()=>rows,storeOpen:()=>{},storeFilterSet:()=>{},storeGuestLinkEligible:()=>{},storeGuestPurchaseButton:()=>{},storeQuantityMarkup:()=>{},storeDetailBuy:()=>{},storeSetInfo:()=>{},storeMembershipPage:()=>{},storeMembershipOffer:()=>{},storeMembershipJoin:()=>{},storeMembershipPortal:()=>{},storeMembershipReturn:()=>{},storeMembershipMaybeCelebrate:()=>{},storeStripeHistory:()=>{},storeStripeReturn:()=>{},storeGuestOriginalShopPage:()=>{},storeBuy:()=>{},storeOwn:()=>false,storeDetailRender:()=>{},render:()=>{},storeRefresh:async()=>{},storeRPC:async()=>box.storeCommerceRPC('catalog'),storeTicketBadge:()=>'',storeGridCards:()=>'',esc:x=>String(x),btn:(label,action,disabled)=>label+' '+action+(disabled?' disabled':''),storeMembershipActive:()=>false};
 runInNewContext(read('billing/release-qa-shop.js'),box);
 box.storeCatalog=await box.storeCommerceRPC('catalog');
 assert.equal(box.storeCatalog[0].applePrice,'¥123');assert.equal(box.storeCatalog[0].checkout_available,true);assert.equal(box.storeCatalog[1].checkout_available,false);assert.equal(box.storeCatalog[2].checkout_available,false);
 assert.match(box.storeQuantityMarkup(box.storeCatalog[0]),/¥123/);assert.doesNotMatch(box.storeQuantityMarkup(box.storeCatalog[0]),/¥100/);
 assert.doesNotMatch(box.storeGuestOriginalShopPage(),/Stripe|月額パス|Apple決済テスト/);
 await box.storeBuy(2,1,'full');await box.storeBuy(0,1,'complete');await box.storeBuy(0,2,'full');assert.deepEqual(calls,[]);
 await box.storeBuy(0,1,'full');assert.deepEqual(calls,[['star-held',1,owner]]);
 assert.equal(box.storeMessage,'購入を確認しました。');
});
test('generated release QA assets are development-only and no Stripe calls become enabled',()=>{
 const m=JSON.parse(read('www-ios/mobile-build.json'));
 if(!m.releaseQA)return;
 assert.equal(m.billing,false);assert.equal(m.cloudProject,'nzwlwmeqlpbqkkadvuua');assert.equal(m.appleSandbox,true);assert.equal(m.nativeAccounts,true);
 const h=read('www-ios/index.html'),s=read('www-ios/'+m.sourceStore);
 assert.ok(h.indexOf('window.GiftaleReleaseQA=true')<h.indexOf('src="native-accounts.js?v='));
 assert.doesNotMatch(s,/Apple決済テスト/);assert.match(s,/function storeStripeDev\(\)\{return false\}/);
 assert.match(s,/async function storeStripeCall\(\)\{throw Error/);assert.match(s,/function storeStripeRedirect\(\)\{throw Error/);
 assert.match(s,/App-only release UX rehearsal/);
 assert.match(read('ios/App/App/GiftaleStoreKitPlugin.swift'),/#if GIFTALE_LAUNCH_QA/);
 assert.match(read('ios/App/App/GiftaleAccountPlugin.swift'),/game_center_deferred/);
});
