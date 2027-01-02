// App-only release UX rehearsal. Loaded ONLY into development Sandbox assets.
// Retain server-owned counts, no local grants, no external checkout or new pass.
const launchShopBaseCatalog=storeCommerceRPC;
const launchShopBaseOpen=storeOpen;
const launchShopPrice=x=>x.applePrice?esc(x.applePrice):'販売準備中';
let launchShopQuoteOwner=null,launchShopAction=false;
storeCommerceRPC=async function(op){
 if(op!=='catalog')return launchShopBaseCatalog(op);
 const uid=giftaleCloudUser;
 const rows=await launchShopBaseCatalog('catalog');
 let offers=[];
 try{offers=await window.GiftaleAppleSandbox.offers()}catch{/* previews remain available */}
 if(uid!==giftaleCloudUser||!storeAvailable())throw Error('アカウントが切り替わりました');
 launchShopQuoteOwner=uid;
 const byId=new Map(offers.filter(x=>['consumable','nonConsumable'].includes(x.kind)).map(x=>[x.sku,x]));
 return rows.map(x=>{
  const offer=byId.get(x.id),kind=x.kind==='theme'?'nonConsumable':'consumable';
  const price=offer?.kind===kind&&x.for_sale===true&&!x.revival&&!x.revivalSeries&&typeof offer.displayPrice==='string'?offer.displayPrice:null;
  return {...x,applePrice:price,checkout_available:!!price&&storeOwner===uid&&storeSummary?.ready===true&&!(kind==='nonConsumable'&&x.owned)};
 });
};
storeOpen=function(kind,filter='outfit'){return launchShopBaseOpen(kind,filter==='membership'?'outfit':filter)};
storeFilterSet=function(v){if(!['outfit','theme'].includes(v))return;storeFilter=v;storeSub='bundle';render()};
storeGuestLinkEligible=()=>false;
storeGuestPurchaseButton=function(x,action){
 return btn(x.checkout_available?'Appleで購入':'販売準備中',action,storeBusy||!x.checkout_available);
};
storeQuantityMarkup=function(x){
 // A single item/set per operation for the first QA cohort. StoreKit shows its
 // own localized exact price and confirmation; no Web-tier arithmetic.
 const unit=x.kind==='bundle'?'セット':'個';
 return '<p class="shop-detail-stock">所持 '+(x.count||0)+unit+'</p><p class="shop-detail-price">1'+unit+' '+launchShopPrice(x)+'</p>'+storeGuestPurchaseButton(x,'storeDetailBuy()');
};
storeDetailBuy=async function(mode='full'){
 if(mode!=='full')return;
 const i=storeCatalog.findIndex(x=>x.id===storeDetailId);
 if(i>=0)await storeBuy(i,1,mode);
 storeDetailRender();
};
storeSetInfo=function(x){
 // Preserve parts/counts, omit Web pricing and missing-parts discount.
 return x.kind==='bundle'?'<details class="store-set-parts"><summary>'+x.parts.length+'点セット / 完成 '+(x.parts.length-x.missing)+'点</summary>'+x.parts.map(y=>'<div>'+esc(y.name)+'（所持 '+y.count+'個）</div>').join('')+'</details>':'';
};
storeMembershipPage=function(){
 return storeMembershipActive()?'<p>Giftaleパスの会員特典が有効です。期限：'+esc(storeDate(storeMembership().active_until))+'</p>':'<p>アプリからの新規登録は準備中です。</p>';
};
storeMembershipOffer=async function(){return giftaleDialog.notice('この機能はGiftaleパスの会員特典です。アプリからの新規登録は準備中です。')};
storeMembershipJoin=async()=>{};
storeMembershipPortal=async()=>{};
storeMembershipReturn=async()=>{};
storeMembershipMaybeCelebrate=()=>{};
storeStripeHistory=async()=>{};
storeStripeReturn=async()=>{};
storeGuestOriginalShopPage=function(){
 const categories=[['outfit','衣装'],['theme','テーマ']];
 if(storeFilter==='membership')storeFilter='outfit';
 return '<div class="shop-heading"><h2>ショップ</h2>'+storeTicketBadge()+'</div><div class="shop-category-tabs" role="group" aria-label="ショップのカテゴリ">'+categories.map(([k,n])=>'<button type="button" class="shop-category '+(storeFilter===k?'selected':'')+'" aria-pressed="'+(storeFilter===k)+'" onclick="storeFilterSet(\''+k+'\')">'+n+'</button>').join('')+'</div>'+
 (storeFilter==='outfit'?'<div class="shop-part-filter" role="group" aria-label="衣装の種類">'+Object.entries(storePartLabels).map(([k,n])=>'<button type="button" aria-pressed="'+(storeSub===k)+'" class="'+(storeSub===k?'selected':'')+'" onclick="storeSubSet(\''+k+'\')">'+(k==='bundle'?'シリーズ':n)+'</button>').join('')+'</div>':'')+
 (storeMessage?'<p class="shop-message" role="status">'+esc(storeMessage)+'</p>':'')+'<div class="store-grid">'+storeGridCards()+'</div>'+
 '<div class="shop-footer-actions">'+btn('購入を復元','launchShopRestore(true)',storeBusy)+btn('未完了購入を確認','launchShopRestore(false)',storeBusy)+btn('更新',"storeOpen('shop')",storeBusy)+btn('ホームへ',"go('home')",storeBusy)+'</div>';
};
async function launchShopRefresh(owner){
 if(owner!==giftaleCloudUser||!storeAvailable())throw Error('アカウントが切り替わりました');
 await storeRefresh(true);
 if(owner!==giftaleCloudUser||!storeAvailable())throw Error('アカウントが切り替わりました');
 storeCatalog=await storeRPC('catalog');
}
async function launchShopProtect(owner){
 if(!owner||owner!==giftaleCloudUser||!storeAvailable())throw Error('クラウド同期を確認してください。');
 if(!await window.GiftaleNativeAccounts.purchaseProtected()){
  storeDetailClose();
  await giftaleDialog.notice('購入した衣装やテーマを保護するため、先にAppleまたはGoogleで冒険を連携してください。');
  if(owner===giftaleCloudUser)await window.GiftaleNativeAccounts.open();
  return false;
 }
 if(owner!==giftaleCloudUser)throw Error('アカウントが切り替わりました');
 return true;
}
storeBuy=async function(i,quantity=1,mode='full'){
 if(launchShopAction||storeBusy||screen!=='shop'||quantity!==1||mode!=='full')return;
 const owner=giftaleCloudUser,x=storeCatalog[i];
 if(!x?.checkout_available||x.revival||x.revivalSeries||!x.for_sale||!x.applePrice||launchShopQuoteOwner!==owner||storeOwner!==owner)return;
 if(x.kind==='theme'&&(x.owned||storeOwn(x.id)))return;
 launchShopAction=true;let locked=false;
 try{
  if(!await launchShopProtect(owner))return;
  // Recheck the selection and account after the asynchronous protection check.
  if(storeBusy||screen!=='shop'||storeCatalog[i]!==x||owner!==giftaleCloudUser||!storeAvailable())return;
  locked=true;storeBusy=true;storeMessage='Apple決済の準備中…';storeDetailRender();render();
  const result=await window.GiftaleAppleSandbox.purchase(x.id,1,owner);
  if(owner!==giftaleCloudUser)return;
  if(result.status==='cancelled'){storeMessage='購入をキャンセルしました。';return}
  if(result.status==='pending'){storeMessage='承認待ちです。未完了購入を確認できます。';return}
  if(!['committed','already_committed'].includes(result.status))throw Error('購入確認待ち');
  await launchShopRefresh(owner);storeMessage='購入を確認しました。';
 }catch{if(owner===giftaleCloudUser)storeMessage='購入を確認できませんでした。再購入せず、未完了購入を確認してください。'}
 finally{launchShopAction=false;if(locked)storeBusy=false;if(owner===giftaleCloudUser&&screen==='shop'){render();storeDetailRender()}}
};
async function launchShopRestore(restore){
 if(launchShopAction||storeBusy||screen!=='shop')return;
 const owner=giftaleCloudUser;
 launchShopAction=true;let locked=false;
 try{
  if(!await launchShopProtect(owner)||storeBusy||owner!==giftaleCloudUser)return;
  locked=true;storeBusy=true;storeMessage='購入状況を確認中…';render();
  const result=await window.GiftaleAppleSandbox.reconcile(restore,owner);
  await launchShopRefresh(owner);
  storeMessage='確認 '+result.completed.length+'件／保留 '+result.deferred.length+'件';
 }catch{if(owner===giftaleCloudUser)storeMessage='購入状況を確認できませんでした。'}
 finally{launchShopAction=false;if(locked)storeBusy=false;if(owner===giftaleCloudUser&&screen==='shop')render()}
}
