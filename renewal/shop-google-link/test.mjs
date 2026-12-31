import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {patchShop} from './apply.mjs';
const helper=readFileSync(new URL('./guest-link.js',import.meta.url),'utf8');
let calls=0,ask=0,allow=true,hook=null;
const ctx=vm.createContext({
 giftaleProduction:true,giftaleHosted:()=>true,giftaleBetaProduction:()=>false,
 window:{v2GoogleEnabled:true},giftaleCloudUser:'guest',giftaleLinkKnownUser:'guest',giftaleLinkKnownState:'guest',giftaleCloudClient:{},
 storeAvailable:()=>true,storeStripeDev:()=>false,storeBusy:false,screen:'shop',storyRevivalSaleOpen:()=>true,
 btn:(label,action,disabled)=>JSON.stringify({label,action,disabled}),
 giftaleDialog:{ask:async()=>{ask++;hook?.();return allow}},
 giftaleAccountDialog:async()=>{calls++},
 storeGuestOriginalQuantityMarkup:()=> 'original quantity',
 storeGuestOriginalShopPage:()=>'<div class="shop-heading"><h2>ショップ</h2></div><div class="shop-category-tabs">original</div>',
});
vm.runInContext(helper,ctx);
const item={kind:'bundle',for_sale:true,price_yen:600,checkout_available:false};
assert(ctx.storeQuantityMarkup(item).includes('Google連携して購入する'));
assert(ctx.storeShopPage().includes('</div><section class="panel"><strong>購入にはGoogle連携が必要です'));
assert.equal(JSON.parse(ctx.storeGuestPurchaseButton({...item,kind:'theme'},'pay')).disabled,false);
assert.equal(ctx.storeGuestProductEligible({...item,for_sale:false}),false);
assert.equal(ctx.storeGuestProductEligible({...item,kind:'theme',owned:true}),false);
assert.equal(ctx.storeGuestProductEligible({...item,revivalSeries:true}),false);
ctx.storyRevivalSaleOpen=()=>false;assert.equal(ctx.storeGuestProductEligible({...item,revival:true}),false);
ctx.storyRevivalSaleOpen=()=>true;
allow=false;await ctx.storeGuestLinkPrompt();assert.equal(calls,0);assert.equal(ask,1);
allow=true;await ctx.storeGuestLinkPrompt();assert.equal(calls,1);
hook=()=>{ctx.giftaleCloudUser='changed'};await ctx.storeGuestLinkPrompt();assert.equal(calls,1);hook=null;
ctx.giftaleCloudUser='guest';ctx.giftaleLinkKnownState='unknown';assert.equal(ctx.storeQuantityMarkup(item),'original quantity');
ctx.giftaleLinkKnownState='linked';ctx.storeStripeDev=()=>true;
assert.equal(ctx.storeQuantityMarkup(item),'original quantity');
assert.equal(JSON.parse(ctx.storeGuestPurchaseButton({...item,checkout_available:true},'pay')).action,'pay');
ctx.giftaleLinkKnownState='guest';ctx.storeAvailable=()=>false;assert.equal(ctx.storeQuantityMarkup(item),'original quantity');
ctx.storeAvailable=()=>true;ctx.giftaleBetaProduction=()=>true;assert.equal(ctx.storeQuantityMarkup(item),'original quantity');
const root=process.argv[2];
if(root){
 const read=f=>readFileSync(join(root,f),'utf8');
 const old=read('core/store-checkout-telemetry-v1.js'),next=read('core/store-shop-google-link-v1.js');
 assert.equal(next,patchShop(old));
 new vm.Script(next);
 for(const name of ['storeBuy','storeStripeCall','storeStripeRedirect','storeMembershipJoin']){
  const from=s=>{const i=s.indexOf('function '+name+'(');assert(i>=0);const end=s.indexOf('\n}',i);assert(end>i,name);return s.slice(i,end+2)};
  assert.equal(from(next),from(old),name);
 }
 const html=read('index.html');assert.equal(html,read('notice-check-20261225-v3.html'));
 const notes=read('data/release-notes.js');
 assert(notes.includes('shop-google-link-20261230'));
 assert(html.includes('src="data/release-notes.js?v='+createHash('sha256').update(notes).digest('hex').slice(0,12)+'"'));
 assert(html.includes('src="core/store-shop-google-link-v1.js?v='+createHash('sha256').update(next).digest('hex').slice(0,12)+'"'));
}
console.log('PASS guest CTA, linked and unready paths, unavailable products, cancel, owner-change and current-adventure linking');
