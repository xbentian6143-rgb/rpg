// Guest purchase guidance only. Never bypass the existing purchase or account guards.
let storeGuestLinkPromptBusy=false;
function storeGuestLinkEligible(){
 return giftaleProduction&&giftaleHosted()&&!giftaleBetaProduction()&&window.v2GoogleEnabled===true&&
 !!giftaleCloudUser&&giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkKnownState==='guest'&&storeAvailable();
}
function storeGuestProductEligible(x){
 return !!x&&x.for_sale===true&&!x.revivalSeries&&(!x.revival||storyRevivalSaleOpen())&&
 !(x.kind==='theme'&&x.owned)&&Number.isFinite(Number(x.price_yen))&&Number(x.price_yen)>0&&storeGuestLinkEligible();
}
function storeGuestLinkButton(){
 return btn('Google連携して購入する','storeGuestLinkPrompt()',storeBusy||storeGuestLinkPromptBusy);
}
async function storeGuestLinkPrompt(){
 if(screen!=='shop'||storeBusy||storeGuestLinkPromptBusy||!storeGuestLinkEligible())return;
 const owner=giftaleCloudUser,client=giftaleCloudClient;
 storeGuestLinkPromptBusy=true;
 try{
  const ok=await giftaleDialog.ask('衣装や拠点テーマの購入にはGoogle連携が必要です。現在の冒険と購入したアイテムを守るため、Googleアカウントと連携しましょう。\n\nXなどのアプリ内ブラウザではGoogle認証が制限される場合があります。連携できない場合は、冒険データを消さずにアカウント連携画面の保護・復旧案内をご確認ください。',{title:'Google連携が必要です',yes:'Google連携する',no:'試着を続ける'});
  if(!ok||screen!=='shop'||storeBusy||owner!==giftaleCloudUser||client!==giftaleCloudClient||!storeGuestLinkEligible())return;
  // Use the current adventure's existing account dialog, not a new sign-in or cross-browser session.
  await giftaleAccountDialog();
 }finally{storeGuestLinkPromptBusy=false}
}
function storeGuestPurchaseButton(x,action){
 if(storeGuestProductEligible(x))return storeGuestLinkButton();
 return btn(x.checkout_available?'購入手続きへ':'試着のみ・購入準備中',action,!storeStripeDev()||storeBusy||!x.checkout_available);
}
function storeQuantityMarkup(x){
 if(!storeGuestProductEligible(x))return storeGuestOriginalQuantityMarkup(x);
 const unit=x.kind==='bundle'?'1セット':'1個';
 return '<p class="shop-detail-price">'+unit+' ¥'+Number(x.price_yen)+'</p>'+storeGuestLinkButton();
}
function storeShopPage(...args){
 const html=storeGuestOriginalShopPage(...args);
 if(!storeGuestLinkEligible())return html;
 return html.replace('</div><div class="shop-category-tabs"','</div><section class="panel"><strong>購入にはGoogle連携が必要です</strong><p class="muted">今の冒険をGoogleに連携すると、衣装や拠点テーマを購入できます。試着は未連携でも利用できます。</p>'+storeGuestLinkButton()+'</section><div class="shop-category-tabs"');
}
