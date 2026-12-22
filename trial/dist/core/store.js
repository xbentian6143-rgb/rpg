// Development-only inbox and shop. Ownership is held by the server, not the save.
var storeSummary=null,storeOwner=null,storeBusy=false,storePoll=null,storeInbox=[],storeCatalog=[],storeOpened=null,storeMessage='',storeFilter='outfit';
function storeEnabled(){return true}
function storeAvailable(){return storeEnabled()&&giftaleCloudReady&&!giftaleCloudConflict&&!giftaleResetting&&!!giftaleCloudClient}
async function storeRPC(op,arg={}){if(!giftaleHosted()){if(op==='catalog')return storeWardrobeCatalog(renewalStoreCatalog);if(op==='summary')return {owned:[],unread:0,friends:0,linked:false};if(op==='inbox')return [];throw Error('開発版では通信機能は未接続です')}if(giftaleBetaProduction()&&op==='buy_test')throw Error('βテスト中は購入できません');if(!storeAvailable())throw Error('クラウド同期を確認してください');let q=await giftaleCloudClient.rpc('giftale_store',{op,arg});if(q.error)throw Error(q.error.message);return op==='catalog'?storeWardrobeCatalog(q.data,true):q.data}
function storeBadge(n,id){return '<span class="home-notice-badge" id="'+id+'"'+(n>0?'':' hidden')+' aria-label="'+(Number(n)||0)+'件">'+(n>99?'99+':Number(n)||0)+'</span>'}
// Keep both historical purchase IDs valid without rewriting server entitlements.
function storeFootwearId(id){return id.replace(/-legColor$/,'-shoeColor')}
function storeOwn(id){
 const ids=storeSummary?.owned;
 if(!id||!ids||!storeEnabled()||storeOwner!==giftaleCloudUser)return false;
 const key=storeFootwearId(id),bundle=storeBundleOf.get(key);
 return ids.includes(key)||!!(bundle&&ids.includes(bundle))||(key.endsWith('-shoeColor')&&ids.includes(key.replace(/-shoeColor$/,'-legColor')));
}
function storePartPrice(x){return Number(x.price_yen??(['outfit','footwear'].includes(x.kind)?200:100))}

// The catalogue is read-only. Merge the two old rows independently in each
// list, so an item costs the same whether viewed alone or inside a bundle.
function storeWardrobeCatalog(raw,quoted=false){
 const owned=new Set(),items=new Map();
 const footwear=new Map(cosmeticParts('footwear').map(p=>[p.id,p]));
 for(const item of raw){
  for(const part of [item,...(item.parts||[])]){
   if(item.owned||part.owned||storeOwn(part.id))owned.add(storeFootwearId(part.id));
   if(!items.has(part.id)||part===item)items.set(part.id,part);
  }
 }
 function products(rows){
  const byId=new Map(rows.map(x=>[x.id,x]));
  return rows.flatMap(x=>{
   const id=storeFootwearId(x.id),have=owned.has(id);
   if(x.kind==='bundle'){
    const parts=products(x.parts);
    const missing=parts.filter(p=>!p.owned).length;
    const credit=parts.reduce((sum,p)=>sum+(p.owned?storePartPrice(p):0),0);
    // Only simulate discounts for the offline catalogue. A server quote takes precedence.
    const price=quoted&&x.effective_price!=null?x.effective_price:Math.max(0,x.price_yen-credit);
    const description=x.description?.replace(/[0-9]+点/,parts.length+'点');
    return [{...x,parts,description,missing,owned:have||missing===0,
     effective_price:missing?price:0}];
   }
   if(x.kind==='legColor'||x.kind==='shoeColor'){
    if(x.kind==='legColor'&&byId.has(id))return [];
    const legId=id.replace(/-shoeColor$/,'-legColor');
    const shoe=byId.get(id)||items.get(id),leg=byId.get(legId)||items.get(legId);
    const part=footwear.get(id);
    const price=(leg?storePartPrice(leg):0)+(shoe?storePartPrice(shoe):0);
    return [{...x,id,kind:'footwear',asset:part?.v??shoe?.asset,name:part?.name??x.name,
     price_yen:price,effective_price:have?0:price,owned:have}];
   }
   const kind=x.kind==='accessory'&&wardrobeSlots.isEarring(Number(x.asset))?'earring':x.kind;
   return [{...x,kind,owned:have}];
  });
 }
 return products(raw);
}
function storeOutfitAllowed(v){if(pioneerPart('outfit',v))return pioneerOwned('outfit',v);let ordinary=storyWardrobeItem('outfit',v);if(ordinary)return storyWardrobeOwned(ordinary);let part=endgamePart('outfit',v);if(part)return endgameLootOwned(p,part);return Number.isInteger(v)&&v>=0&&(storeOwn(({6:'outfit-star',7:'outfit-rose',8:'outfit-moon'})[v])||v>=9&&cosmeticParts('outfit').some(x=>x.v===v&&storeOwn(x.id)))}
function storeOutfitChoices(){let items=wardrobeOutfitItems(),ids=Object.keys(items).map(Number).filter(storeOutfitAllowed);return wardrobeRow('衣装','outfit',ids,ids.map(i=>items[i][0]))+(storeEnabled()?'<p class="muted">入手済みの衣装のみ表示しています。</p>':'')}
const giftaleWorldThemes=[["classic","標準"],["abyss","深淵"],["stars","星詠み"],["parchment","古代魔導書"],["sakura","東方幻想"],["holy","白銀の神殿"],["forest","精霊の森"],["ocean","蒼海の王国"],["flame","紅蓮の帝国"],["frost","氷雪の城"],["clockwork","機巧都市"],["dream","夢幻の庭"],["aurora","極光の夜"]];
function storeThemeAllowed(v){return giftaleWorldThemes.some(([k])=>k===v)&&(['classic','abyss'].includes(v)||storeOwn('theme-'+v))}
function storeSetFriendCount(links){if(!storeEnabled())return;storeSummary??={};storeSummary.friends=links.filter(x=>!x.accepted&&x.incoming).length;storePaintBadges()}
function storePaintBadges(){for(let [id,n] of [['giftale-friend-badge',storeSummary?.friends||0],['giftale-mail-badge',storeSummary?.unread||0]]){let el=document.getElementById(id);if(!el)continue;el.hidden=!n;el.textContent=n>99?'99+':n;el.setAttribute('aria-label',n+'件')}}
var storeRefreshTask=null;
async function storeRefresh(force=false){if(navigator.onLine===false||!storeAvailable())return;if(storeRefreshTask){await storeRefreshTask;if(!force)return;}if(!storeAvailable())return;let uid=giftaleCloudUser;let task=(async()=>{try{let x=await storeRPC('summary');if(uid!==giftaleCloudUser||!storeAvailable())return;storeSummary=x;storeOwner=uid;storePaintBadges();if(document.body)document.body.dataset.world=giftaleTheme('world')}catch(e){console.warn('notice refresh',e)}})();storeRefreshTask=task;try{await task}finally{if(storeRefreshTask===task)storeRefreshTask=null}}

let storeCheckoutReturnHandled=false;
function storeStripeDev(){return giftaleHosted()&&location.hostname==='develop.rpg-7gh.pages.dev'}
async function storeStripeCall(op,arg={}){
 if(!storeStripeDev()||!storeAvailable())throw Error('クラウド同期を確認してください');
 let owner=giftaleCloudUser;let q=await giftaleCloudClient.functions.invoke('giftale-checkout',{body:{op,...arg}});
 if(owner!==giftaleCloudUser||!storeAvailable())throw Error('アカウントが切り替わりました');
 if(q.error){let data;try{data=await q.error.context?.json()}catch{}throw Error(data?.error||'Stripeのテスト設定・通信状況を確認してください')}
 return q.data
}
function storeStripeStatusLabel(s){return ({pending:'決済待ち',paid:'入手済み',expired:'取消・期限切れ',failed:'決済失敗',review:'返金・異議申立て（確認中）'})[s]||'確認中'}
async function storeStripeHistory(){
 if(storeBusy||!storeStripeDev())return;
 storeBusy=true;try{
  let q=await storeStripeCall('status');await storeRefresh(true);storeCatalog=await storeRPC('catalog');
  let h=await storeStripeCall('history'),d=document.createElement('dialog');storeMessage='';d.className='guide-dialog';
  d.innerHTML='<h2>テスト購入履歴</h2>'+((h.orders||[]).map(o=>'<p>'+esc(o.product_name)+' / ¥'+Number(o.amount)+' / '+esc(storeStripeStatusLabel(o.status))+'</p>').join('')||'<p>購入履歴はありません。</p>')+(q.order?.status==='pending'?'<p>決済待ちの注文があります。</p>'+(q.url?'<button data-resume>決済を再開</button><button data-cancel>未完了注文を取り消す</button>':'<p>決済結果を確認中です。</p>'):'')+'<button data-close>閉じる</button>';
  d.querySelector('[data-close]').onclick=()=>d.close();let resume=d.querySelector('[data-resume]');if(resume)resume.onclick=()=>storeStripeRedirect(q.url,q.order);
  let cancel=d.querySelector('[data-cancel]');if(cancel)cancel.onclick=async()=>{if(!confirm('未完了のテスト注文を取り消しますか？'))return;cancel.disabled=true;try{let r=await storeStripeCall('cancel',{order:q.order.id});storeMessage=storeStripeStatusLabel(r.order?.status);d.close();await storeOpen('shop')}catch(e){cancel.disabled=false;alert(e.message)}};
  d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()
 }catch(e){storeMessage=e.message}finally{storeBusy=false;if(screen==='shop')render()}
}
function storeStripeRedirect(url,order){let u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='checkout.stripe.com')throw Error('決済URLが不正です');if(order?.id)try{sessionStorage.setItem('giftale-stripe-return',JSON.stringify({id:order.id,uid:giftaleCloudUser}))}catch{}location.assign(u.href)}
function storePurchaseComplete(order){
 if(order?.status!=='paid'||screen!=='shop')return;
 let x=storeCatalog.find(x=>x.id===storeFootwearId(order.product_id||'')),theme=x?.kind==='theme',d=document.createElement('dialog');d.className='guide-dialog purchase-complete';
 let art=x?(theme?storeThemePreview(x.asset,true):x.kind==='bundle'?avatarSVG(storeTryAppearance(x),true):wardrobePartSVG(playerAvatar(),x.kind,storeAssetValue(x))):'';
 d.innerHTML='<div class="purchase-mark" aria-hidden="true">✓</div><h2>購入完了</h2>'+(art?'<div class="purchase-art">'+art+'</div>':'')+'<h3>'+esc(order.product_name)+'</h3><p class="muted">テスト決済 ¥'+Number(order.amount)+' ／ 入手済み</p><div class="purchase-actions">'+(x?'<button class="purchase-primary" data-wardrobe>'+(theme?'テーマ設定へ':'着せ替えへ')+'</button>':'')+'<button data-continue>買い物を続ける</button></div>';
 d.querySelector('[data-continue]').onclick=()=>d.close();let goTo=d.querySelector('[data-wardrobe]');if(goTo)goTo.onclick=()=>{d.close();if(theme)go('themes');else playerAppearanceEdit()};
 d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()
}
async function storeStripeReturn(){
 if(storeCheckoutReturnHandled||!storeStripeDev()||!storeAvailable())return;
 let u=new URL(location.href),mode=u.searchParams.get('giftale_checkout');if(!['return','cancel'].includes(mode))return;
 let saved;try{saved=JSON.parse(sessionStorage.getItem('giftale-stripe-return')||'null')}catch{}
 let id=saved?.uid===giftaleCloudUser?saved.id:null;
 storeCheckoutReturnHandled=true;u.searchParams.delete('giftale_checkout');history.replaceState(null,'',u.href);
 await storeOpen('shop');if(screen!=='shop')return;
 if(!id){await storeStripeHistory();return}
 storeBusy=true;let order;try{let q=await storeStripeCall('status',{order:id});await storeRefresh(true);storeCatalog=await storeRPC('catalog');order=q.order;storeMessage=order?.status==='paid'?'':mode==='cancel'?'決済画面から戻りました。購入履歴から再確認できます。':'決済状況：'+storeStripeStatusLabel(order?.status);try{sessionStorage.removeItem('giftale-stripe-return')}catch{}}
 catch(e){storeMessage=e.message}finally{storeBusy=false;if(screen==='shop')render()}
 if(mode==='return'&&order?.status==='paid')storePurchaseComplete(order)
}
function storeStart(){if(!storeEnabled())return;if(!storePoll){storePoll=setInterval(()=>{if(document.visibilityState==='visible')storeRefresh()},5000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')storeRefresh()});window.addEventListener('online',storeRefresh)}storeRefresh();storeStripeReturn()}
function storeDate(v){let d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'}):''}
async function storeOpen(kind,filter='outfit'){if(!storeEnabled()||storeBusy||!['inbox','shop'].includes(kind))return;if(kind==='shop'&&screen!=='shop'){storeFilter=['outfit','theme','owned'].includes(filter)?filter:'outfit';storeSub='bundle'}screen=kind;storeOpened=null;storeMessage='読み込み中…';storeBusy=true;render();try{await storeRefresh();if(kind==='inbox')storeInbox=await storeRPC('inbox');else storeCatalog=await storeRPC('catalog');storeMessage=''}catch(e){storeMessage=e.message;if(kind==='inbox')storeInbox=[];else storeCatalog=[]}finally{storeBusy=false;if(screen===kind)render()}}
async function storeRead(i){if(storeBusy||screen!=='inbox'||!storeInbox[i])return;let n=storeInbox[i];storeOpened=n.id;storeBusy=true;render();try{await storeRPC('read',{id:n.id});n.read=true;await storeRefresh(true);storeMessage=''}catch(e){storeMessage=e.message}finally{storeBusy=false;if(screen==='inbox')render()}}
async function storeClaim(i){let n=storeInbox[i];if(storeBusy||screen!=='inbox'||!n||!n.gift_id||n.claimed)return;storeBusy=true;try{await storeRPC('claim',{id:n.id});n.read=true;n.claimed=true;await storeRefresh(true);storeMessage='';queueGuide(n.gift+'を受け取りました！','着せ替え・ゲームテーマ設定から使用できます。')}catch(e){storeMessage=e.message}finally{storeBusy=false;if(screen==='inbox')render()}}
function storeInboxPage(){let cat={info:'運営情報',dungeon:'ダンジョン',event:'イベント',costume:'衣装'};return '<h2>お知らせ</h2><p class="muted">運営からのお知らせ・プレゼント</p>'+panel('<strong>未読 '+(storeSummary?.unread??'—')+' 件 / 未受取 '+(storeSummary?.unclaimed??'—')+' 件</strong>'+btn('更新',"storeOpen('inbox')",storeBusy))+(storeMessage?'<p role="status">'+esc(storeMessage)+'</p>':'')+(storeInbox.length?storeInbox.map((n,i)=>panel('<div class="store-mail-meta"><span>'+esc(cat[n.category]||'お知らせ')+'</span><small>'+esc(storeDate(n.published_at))+'</small>'+(!n.read?'<span class="store-unread">未読</span>':'')+(n.gift_id&&!n.claimed?'<span class="store-unread">プレゼント</span>':'')+'</div><strong>'+esc(n.title)+'</strong>'+(storeOpened===n.id?'<p class="store-mail-body">'+esc(n.body)+'</p>'+(n.gift_id?'<div class="store-gift">🎁 '+esc(n.gift)+(n.claimed?'　受取済み':btn('受け取る','storeClaim('+i+')',storeBusy))+'</div>':'')+btn('閉じる',"storeOpened=null;render()",storeBusy):btn('読む','storeRead('+i+')',storeBusy)))).join(''):'<p class="muted">お知らせはありません。</p>')+btn('ホームへ',"go('home')",storeBusy)}
function storeFilterSet(v){if(!['outfit','theme','owned'].includes(v))return;storeFilter=v;storeSub='bundle';render()}
function storeAssetValue(x){return x.kind==='footwear'?x.asset:Number(x.asset)}
function storeTryAppearance(x,combine=false){
 let a=wardrobeSlots.upgrade(playerAvatar());
 if(!combine)a={...a,outfit:0,hat:0,cape:0,accessory:0,earring:0,held:0,aura:0,footwear:wardrobeSlots.starter};
 if(x.kind==='bundle'){
  const set=cosmeticSets.find(t=>t.id===x.asset);
  if(set)return cosmeticSetAppearance(a,set);
 }else if(['outfit','hat','cape','earring','accessory','held','footwear'].includes(x.kind)){
  a[x.kind]=storeAssetValue(x);
 }
 return a;
}

function storeThemeName(key){return giftaleWorldThemes.find(([k])=>k===key)?.[1]||'標準'}
function storeThemePreview(key,compact=false){
 key=giftaleWorldThemes.some(([k])=>k===key)?key:'classic';
 return '<span class="giftale-theme-sample '+(compact?'theme-mini':'theme-full')+'" data-world="'+key+'" role="img" aria-label="'+esc(storeThemeName(key))+'の画面見本：背景、見出し、本文、パネル、通常ボタン、強調ボタン、選択中タブ、ナビ">'+
 '<span class="theme-sample-logo">Giftale</span>'+
 '<span class="theme-sample-panel theme-sample-hero"><span class="theme-sample-kicker">冒険の記録</span><span class="theme-sample-heading">自分の才能を見つける旅</span><span class="theme-sample-muted">魔法を育て、世界を巡ろう。</span></span>'+
 '<span class="theme-sample-primary">冒険へ出発 ›</span>'+
 '<span class="theme-sample-actions"><span class="theme-sample-control">魔法書</span><span class="theme-sample-control">着せ替え</span></span>'+
 '<span class="theme-sample-tabs"><span class="theme-sample-control theme-sample-selected">探索</span><span class="theme-sample-control">仲間</span></span>'+
 '<span class="theme-sample-nav">'+giftaleNavLinks.map(([key,label,mark])=>'<span class="theme-sample-nav-item'+(key==='home'?' current':'')+'">'+mark+'<span>'+label+'</span></span>').join('')+'</span></span>'
}
function storeThemeCompare(x){
 let current=giftaleTheme('world');
 return '<div class="theme-compare-grid"><div><span class="theme-compare-label">現在のテーマ</span><span class="theme-compare-name">'+esc(storeThemeName(current))+'</span>'+storeThemePreview(current)+'</div><div><span class="theme-compare-label">選択したテーマ</span><span class="theme-compare-name">'+esc(storeThemeName(x.asset))+'</span>'+storeThemePreview(x.asset)+'</div></div><p class="muted theme-compare-note">実際のテーマの背景・文字色・ボタン・枠線を使用した画面見本です。購入前に設定や装備が変わることはありません。</p>'
}
function storeProductPreview(x){if(x.kind==='theme')return storeThemePreview(x.asset,true);return '<div class="store-preview">'+avatarSVG(storeTryAppearance(x),true)+'</div>'}
var storeDetailDialog=null,storeDetailId=null,storeTryCombine=true;
function storeDetailOpen(i){if(storeBusy||screen!=='shop'||!storeCatalog[i])return;storeDetailDialog?.close();let d=document.createElement('dialog');d.className='guide-dialog shop-detail-dialog';d.setAttribute('aria-label',storeCatalog[i].kind==='theme'?'テーマ詳細・プレビュー':'商品詳細・試着');storeDetailDialog=d;storeDetailId=storeCatalog[i].id;storeTryCombine=true;d.addEventListener('close',()=>{d.remove();if(storeDetailDialog===d){storeDetailDialog=null;storeDetailId=null}});document.body.append(d);storeDetailRender();d.showModal()}
function storeDetailClose(){if(storeBusy)return;storeDetailDialog?.close()}
function storeDetailMode(combine){storeTryCombine=!!combine;storeDetailRender()}
function storeDetailRender(){let d=storeDetailDialog,x=storeCatalog.find(x=>x.id===storeDetailId);if(!d||!x)return;let clothing=x.kind!=='theme';let price=Number(x.effective_price??x.price_yen);let compare=clothing?'<div class="shop-try-grid"><div><small>現在の姿</small><div class="shop-try-avatar">'+avatarSVG(playerAvatar())+'</div></div><div><small>試着後</small><div class="shop-try-avatar">'+avatarSVG(storeTryAppearance(x,storeTryCombine))+'</div></div></div>'+(x.kind==='bundle'?'<p class="muted">セットの一括装着後の姿です。セット外の帽子・マント・耳飾り・装飾・持ち物は外れます。</p>':'<div class="shop-try-modes"><button class="'+(storeTryCombine?'chosen':'')+'" aria-pressed="'+storeTryCombine+'" onclick="storeDetailMode(true)">今の衣装に合わせる</button><button class="'+(!storeTryCombine?'chosen':'')+'" aria-pressed="'+!storeTryCombine+'" onclick="storeDetailMode(false)">商品だけ確認</button></div>')+'<p class="muted">試着はプレビューです。実際の装備は変わりません。</p>':storeThemeCompare(x);
d.innerHTML='<header class="shop-detail-header"><h2>'+esc(storeDetailTitle(x))+'</h2><button class="shop-detail-close" aria-label="閉じる" onclick="storeDetailClose()" '+(storeBusy?'disabled':'')+'>×</button></header>' +storeFamilySwatches(x)+storeDetailSelectedName(x)+compare+'<p>'+esc(x.description)+'</p>'+storeSetInfo(x)+'<p class="shop-detail-price">'+(x.owned?'入手済み':'予定価格 ¥'+price)+'</p>'+(x.owned?btn(clothing?'着せ替えへ':'テーマ設定へ','storeDetailToWardrobe()',storeBusy):btn(!giftaleHosted()?'決済未接続':giftaleBetaProduction()?'β期間中は購入不可':'Stripeテスト購入','storeDetailBuy()',!giftaleHosted()||giftaleBetaProduction()||storeBusy||!x.for_sale))+(storeMessage?'<p role="status">'+esc(storeMessage)+'</p>':'')+'<button onclick="storeDetailClose()" '+(storeBusy?'disabled':'')+'>閉じる</button>'}
function storeDetailToWardrobe(){let x=storeCatalog.find(x=>x.id===storeDetailId);if(!x?.owned||storeBusy)return;storeDetailClose();if(x.kind==='theme')go('themes');else playerAppearanceEdit()}
async function storeDetailBuy(){let i=storeCatalog.findIndex(x=>x.id===storeDetailId);if(i<0||storeBusy)return;await storeBuy(i);storeDetailRender()}

function storeShopPage(){return '<h2>ショップ</h2><p class="muted">'+(!giftaleHosted()?'試遊版では商品の閲覧と試着ができます。表示は予定価格で、購入はできません。':giftaleBetaProduction()?'βテスト中は閲覧・試着のみ。表示価格は予定価格で、購入・決済はできません。':'Stripeサンドボックス：テストカード専用。実際の決済は発生しません。')+'</p>'+panel('<div class="store-tabs">'+[['outfit','衣装'],['theme','テーマ'],['owned','入手済み']].map(([k,n])=>'<button class="'+(storeFilter===k?'chosen':'')+'" onclick="storeFilterSet(\''+k+'\')">'+n+'</button>').join('')+'</div>')+(storeFilter==='outfit'?'<div class="store-subtabs">'+Object.entries(storePartLabels).map(([k,n])=>'<button class="'+(storeSub===k?'chosen':'')+'" onclick="storeSubSet(\''+k+'\')">'+n+'</button>').join('')+'</div>':'')+(storeMessage?'<p role="status">'+esc(storeMessage)+'</p>':'')+'<div class="store-grid">'+storeGridCards()+'</div>'+(storeStripeDev()?btn('テスト購入履歴・決済確認','storeStripeHistory()',storeBusy):'')+btn('更新',"storeOpen('shop')",storeBusy)+btn('ホームへ',"go('home')",storeBusy)}
async function storeBuy(i){
 if(!storeStripeDev()||giftaleBetaProduction())return;let x=storeCatalog[i];
 if(storeBusy||screen!=='shop'||!x||x.owned||!x.for_sale)return;
 if(!storeSummary?.linked){storeMessage='購入にはGoogle連携が必要です';storeDetailRender();return}
 let price=Number(x.effective_price??x.price_yen);if(price<50){storeMessage='最低決済金額は50円です';storeDetailRender();return}
 if(!confirm(x.name+'をStripeでテスト購入しますか？ ¥'+price+'。実際の支払いは発生しません。'))return;
 storeBusy=true;if(storeDetailDialog)storeDetailRender();
 try{let q=await storeStripeCall('start',{product:x.id,expected_amount:price});if(q.url){storeStripeRedirect(q.url,q.order);return}await storeRefresh(true);storeCatalog=await storeRPC('catalog');storeMessage=storeStripeStatusLabel(q.order?.status)}
 catch(e){storeMessage=e.message}finally{storeBusy=false;if(screen==='shop')render()}
}


var cosmeticSets=[{"id":"sage","name":"白銀の賢者","parts":[["outfit",9,"白銀の法衣"],["legColor","#cbd2df","白銀の下衣"],["shoeColor","#8593b0","白銀の靴"],["hat",4,"白銀の魔道帽"],["held",8,"月晶の杖"]]},{"id":"knight","name":"紅蓮の戦士","parts":[["outfit",10,"紅蓮の鎧"],["legColor","#5b2934","紅蓮の下衣"],["shoeColor","#6d3542","紅蓮の靴"],["cape",3,"紅蓮のマント"],["held",9,"紅蓮の剣"]]},{"id":"forest","name":"森の精霊使い","parts":[["outfit",11,"精霊の旅装"],["legColor","#456d48","精霊の下衣"],["shoeColor","#755a39","精霊の靴"],["hat",5,"精霊の帽子"],["accessory",3,"翡翠の耳飾り"]]},{"id":"star","name":"星詠みの魔道士","parts":[["outfit",6,"星詠みのローブ"],["hat",13,"星詠みの帽子"],["legColor","#293759","星詠みの下衣"],["shoeColor","#394b83","星詠みの靴"],["held",11,"星辰の杖"]]},{"id":"rose","name":"薔薇の魔道士","parts":[["outfit",7,"薔薇の魔道士服"],["hat",14,"薔薇の帽子"],["legColor","#6f2d48","薔薇の下衣"],["shoeColor","#a64b63","薔薇の靴"],["held",12,"薔薇の杖"]]},{"id":"moon","name":"月影の旅人","parts":[["outfit",8,"月影の旅装"],["hat",15,"月影の頭巾"],["legColor","#41495e","月影の下衣"],["shoeColor","#737e96","月影の靴"],["held",13,"月影の杖"]]}],storeSub='bundle';
const giftaleAtelier=[{"id":"atelier-armor-silver","family":"armor","style":0,"c":"#a5aec8","d":"#405d93","t":"#eac98a","parts":[["outfit",40,"銀青の騎士・胸甲"],["hat",200,"銀青の騎士・羽飾りの兜"],["legColor","#343e59","銀青の騎士・脚甲"],["shoeColor","#747f9b","銀青の騎士・鉄靴"],["cape",200,"銀青の騎士・騎士の外套"],["held",200,"銀青の騎士・騎士剣"]]},{"id":"atelier-armor-crimson","family":"armor","style":0,"c":"#a3424d","d":"#71313f","t":"#efbf75","parts":[["outfit",41,"紅の騎士・胸甲"],["hat",201,"紅の騎士・羽飾りの兜"],["legColor","#562e39","紅の騎士・脚甲"],["shoeColor","#a26d49","紅の騎士・鉄靴"],["cape",201,"紅の騎士・騎士の外套"],["held",201,"紅の騎士・騎士剣"]]},{"id":"atelier-armor-onyx","family":"armor","style":0,"c":"#3e394a","d":"#52405d","t":"#e6bd64","parts":[["outfit",42,"黒金の騎士・胸甲"],["hat",202,"黒金の騎士・羽飾りの兜"],["legColor","#302c38","黒金の騎士・脚甲"],["shoeColor","#615345","黒金の騎士・鉄靴"],["cape",202,"黒金の騎士・騎士の外套"],["held",202,"黒金の騎士・騎士剣"]]},{"id":"atelier-armor-jade","family":"armor","style":0,"c":"#71856b","d":"#365d4a","t":"#e3cc92","parts":[["outfit",43,"翠緑の騎士・胸甲"],["hat",203,"翠緑の騎士・羽飾りの兜"],["legColor","#374a3d","翠緑の騎士・脚甲"],["shoeColor","#667b59","翠緑の騎士・鉄靴"],["cape",203,"翠緑の騎士・騎士の外套"],["held",203,"翠緑の騎士・騎士剣"]]},{"id":"atelier-ninja-shadow","family":"ninja","style":0,"c":"#3f364f","d":"#716184","t":"#d6badc","parts":[["outfit",44,"黒紫の忍者・忍装束"],["hat",204,"黒紫の忍者・忍の鉢金"],["legColor","#332c42","黒紫の忍者・忍の脚衣"],["shoeColor","#554564","黒紫の忍者・忍足袋"],["cape",204,"黒紫の忍者・忍の長布"],["held",204,"黒紫の忍者・忍の短刀"]]},{"id":"atelier-ninja-indigo","family":"ninja","style":0,"c":"#344b83","d":"#5575b9","t":"#c9d5ef","parts":[["outfit",45,"藍の忍者・忍装束"],["hat",205,"藍の忍者・忍の鉢金"],["legColor","#293b68","藍の忍者・忍の脚衣"],["shoeColor","#425b91","藍の忍者・忍足袋"],["cape",205,"藍の忍者・忍の長布"],["held",205,"藍の忍者・忍の短刀"]]},{"id":"atelier-ninja-red","family":"ninja","style":0,"c":"#733943","d":"#aa535d","t":"#ebbd93","parts":[["outfit",46,"紅の忍者・忍装束"],["hat",206,"紅の忍者・忍の鉢金"],["legColor","#492d3b","紅の忍者・忍の脚衣"],["shoeColor","#78424b","紅の忍者・忍足袋"],["cape",206,"紅の忍者・忍の長布"],["held",206,"紅の忍者・忍の短刀"]]},{"id":"atelier-ninja-moss","family":"ninja","style":0,"c":"#3d6254","d":"#71927a","t":"#d0d6a4","parts":[["outfit",47,"深緑の忍者・忍装束"],["hat",207,"深緑の忍者・忍の鉢金"],["legColor","#2d493f","深緑の忍者・忍の脚衣"],["shoeColor","#4c6b58","深緑の忍者・忍足袋"],["cape",207,"深緑の忍者・忍の長布"],["held",207,"深緑の忍者・忍の短刀"]]},{"id":"atelier-librarian-violet","family":"librarian","style":1,"c":"#6c4d83","d":"#4e3c65","t":"#e4c78d","parts":[["outfit",48,"紫苑の司書・司書の長衣"],["hat",208,"紫苑の司書・司書のベレー"],["legColor","#4b3a5c","紫苑の司書・司書の下衣"],["shoeColor","#6c566b","紫苑の司書・司書の靴"],["accessory",208,"紫苑の司書・丸眼鏡"],["held",208,"紫苑の司書・綴じ本"]]},{"id":"atelier-librarian-green","family":"librarian","style":1,"c":"#456d55","d":"#354f43","t":"#d9c78b","parts":[["outfit",49,"若葉の司書・司書の長衣"],["hat",209,"若葉の司書・司書のベレー"],["legColor","#374d41","若葉の司書・司書の下衣"],["shoeColor","#58705a","若葉の司書・司書の靴"],["accessory",209,"若葉の司書・丸眼鏡"],["held",209,"若葉の司書・綴じ本"]]},{"id":"atelier-librarian-wine","family":"librarian","style":1,"c":"#8a495a","d":"#5f374b","t":"#f2d29b","parts":[["outfit",50,"葡萄色の司書・司書の長衣"],["hat",210,"葡萄色の司書・司書のベレー"],["legColor","#543344","葡萄色の司書・司書の下衣"],["shoeColor","#815364","葡萄色の司書・司書の靴"],["accessory",210,"葡萄色の司書・丸眼鏡"],["held",210,"葡萄色の司書・綴じ本"]]},{"id":"atelier-ritual-scarlet","family":"ritual","style":1,"c":"#f1e6d4","d":"#a44d57","t":"#e1b16e","parts":[["outfit",51,"白紅の祭司・祭礼の衣"],["hat",211,"白紅の祭司・祭礼の頭巾"],["legColor","#694453","白紅の祭司・祭礼の脚衣"],["shoeColor","#b36e66","白紅の祭司・祭礼の靴"],["cape",211,"白紅の祭司・祭礼の肩掛け"],["held",211,"白紅の祭司・祭礼の御幣"]]},{"id":"atelier-ritual-azure","family":"ritual","style":1,"c":"#e9e8e1","d":"#4667a4","t":"#9fb9e8","parts":[["outfit",52,"白藍の祭司・祭礼の衣"],["hat",212,"白藍の祭司・祭礼の頭巾"],["legColor","#394d77","白藍の祭司・祭礼の脚衣"],["shoeColor","#6986af","白藍の祭司・祭礼の靴"],["cape",212,"白藍の祭司・祭礼の肩掛け"],["held",212,"白藍の祭司・祭礼の御幣"]]},{"id":"atelier-cleric-ivory","family":"cleric","style":1,"c":"#efe7d3","d":"#8a714a","t":"#e6b95e","parts":[["outfit",53,"白金の神官・神官の法衣"],["hat",213,"白金の神官・神官の冠"],["legColor","#796745","白金の神官・神官の下衣"],["shoeColor","#bca16b","白金の神官・神官の靴"],["cape",213,"白金の神官・神官の聖外套"],["held",213,"白金の神官・聖印の杖"]]},{"id":"atelier-cleric-navy","family":"cleric","style":1,"c":"#374b82","d":"#293955","t":"#e9c16b","parts":[["outfit",54,"紺金の神官・神官の法衣"],["hat",214,"紺金の神官・神官の冠"],["legColor","#273657","紺金の神官・神官の下衣"],["shoeColor","#6577a0","紺金の神官・神官の靴"],["cape",214,"紺金の神官・神官の聖外套"],["held",214,"紺金の神官・聖印の杖"]]},{"id":"atelier-cleric-emerald","family":"cleric","style":1,"c":"#3c6c5a","d":"#2b5145","t":"#e7c77e","parts":[["outfit",55,"翠金の神官・神官の法衣"],["hat",215,"翠金の神官・神官の冠"],["legColor","#2b4b41","翠金の神官・神官の下衣"],["shoeColor","#62866d","翠金の神官・神官の靴"],["cape",215,"翠金の神官・神官の聖外套"],["held",215,"翠金の神官・聖印の杖"]]},{"id":"atelier-martial-red","family":"martial","style":0,"c":"#e6d9c5","d":"#9a444c","t":"#e0bc78","parts":[["outfit",56,"紅帯の武道家・武闘着"],["hat",216,"紅帯の武道家・武道の鉢巻"],["legColor","#473d4e","紅帯の武道家・武道の袴"],["shoeColor","#73534e","紅帯の武道家・武道の足袋"],["accessory",216,"紅帯の武道家・武道の手甲"],["held",216,"紅帯の武道家・稽古棍"]]},{"id":"atelier-martial-blue","family":"martial","style":0,"c":"#dce4e9","d":"#426b9d","t":"#d0b884","parts":[["outfit",57,"藍帯の武道家・武闘着"],["hat",217,"藍帯の武道家・武道の鉢巻"],["legColor","#344867","藍帯の武道家・武道の袴"],["shoeColor","#506e90","藍帯の武道家・武道の足袋"],["accessory",217,"藍帯の武道家・武道の手甲"],["held",217,"藍帯の武道家・稽古棍"]]},{"id":"atelier-martial-white","family":"martial","style":0,"c":"#ece5d5","d":"#b9a787","t":"#f0ce8b","parts":[["outfit",58,"白帯の武道家・武闘着"],["hat",218,"白帯の武道家・武道の鉢巻"],["legColor","#675d54","白帯の武道家・武道の袴"],["shoeColor","#887b65","白帯の武道家・武道の足袋"],["accessory",218,"白帯の武道家・武道の手甲"],["held",218,"白帯の武道家・稽古棍"]]}];
cosmeticSets.push(...[{"id":"atelier-armor-silver","name":"銀青の騎士","parts":[["outfit",40,"銀青の騎士・胸甲"],["hat",200,"銀青の騎士・羽飾りの兜"],["legColor","#343e59","銀青の騎士・脚甲"],["shoeColor","#747f9b","銀青の騎士・鉄靴"],["cape",200,"銀青の騎士・騎士の外套"],["held",200,"銀青の騎士・騎士剣"]]},{"id":"atelier-armor-crimson","name":"紅の騎士","parts":[["outfit",41,"紅の騎士・胸甲"],["hat",201,"紅の騎士・羽飾りの兜"],["legColor","#562e39","紅の騎士・脚甲"],["shoeColor","#a26d49","紅の騎士・鉄靴"],["cape",201,"紅の騎士・騎士の外套"],["held",201,"紅の騎士・騎士剣"]]},{"id":"atelier-armor-onyx","name":"黒金の騎士","parts":[["outfit",42,"黒金の騎士・胸甲"],["hat",202,"黒金の騎士・羽飾りの兜"],["legColor","#302c38","黒金の騎士・脚甲"],["shoeColor","#615345","黒金の騎士・鉄靴"],["cape",202,"黒金の騎士・騎士の外套"],["held",202,"黒金の騎士・騎士剣"]]},{"id":"atelier-armor-jade","name":"翠緑の騎士","parts":[["outfit",43,"翠緑の騎士・胸甲"],["hat",203,"翠緑の騎士・羽飾りの兜"],["legColor","#374a3d","翠緑の騎士・脚甲"],["shoeColor","#667b59","翠緑の騎士・鉄靴"],["cape",203,"翠緑の騎士・騎士の外套"],["held",203,"翠緑の騎士・騎士剣"]]},{"id":"atelier-ninja-shadow","name":"黒紫の忍者","parts":[["outfit",44,"黒紫の忍者・忍装束"],["hat",204,"黒紫の忍者・忍の鉢金"],["legColor","#332c42","黒紫の忍者・忍の脚衣"],["shoeColor","#554564","黒紫の忍者・忍足袋"],["cape",204,"黒紫の忍者・忍の長布"],["held",204,"黒紫の忍者・忍の短刀"]]},{"id":"atelier-ninja-indigo","name":"藍の忍者","parts":[["outfit",45,"藍の忍者・忍装束"],["hat",205,"藍の忍者・忍の鉢金"],["legColor","#293b68","藍の忍者・忍の脚衣"],["shoeColor","#425b91","藍の忍者・忍足袋"],["cape",205,"藍の忍者・忍の長布"],["held",205,"藍の忍者・忍の短刀"]]},{"id":"atelier-ninja-red","name":"紅の忍者","parts":[["outfit",46,"紅の忍者・忍装束"],["hat",206,"紅の忍者・忍の鉢金"],["legColor","#492d3b","紅の忍者・忍の脚衣"],["shoeColor","#78424b","紅の忍者・忍足袋"],["cape",206,"紅の忍者・忍の長布"],["held",206,"紅の忍者・忍の短刀"]]},{"id":"atelier-ninja-moss","name":"深緑の忍者","parts":[["outfit",47,"深緑の忍者・忍装束"],["hat",207,"深緑の忍者・忍の鉢金"],["legColor","#2d493f","深緑の忍者・忍の脚衣"],["shoeColor","#4c6b58","深緑の忍者・忍足袋"],["cape",207,"深緑の忍者・忍の長布"],["held",207,"深緑の忍者・忍の短刀"]]},{"id":"atelier-librarian-violet","name":"紫苑の司書","parts":[["outfit",48,"紫苑の司書・司書の長衣"],["hat",208,"紫苑の司書・司書のベレー"],["legColor","#4b3a5c","紫苑の司書・司書の下衣"],["shoeColor","#6c566b","紫苑の司書・司書の靴"],["accessory",208,"紫苑の司書・丸眼鏡"],["held",208,"紫苑の司書・綴じ本"]]},{"id":"atelier-librarian-green","name":"若葉の司書","parts":[["outfit",49,"若葉の司書・司書の長衣"],["hat",209,"若葉の司書・司書のベレー"],["legColor","#374d41","若葉の司書・司書の下衣"],["shoeColor","#58705a","若葉の司書・司書の靴"],["accessory",209,"若葉の司書・丸眼鏡"],["held",209,"若葉の司書・綴じ本"]]},{"id":"atelier-librarian-wine","name":"葡萄色の司書","parts":[["outfit",50,"葡萄色の司書・司書の長衣"],["hat",210,"葡萄色の司書・司書のベレー"],["legColor","#543344","葡萄色の司書・司書の下衣"],["shoeColor","#815364","葡萄色の司書・司書の靴"],["accessory",210,"葡萄色の司書・丸眼鏡"],["held",210,"葡萄色の司書・綴じ本"]]},{"id":"atelier-ritual-scarlet","name":"白紅の祭司","parts":[["outfit",51,"白紅の祭司・祭礼の衣"],["hat",211,"白紅の祭司・祭礼の頭巾"],["legColor","#694453","白紅の祭司・祭礼の脚衣"],["shoeColor","#b36e66","白紅の祭司・祭礼の靴"],["cape",211,"白紅の祭司・祭礼の肩掛け"],["held",211,"白紅の祭司・祭礼の御幣"]]},{"id":"atelier-ritual-azure","name":"白藍の祭司","parts":[["outfit",52,"白藍の祭司・祭礼の衣"],["hat",212,"白藍の祭司・祭礼の頭巾"],["legColor","#394d77","白藍の祭司・祭礼の脚衣"],["shoeColor","#6986af","白藍の祭司・祭礼の靴"],["cape",212,"白藍の祭司・祭礼の肩掛け"],["held",212,"白藍の祭司・祭礼の御幣"]]},{"id":"atelier-cleric-ivory","name":"白金の神官","parts":[["outfit",53,"白金の神官・神官の法衣"],["hat",213,"白金の神官・神官の冠"],["legColor","#796745","白金の神官・神官の下衣"],["shoeColor","#bca16b","白金の神官・神官の靴"],["cape",213,"白金の神官・神官の聖外套"],["held",213,"白金の神官・聖印の杖"]]},{"id":"atelier-cleric-navy","name":"紺金の神官","parts":[["outfit",54,"紺金の神官・神官の法衣"],["hat",214,"紺金の神官・神官の冠"],["legColor","#273657","紺金の神官・神官の下衣"],["shoeColor","#6577a0","紺金の神官・神官の靴"],["cape",214,"紺金の神官・神官の聖外套"],["held",214,"紺金の神官・聖印の杖"]]},{"id":"atelier-cleric-emerald","name":"翠金の神官","parts":[["outfit",55,"翠金の神官・神官の法衣"],["hat",215,"翠金の神官・神官の冠"],["legColor","#2b4b41","翠金の神官・神官の下衣"],["shoeColor","#62866d","翠金の神官・神官の靴"],["cape",215,"翠金の神官・神官の聖外套"],["held",215,"翠金の神官・聖印の杖"]]},{"id":"atelier-martial-red","name":"紅帯の武道家","parts":[["outfit",56,"紅帯の武道家・武闘着"],["hat",216,"紅帯の武道家・武道の鉢巻"],["legColor","#473d4e","紅帯の武道家・武道の袴"],["shoeColor","#73534e","紅帯の武道家・武道の足袋"],["accessory",216,"紅帯の武道家・武道の手甲"],["held",216,"紅帯の武道家・稽古棍"]]},{"id":"atelier-martial-blue","name":"藍帯の武道家","parts":[["outfit",57,"藍帯の武道家・武闘着"],["hat",217,"藍帯の武道家・武道の鉢巻"],["legColor","#344867","藍帯の武道家・武道の袴"],["shoeColor","#506e90","藍帯の武道家・武道の足袋"],["accessory",217,"藍帯の武道家・武道の手甲"],["held",217,"藍帯の武道家・稽古棍"]]},{"id":"atelier-martial-white","name":"白帯の武道家","parts":[["outfit",58,"白帯の武道家・武闘着"],["hat",218,"白帯の武道家・武道の鉢巻"],["legColor","#675d54","白帯の武道家・武道の袴"],["shoeColor","#887b65","白帯の武道家・武道の足袋"],["accessory",218,"白帯の武道家・武道の手甲"],["held",218,"白帯の武道家・稽古棍"]]}]);

function giftaleAtelierPart(k,v){return giftaleAtelier.find(x=>x.parts.some(p=>p[0]===k&&p[1]===v))}
function giftaleAtelierOutfits(items){for(const x of giftaleAtelier){let p=x.parts[0];items[p[1]]=[p[2],x.style,x.c,x.t]}return items}
function giftaleAtelierOpenHair(v){if(pioneerPart('hat',v))return true;let f=giftaleAtelierPart('hat',v)?.family;return f==='ninja'||f==='martial'}
function giftaleAtelierCape(a,R,P){let x=giftaleAtelierPart('cape',a.cape);if(!x)return false;let {family:f,c,d,t}=x,o='#292631';
 if(f==='ninja'){P('29,25 39,22 48,28 50,39 43,36 36,29 31,31',o);P('32,26 39,24 46,29 47,35 43,33 36,27',d);P('33,28 42,32 46,43 39,39 36,31',c)}
 else if(f==='ritual'){P('13,25 35,25 43,41 38,45 31,37 17,37 10,45 5,41',o);P('14,27 34,27 40,40 38,42 31,34 17,34 10,42 8,40',c);R(10,38,4,2,d);R(34,38,4,2,d)}
 else{P('13,25 35,25 44,51 33,54 24,49 15,54 4,51',o);P('14,27 34,27 41,50 33,51 24,47 15,51 7,50',d);P('14,29 10,48 13,50 17,34',t);P('34,29 38,48 35,50 31,34',t)}
 return true}
function giftaleAtelierArt(a,R,P){
 const o='#292631',white='#fff1d4';let x=giftaleAtelierPart('outfit',a.outfit);
 if(x){let {family:f,c,d,t}=x;
  if(f==='armor'){P('12,26 18,26 21,31 17,37 8,35 6,30',o);P('36,26 30,26 27,31 31,37 40,35 42,30',o);P('12,27 17,28 18,32 15,35 9,33 8,30',t);P('36,27 31,28 30,32 33,35 39,33 40,30',t);R(11,29,5,3,c);R(32,29,5,3,c);P('18,29 30,29 33,35 24,41 15,35',o);P('19,30 29,30 31,34 24,38 17,34',c);R(20,31,8,2,white);R(22,37,4,3,t);P('18,41 30,41 29,48 24,51 19,48',o);P('20,42 28,42 27,47 24,49 21,47',d);R(23,43,2,5,t);R(21,45,6,1,t);R(8,38,6,3,t);R(34,38,6,3,t)}
  if(f==='ninja'){P('12,25 36,25 34,30 24,33 14,30',o);P('14,26 34,26 32,29 24,31 16,29',d);P('16,31 20,30 32,39 28,42',t);R(14,39,20,4,o);R(15,40,18,2,d);P('24,37 28,41 24,45 20,41',t);P('22,43 27,43 30,49 26,50',d);R(9,36,4,2,t);R(35,36,4,2,t)}
  if(f==='librarian'){P('12,27 17,25 24,30 31,25 36,27 40,35 31,34 24,37 17,34 8,35',o);P('13,28 18,27 24,32 30,27 35,28 37,33 30,32 24,35 18,32 11,33',t);P('20,36 28,36 30,48 18,48',d);R(23,36,2,12,t);R(16,42,3,5,t);R(29,42,3,5,t);P('24,29 27,32 24,35 21,32',white)}
  if(f==='ritual'){P('12,27 18,25 24,30 30,25 36,27 38,34 31,35 24,32 17,35 10,34',o);P('13,28 18,27 24,31 30,27 35,28 36,32 31,33 24,30 17,33 12,32',c);R(14,38,20,4,d);R(21,37,6,6,t);P('20,42 28,42 31,49 17,49',c);P('24,43 27,46 24,49 21,46',d);R(15,44,2,4,t);R(31,44,2,4,t)}
  if(f==='cleric'){P('10,29 17,25 24,30 31,25 38,29 40,34 31,36 24,32 17,36 8,34',o);P('11,29 17,27 24,32 31,27 37,29 38,33 31,34 24,30 17,34 10,33',white);P('19,34 29,34 31,46 24,51 17,46',t);P('21,35 27,35 29,45 24,48 19,45',white);R(23,37,2,8,d);R(21,40,6,2,d);P('24,28 28,32 24,36 20,32',t);R(23,31,2,2,d)}
  if(f==='martial'){P('14,27 20,27 32,38 28,41',o);P('15,28 19,28 30,38 27,39',d);P('34,27 28,27 18,37 21,39',white);R(13,38,22,5,o);R(14,39,20,3,d);R(21,38,6,5,t);P('22,42 25,42 22,49 19,47',t);P('25,42 28,43 30,48 26,49',d)}
 }
 x=giftaleAtelierPart('hat',a.hat);
 if(x){let {family:f,c,d,t}=x;
  if(f==='armor'){P('10,15 9,8 15,2 23,-1 34,3 39,9 38,15 31,13 17,13',o);P('12,13 11,9 16,4 23,1 33,5 37,10 36,13 31,11 17,11',c);P('26,0 31,-4 40,-3 44,2 39,2 34,0 30,4',o);P('29,0 32,-3 39,-2 41,0 36,-1 31,2',d);R(22,3,3,8,t);for(let z of [14,18,28,32])R(z,7,2,4,d);R(12,12,24,2,t)}
  if(f==='ninja'||f==='martial'){P('10,11 24,9 38,11 37,15 24,14 11,15',o);P('12,12 24,10 36,12 35,14 24,13 13,14',d);if(f==='ninja'){P('24,9 29,12 24,15 19,12',t);R(23,11,2,2,c)}else{R(20,11,8,2,t);P('36,12 44,13 49,19 43,18 39,15 36,15',o);P('37,13 43,14 46,17 41,16 38,14',d)}}
  if(f==='librarian'){P('7,10 10,3 20,-1 32,0 40,5 42,10 37,14 12,13',o);P('9,9 12,4 20,1 31,2 38,6 40,10 36,12 13,11',c);P('12,10 23,3 26,4 17,11',t);R(34,8,3,4,t);R(38,11,2,8,t);R(37,18,4,2,d)}
  if(f==='ritual'){P('8,23 7,11 15,3 24,-2 33,3 41,11 40,23 35,27 32,24 35,21 35,14 30,10 24,5 18,10 13,14 13,21 16,24 13,27',o);P('10,22 9,12 16,5 24,0 32,5 39,12 38,22 35,25 34,24 37,21 37,13 31,8 24,3 17,8 11,13 11,21 14,24 13,25',c);P('24,2 28,6 24,10 20,6',d);R(9,12,3,4,t);R(36,12,3,4,t);R(7,16,3,9,d);R(38,16,3,9,d)}
  if(f==='cleric'){P('8,13 9,7 15,3 24,-4 33,3 39,7 40,13 32,15 24,11 16,15',o);P('11,12 11,8 16,5 24,-2 32,5 37,8 37,12 32,13 24,9 16,13',c);P('24,-2 26,5 34,9 26,11 24,15 22,11 14,9 22,5',t);P('24,5 27,9 24,12 21,9',d);P('10,9 5,4 8,0 9,5 14,8',t);P('38,9 43,4 40,0 39,5 34,8',t)}
 }
 x=giftaleAtelierPart('accessory',a.accessory);
 if(x){let {family:f,d,t}=x;if(f==='librarian'){for(let z of [14,26]){R(z+1,15,6,1,d);R(z,16,1,5,d);R(z+7,16,1,5,d);R(z+1,21,6,1,d)}R(22,17,4,1,t)}else if(f==='martial'){R(8,38,6,5,o);R(34,38,6,5,o);R(9,39,4,3,d);R(35,39,4,3,d);R(9,39,4,1,t);R(35,39,4,1,t)}}
 x=giftaleAtelierPart('held',a.held);
 if(x){let {family:f,c,d,t}=x;
  if(f==='armor'){P('43,4 48,10 44,37 38,37 38,10',o);P('43,7 46,11 42,35 40,35 40,12',white);R(35,36,12,3,t);R(40,39,3,9,d)}
  if(f==='ninja'){P('42,24 49,28 44,39 40,41 37,37',o);P('42,26 47,29 42,37 40,38 39,36',white);R(39,39,3,8,d);R(38,45,5,2,t)}
  if(f==='librarian'){P('35,34 47,31 50,44 37,48',o);P('37,35 46,33 48,43 38,46',d);P('39,35 46,33 47,42 40,44',t);P('40,36 45,35 46,41 41,42',c);R(37,36,2,9,white)}
  if(f==='ritual'){R(42,11,3,43,o);R(43,12,1,41,t);P('43,6 50,10 46,14 50,18 45,22 41,18 44,14 39,10',white);R(41,7,4,3,d)}
  if(f==='cleric'){R(42,12,3,42,o);R(43,13,1,40,t);P('43,0 49,5 50,12 43,19 36,12 37,5',o);P('43,2 47,6 48,11 43,16 38,11 39,6',t);P('43,5 46,9 43,13 40,9',c)}
  if(f==='martial'){P('39,6 42,5 48,53 45,54',o);P('40,7 41,7 47,52 46,52',d);R(40,9,3,3,t);R(44,47,3,3,t)}
 }
 x=giftaleAtelierPart('legColor',a.legColor);if(x&&['armor','ninja','martial'].includes(x.family)&&![1,3].includes(a.style)){R(15,49,5,1,x.t);R(28,49,5,1,x.t)}
 x=giftaleAtelierPart('shoeColor',a.shoeColor);if(x){R(12,52,8,1,x.t);R(27,52,8,1,x.t)}
}


const giftaleRecolors=[{"id":"recolor-sage-black","name":"漆黒の賢者","parts":[["outfit",60,"漆黒の賢者・上衣"],["legColor","#1d1b23","漆黒の賢者・下衣"],["shoeColor","#2a2732","漆黒の賢者・靴"],["hat",240,"漆黒の賢者・帽子"],["held",240,"漆黒の賢者・杖"]],"base":"sage","style":1,"c":"#35313f","t":"#a998c2","d":"#24212b","light":"#454052"},{"id":"recolor-sage-blue","name":"蒼銀の賢者","parts":[["outfit",61,"蒼銀の賢者・上衣"],["legColor","#374660","蒼銀の賢者・下衣"],["shoeColor","#50668b","蒼銀の賢者・靴"],["hat",241,"蒼銀の賢者・帽子"],["held",241,"蒼銀の賢者・杖"]],"base":"sage","style":1,"c":"#647fae","t":"#dce6f5","d":"#445676","light":"#82a5e2"},{"id":"recolor-sage-purple","name":"紫銀の賢者","parts":[["outfit",62,"紫銀の賢者・上衣"],["legColor","#4e3e5c","紫銀の賢者・下衣"],["shoeColor","#715a86","紫銀の賢者・靴"],["hat",242,"紫銀の賢者・帽子"],["held",242,"紫銀の賢者・杖"]],"base":"sage","style":1,"c":"#8d71a7","t":"#e9d9f5","d":"#604d72","light":"#b793d9"},{"id":"recolor-knight-blue","name":"蒼天の戦士","parts":[["outfit",63,"蒼天の戦士・上衣"],["legColor","#243955","蒼天の戦士・下衣"],["shoeColor","#35537c","蒼天の戦士・靴"],["cape",243,"蒼天の戦士・マント"],["held",243,"蒼天の戦士・剣"]],"base":"knight","style":0,"c":"#42689b","t":"#d7dce7","d":"#2d4769","light":"#5687ca"},{"id":"recolor-knight-gold","name":"白金の戦士","parts":[["outfit",64,"白金の戦士・上衣"],["legColor","#7d7767","白金の戦士・下衣"],["shoeColor","#b6ae96","白金の戦士・靴"],["cape",244,"白金の戦士・マント"],["held",244,"白金の戦士・剣"]],"base":"knight","style":0,"c":"#e3d9bc","t":"#b18b4b","d":"#9a9480","light":"#fffff4"},{"id":"recolor-knight-black","name":"黒鉄の戦士","parts":[["outfit",65,"黒鉄の戦士・上衣"],["legColor","#25272a","黒鉄の戦士・下衣"],["shoeColor","#36383e","黒鉄の戦士・靴"],["cape",245,"黒鉄の戦士・マント"],["held",245,"黒鉄の戦士・剣"]],"base":"knight","style":0,"c":"#44464d","t":"#bac4cc","d":"#2e3034","light":"#585b64"},{"id":"recolor-forest-autumn","name":"紅葉の精霊使い","parts":[["outfit",66,"紅葉の精霊使い・上衣"],["legColor","#663f22","紅葉の精霊使い・下衣"],["shoeColor","#945b31","紅葉の精霊使い・靴"],["hat",246,"紅葉の精霊使い・帽子"],["accessory",246,"紅葉の精霊使い・耳飾り"]],"base":"forest","style":2,"c":"#b9723d","t":"#f3d18d","d":"#7e4e29","light":"#f1944f"},{"id":"recolor-forest-snow","name":"雪原の精霊使い","parts":[["outfit",67,"雪原の精霊使い・上衣"],["legColor","#6e797f","雪原の精霊使い・下衣"],["shoeColor","#a0b0b9","雪原の精霊使い・靴"],["hat",247,"雪原の精霊使い・帽子"],["accessory",247,"雪原の精霊使い・耳飾り"]],"base":"forest","style":2,"c":"#c8dce7","t":"#668caa","d":"#88969d","light":"#ffffff"},{"id":"recolor-forest-flower","name":"花園の精霊使い","parts":[["outfit",68,"花園の精霊使い・上衣"],["legColor","#6f4f5f","花園の精霊使い・下衣"],["shoeColor","#a1738a","花園の精霊使い・靴"],["hat",248,"花園の精霊使い・帽子"],["accessory",248,"花園の精霊使い・耳飾り"]],"base":"forest","style":2,"c":"#c990ad","t":"#f8e1a3","d":"#896276","light":"#ffbbe1"},{"id":"recolor-star-purple","name":"星詠みの魔道士・紫紺","parts":[["outfit",69,"星詠みの魔道士・紫紺・上衣"],["hat",249,"星詠みの魔道士・紫紺・帽子"],["legColor","#3a274b","星詠みの魔道士・紫紺・下衣"],["shoeColor","#54396d","星詠みの魔道士・紫紺・靴"],["held",249,"星詠みの魔道士・紫紺・杖"]],"base":"star","style":1,"c":"#694788","t":"#e8c477","d":"#47305c","light":"#895cb1"},{"id":"recolor-star-ivory","name":"星詠みの魔道士・白金","parts":[["outfit",70,"星詠みの魔道士・白金・上衣"],["hat",250,"星詠みの魔道士・白金・帽子"],["legColor","#827d70","星詠みの魔道士・白金・下衣"],["shoeColor","#beb6a2","星詠みの魔道士・白金・靴"],["held",250,"星詠みの魔道士・白金・杖"]],"base":"star","style":1,"c":"#ede3cb","t":"#ad8847","d":"#a19a8a","light":"#ffffff"},{"id":"recolor-star-black","name":"星詠みの魔道士・黒金","parts":[["outfit",71,"星詠みの魔道士・黒金・上衣"],["hat",251,"星詠みの魔道士・黒金・帽子"],["legColor","#1f1d20","星詠みの魔道士・黒金・下衣"],["shoeColor","#2d2a2f","星詠みの魔道士・黒金・靴"],["held",251,"星詠みの魔道士・黒金・杖"]],"base":"star","style":1,"c":"#38343b","t":"#f0c96d","d":"#262328","light":"#49444d"},{"id":"recolor-rose-blue","name":"薔薇の魔道士・青薔薇","parts":[["outfit",72,"薔薇の魔道士・青薔薇・上衣"],["hat",252,"薔薇の魔道士・青薔薇・帽子"],["legColor","#273858","薔薇の魔道士・青薔薇・下衣"],["shoeColor","#385280","薔薇の魔道士・青薔薇・靴"],["held",252,"薔薇の魔道士・青薔薇・杖"]],"base":"rose","style":1,"c":"#4666a0","t":"#e0d9ba","d":"#30456d","light":"#5b85d0"},{"id":"recolor-rose-white","name":"薔薇の魔道士・白薔薇","parts":[["outfit",73,"薔薇の魔道士・白薔薇・上衣"],["hat",253,"薔薇の魔道士・白薔薇・帽子"],["legColor","#84807a","薔薇の魔道士・白薔薇・下衣"],["shoeColor","#c0bab1","薔薇の魔道士・白薔薇・靴"],["held",253,"薔薇の魔道士・白薔薇・杖"]],"base":"rose","style":1,"c":"#f0e9dd","t":"#c3986b","d":"#a39e96","light":"#ffffff"},{"id":"recolor-rose-black","name":"薔薇の魔道士・黒薔薇","parts":[["outfit",74,"薔薇の魔道士・黒薔薇・上衣"],["hat",254,"薔薇の魔道士・黒薔薇・帽子"],["legColor","#271c26","薔薇の魔道士・黒薔薇・下衣"],["shoeColor","#392937","薔薇の魔道士・黒薔薇・靴"],["held",254,"薔薇の魔道士・黒薔薇・杖"]],"base":"rose","style":1,"c":"#473345","t":"#db9eb2","d":"#30232f","light":"#5c425a"},{"id":"recolor-moon-black","name":"月影の旅人・黒紫","parts":[["outfit",75,"月影の旅人・黒紫・上衣"],["hat",255,"月影の旅人・黒紫・帽子"],["legColor","#231d2b","月影の旅人・黒紫・下衣"],["shoeColor","#332a3e","月影の旅人・黒紫・靴"],["held",255,"月影の旅人・黒紫・杖"]],"base":"moon","style":2,"c":"#40354e","t":"#c0b0d8","d":"#2c2435","light":"#534565"},{"id":"recolor-moon-white","name":"月影の旅人・月白","parts":[["outfit",76,"月影の旅人・月白・上衣"],["hat",256,"月影の旅人・月白・帽子"],["legColor","#7a7a7b","月影の旅人・月白・下衣"],["shoeColor","#b1b1b3","月影の旅人・月白・靴"],["held",256,"月影の旅人・月白・杖"]],"base":"moon","style":2,"c":"#dddde0","t":"#8e9ab7","d":"#969698","light":"#ffffff"},{"id":"recolor-moon-sand","name":"月影の旅人・砂金","parts":[["outfit",77,"月影の旅人・砂金・上衣"],["hat",257,"月影の旅人・砂金・帽子"],["legColor","#63553d","月影の旅人・砂金・下衣"],["shoeColor","#907b58","月影の旅人・砂金・靴"],["held",257,"月影の旅人・砂金・杖"]],"base":"moon","style":2,"c":"#b49a6e","t":"#f3dfb1","d":"#7a694b","light":"#eac88f"}];
const giftaleShopFamilies={"sage":{"family":"sage","label":"白銀","color":"#e7e8ed","group":"賢者"},"recolor-sage-black":{"family":"sage","label":"漆黒","color":"#35313f","group":"賢者"},"recolor-sage-blue":{"family":"sage","label":"蒼銀","color":"#647fae","group":"賢者"},"recolor-sage-purple":{"family":"sage","label":"紫銀","color":"#8d71a7","group":"賢者"},"knight":{"family":"knight","label":"紅蓮","color":"#873e43","group":"戦士の装束"},"recolor-knight-blue":{"family":"knight","label":"蒼天","color":"#42689b","group":"戦士の装束"},"recolor-knight-gold":{"family":"knight","label":"白金","color":"#e3d9bc","group":"戦士の装束"},"recolor-knight-black":{"family":"knight","label":"黒鉄","color":"#44464d","group":"戦士の装束"},"forest":{"family":"forest","label":"森林","color":"#527d53","group":"精霊使い"},"recolor-forest-autumn":{"family":"forest","label":"紅葉","color":"#b9723d","group":"精霊使い"},"recolor-forest-snow":{"family":"forest","label":"雪原","color":"#c8dce7","group":"精霊使い"},"recolor-forest-flower":{"family":"forest","label":"花園","color":"#c990ad","group":"精霊使い"},"star":{"family":"star","label":"紺青","color":"#273b79","group":"星詠みの魔道士"},"recolor-star-purple":{"family":"star","label":"紫紺","color":"#694788","group":"星詠みの魔道士"},"recolor-star-ivory":{"family":"star","label":"白金","color":"#ede3cb","group":"星詠みの魔道士"},"recolor-star-black":{"family":"star","label":"黒金","color":"#38343b","group":"星詠みの魔道士"},"rose":{"family":"rose","label":"紅薔薇","color":"#923449","group":"薔薇の魔道士"},"recolor-rose-blue":{"family":"rose","label":"青薔薇","color":"#4666a0","group":"薔薇の魔道士"},"recolor-rose-white":{"family":"rose","label":"白薔薇","color":"#f0e9dd","group":"薔薇の魔道士"},"recolor-rose-black":{"family":"rose","label":"黒薔薇","color":"#473345","group":"薔薇の魔道士"},"moon":{"family":"moon","label":"灰青","color":"#566178","group":"月影の旅人"},"recolor-moon-black":{"family":"moon","label":"黒紫","color":"#40354e","group":"月影の旅人"},"recolor-moon-white":{"family":"moon","label":"月白","color":"#dddde0","group":"月影の旅人"},"recolor-moon-sand":{"family":"moon","label":"砂金","color":"#b49a6e","group":"月影の旅人"},"atelier-armor-silver":{"family":"armor","label":"銀青","color":"#a5aec8","group":"騎士団の装束"},"atelier-armor-crimson":{"family":"armor","label":"紅","color":"#a3424d","group":"騎士団の装束"},"atelier-armor-onyx":{"family":"armor","label":"黒金","color":"#3e394a","group":"騎士団の装束"},"atelier-armor-jade":{"family":"armor","label":"翠緑","color":"#71856b","group":"騎士団の装束"},"atelier-ninja-shadow":{"family":"ninja","label":"黒紫","color":"#3f364f","group":"忍者"},"atelier-ninja-indigo":{"family":"ninja","label":"藍","color":"#344b83","group":"忍者"},"atelier-ninja-red":{"family":"ninja","label":"紅","color":"#733943","group":"忍者"},"atelier-ninja-moss":{"family":"ninja","label":"深緑","color":"#3d6254","group":"忍者"},"atelier-librarian-violet":{"family":"librarian","label":"紫苑","color":"#6c4d83","group":"司書"},"atelier-librarian-green":{"family":"librarian","label":"若葉","color":"#456d55","group":"司書"},"atelier-librarian-wine":{"family":"librarian","label":"葡萄色","color":"#8a495a","group":"司書"},"atelier-ritual-scarlet":{"family":"ritual","label":"白紅","color":"#a44d57","group":"祭司"},"atelier-ritual-azure":{"family":"ritual","label":"白藍","color":"#4667a4","group":"祭司"},"atelier-cleric-ivory":{"family":"cleric","label":"白金","color":"#efe7d3","group":"神官"},"atelier-cleric-navy":{"family":"cleric","label":"紺金","color":"#374b82","group":"神官"},"atelier-cleric-emerald":{"family":"cleric","label":"翠金","color":"#3c6c5a","group":"神官"},"atelier-martial-red":{"family":"martial","label":"紅帯","color":"#9a444c","group":"武道家"},"atelier-martial-blue":{"family":"martial","label":"藍帯","color":"#426b9d","group":"武道家"},"atelier-martial-white":{"family":"martial","label":"白帯","color":"#b9a787","group":"武道家"}};
cosmeticSets.push(...giftaleRecolors.map(({id,name,parts})=>({id,name,parts})));
// Each academy design owns five independent shop items. Nothing here
// refers to the chapter IV drops that were used for the early mock-up.
const giftaleAcademy=[
 {id:'academy-astral',name:'星詠みの大賢者',label:'星詠み',color:'#7b3da5',parts:[
  ['outfit',9101,'星詠みの法衣'],['hat',9101,'月星の髪飾り'],['footwear','#442e79','紫紺のブーツ'],
  ['earring',9101,'星の耳飾り'],['held',9101,'夜空の魔導書']
 ]},
 {id:'academy-court',name:'白金の宮廷賢者',label:'白金',color:'#fff5ea',parts:[
  ['outfit',9102,'白金の礼装'],['hat',9102,'白羽のティアラ'],['footwear','#dfced1','白金のブーツ'],
  ['earring',9102,'紫水晶の耳飾り'],['held',9102,'白金の魔導書']
 ]},
 {id:'academy-warden',name:'禁書の守護者',label:'禁書',color:'#169a9d',parts:[
  ['outfit',9103,'守護者の長衣'],['hat',9103,'封印の額当て'],['footwear','#1b233c','黒と深碧のブーツ'],
  ['accessory',9103,'深碧のモノクル'],['held',9103,'深碧の魔導書']
 ]}
];
const academySetPrice=600;
for(const set of giftaleAcademy){
 giftaleShopFamilies[set.id]={family:'academy',label:set.label,color:set.color,group:'王立魔導院'};
}
cosmeticSets.push(...giftaleAcademy);
function academyOutfits(items){
 for(const set of giftaleAcademy){
  const [,id,name]=set.parts.find(([kind])=>kind==='outfit');
  items[id]=[name,1,set.color,'#f4b951'];
 }
 return items;
}
for(const set of cosmeticSets)set.parts=wardrobeSlots.parts(set.name,set.parts);
const storeBundleOf=new Map();
for(const set of cosmeticSets)for(const [kind] of set.parts){
 storeBundleOf.set(cosmeticPartProductId(set,kind),'set-'+set.id);
}
// Title art and the colour/gear lookups share the same slots as the shop.
for(const variant of [...giftaleAtelier,...giftaleRecolors]){
 variant.parts=cosmeticSets.find(s=>s.id===variant.id).parts;
}
function giftaleRecolorPart(k,v){return giftaleRecolors.find(x=>x.parts.some(p=>p[0]===k&&p[1]===v))}
function giftaleRecolorOutfits(items){for(let x of giftaleRecolors){let p=x.parts.find(p=>p[0]==='outfit');items[p[1]]=[p[2],x.style,x.c,x.t]}return items}
function giftaleRecolorHood(v){return giftaleRecolorPart('hat',v)?.base==='moon'}
function giftaleRecolorCape(a,R,P){let x=giftaleRecolorPart('cape',a.cape);if(!x)return false;P('13,25 35,25 42,51 6,51','#292631');P('14,26 34,26 40,49 8,49',x.c);return true}
function giftaleRecolorArt(a,R,P){
 for(let k of ['outfit','hat','held','accessory','earring']){
  let x=giftaleRecolorPart(k,a[k]);if(!x)continue;
  let old=cosmeticSets.find(t=>t.id===x.base),v=old.parts.find(p=>p[0]===k)[1];
  let recolor=f=>{if(f==='#292631')return f;let map={
   sage:{'#e7e8ed':x.c,'#849bc2':x.d,'#f6dd9b':x.t,'#d4dff0':x.d,'#a9d9f4':x.c,'#f0fdff':x.light},
   knight:{'#e67e65':x.c,'#f6d39b':x.light,'#d7ad58':x.t},
   forest:{'#476c47':x.c,'#c7d991':x.t,'#b7d39b':x.light,'#b8e5a1':x.t,'#3c9768':x.d},
   star:{'#273b79':x.c,'#e7c477':x.t},
   rose:{'#923449':x.c,'#efd7a7':x.t,'#d65c7d':x.light,'#f5a9b5':x.t,'#69804e':x.d,'#f3a8ba':x.light,'#e99aaa':x.light,'#66804f':x.d},
   moon:{'#566178':x.c,'#8591a5':x.light,'#dce6ee':x.t}
  };return map[x.base]?.[f]||f};
  let r=(a,b,c,d,f)=>R(a,b,c,d,recolor(f)),p=(pts,f)=>P(pts,recolor(f));
  if(k==='held'&&[8,9].includes(v))avatarHeld(v,r,p);
  else if(k==='hat'&&v===4){p('5,12 14,8 18,-1 27,-3 35,8 43,12 37,15 11,15','#292631');p('8,12 16,8 20,0 27,-1 33,9 40,12 36,13 12,13','#e7e8ed');r(16,8,17,3,'#849bc2');r(23,7,4,4,'#f6dd9b')}
  else if(k==='hat'&&v===5){p('7,12 16,3 30,1 40,11 36,15 12,15','#292631');p('10,11 17,5 29,3 37,11 34,13 14,13','#476c47');p('27,9 36,0 39,3 32,12','#c7d991');r(14,10,20,2,'#b7d39b')}
  else if(k==='earring'&&v===3){r(10,22,3,5,'#b8e5a1');r(35,22,3,5,'#b8e5a1');r(11,24,1,2,'#3c9768');r(36,24,1,2,'#3c9768')}
  else giftaleShopGearArt({[k]:v},r,p)
 }
}
function storeProductFamily(x){let t=x.kind==='bundle'?cosmeticSets.find(t=>t.id===x.asset):cosmeticSets.find(t=>t.parts.some(([k])=>k===x.kind&&cosmeticPartProductId(t,k)===x.id));return t&&giftaleShopFamilies[t.id]}
function storeFamilyProducts(x){let m=storeProductFamily(x);if(!m)return [x];return storeCatalog.filter(y=>y.kind===x.kind&&storeProductFamily(y)?.family===m.family&&(y.for_sale||y.owned)).sort((a,b)=>Object.values(giftaleShopFamilies).indexOf(storeProductFamily(a))-Object.values(giftaleShopFamilies).indexOf(storeProductFamily(b)))}
function storeFamilySelect(i){let x=storeCatalog[i];if(storeBusy||!storeDetailDialog||!x)return;let current=storeCatalog.find(y=>y.id===storeDetailId);if(!current||!storeFamilyProducts(current).includes(x))return;storeDetailId=x.id;storeDetailRender()}
function storeDetailTitle(x){let m=storeProductFamily(x);return m?m.group+(x.kind==='bundle'?'':'・'+storePartLabels[x.kind]):x.name}
function storeDetailSelectedName(x){return storeProductFamily(x)?'<p class="shop-selected-product"><strong>'+esc(x.name)+'</strong></p>':''}
function storeFamilySwatches(x){let choices=storeFamilyProducts(x);if(choices.length<2)return '';const academy=storeProductFamily(x).family==='academy';
 const prompt=academy?'デザインを選ぶ（'+choices.length+'種）':'色を選ぶ（'+choices.length+'色）';
 return '<div class="shop-color-picker"><strong>'+prompt+'</strong><div class="shop-color-options"'+(academy?' style="grid-template-columns:repeat('+choices.length+',minmax(0,1fr))"':'')+'>'+choices.map(y=>{let m=storeProductFamily(y),active=y.id===x.id;return '<button type="button" class="'+(active?'chosen':'')+'" aria-pressed="'+active+'" onclick="storeFamilySelect('+storeCatalog.indexOf(y)+')" '+(storeBusy?'disabled':'')+'><span class="shop-color-swatch" style="background:'+m.color+'"></span><span>'+esc(m.label)+'</span><small>'+(y.owned?'所持済み':active?'選択中':'')+'</small></button>'}).join('')+'</div></div>'}
function storeProductCard(x,i){let action=x.kind==='theme'?'詳細・プレビュー':'詳細・試着';return panel('<button class="shop-product-preview-button" onclick="storeDetailOpen('+i+')" aria-label="'+esc(x.name)+'の'+action+'">'+storeProductPreview(x)+'<strong>'+esc(x.name)+'</strong><small>'+action+'を見る</small></button><p class="muted">'+esc(x.description)+'</p>'+storeSetInfo(x)+'<strong>'+ (x.owned?'入手済み':'予定価格 ¥'+Number(x.effective_price??x.price_yen))+'</strong>'+ (x.owned?btn(x.kind==='theme'?'テーマ設定へ':'着せ替えへ',x.kind==='theme'?"go('themes')":"playerAppearanceEdit()"):btn(!giftaleHosted()?'決済未接続':giftaleBetaProduction()?'β期間中は購入不可':'Stripeテスト購入','storeBuy('+i+')',!giftaleHosted()||giftaleBetaProduction()||storeBusy||!x.for_sale)))}
function storeGridCards(){let shown=storeCatalog.filter(storeVisible);if(storeFilter!=='outfit')return shown.map(x=>storeProductCard(x,storeCatalog.indexOf(x))).join('');let seen=new Set();return shown.map(x=>{let m=storeProductFamily(x);if(!m)return storeProductCard(x,storeCatalog.indexOf(x));if(seen.has(m.family))return '';seen.add(m.family);let choices=storeFamilyProducts(x).filter(y=>shown.includes(y)),first=choices[0];if(!first)return '';let title=m.group+(x.kind==='bundle'?'':('・'+storePartLabels[x.kind]));const academy=m.family==='academy',unit=academy?'種':'色';
 const action=academy?(choices.length===1?'詳細・試着':'デザインを選ぶ・試着する'):'色を選ぶ・試着する';
 const price=academy?'<span>予定価格 ¥'+first.price_yen+'</span>':'';
 return panel('<button class="shop-product-preview-button" onclick="storeDetailOpen('+storeCatalog.indexOf(first)+')" aria-label="'+esc(title)+'の'+action+'">'+storeProductPreview(first)+'<strong>'+esc(title)+'</strong><span class="shop-family-swatches">'+choices.map(y=>'<i style="background:'+storeProductFamily(y).color+'"></i>').join('')+'</span><small>全'+choices.length+unit+' / 所持 '+choices.filter(y=>y.owned).length+unit+'</small>'+price+'<small>'+action+'</small></button>')}).join('')}

function cosmeticPartProductId(t,k){
 if(k==='outfit'&&['star','rose','moon'].includes(t.id))return 'outfit-'+t.id;
 return t.id+'-'+(k==='footwear'?'shoeColor':k==='earring'?'accessory':k);
}
function cosmeticParts(k){return cosmeticSets.flatMap(t=>t.parts.filter(x=>x[0]===k).map(([kind,v,name])=>({id:cosmeticPartProductId(t,kind),v,name})))}
function cosmeticAllowed(k,v){if(pioneerPart(k,v))return pioneerOwned(k,v);let ordinary=storyWardrobeItem(k,v);if(ordinary)return storyWardrobeOwned(ordinary);let part=endgamePart(k,v);if(part)return endgameLootOwned(p,part);let x=cosmeticParts(k).find(x=>x.v===v);return x?storeOwn(x.id):k==='aura'||k==='outfit'&&storeOutfitAllowed(v)}
function cosmeticSetOwned(t){return t.parts.every(([k,v])=>storeOwn(cosmeticPartProductId(t,k)))}
function cosmeticSetAppearance(a,t){
 return {...wardrobeSlots.upgrade(a),hat:0,cape:0,accessory:0,earring:0,held:0,...Object.fromEntries(t.parts)};
}
function cosmeticEquipSet(i){let t=cosmeticSets[i];if(!t||!cosmeticSetOwned(t))return;if(screen==='friendWardrobe'&&friendLendDraft)friendLendDraft.appearance=cosmeticSetAppearance(friendLendDraft.appearance,t);else if(screen==='companionAppearance'&&companionAppearanceDraft)companionAppearanceDraft.next=cosmeticSetAppearance(companionAppearanceDraft.next,t);else if(screen==='appearance'){let a=cosmeticSetAppearance(playerAvatar(),t);if(!wardrobeTransfer(a,p))return;p.avatarAppearance=a;save()}else return;render()}
function cosmeticWardrobeRow(label,k,values,names){let extra=[...cosmeticParts(k).filter(x=>storeOwn(x.id)),...endgameOwnedParts(k),...pioneerOwnedParts(k)];return wardrobeRow(label,k,[...values,...extra.map(x=>x.v)],[...names,...extra.map(x=>x.name)])}
function cosmeticSetWardrobe(a){let rows=cosmeticSets.map((t,i)=>cosmeticSetOwned(t)?panel('<div class="store-preview">'+avatarSVG(cosmeticSetAppearance(a,t),true)+'</div><strong>'+esc(t.name)+'セット</strong>'+btn('一括装着','cosmeticEquipSet('+i+')')):'').filter(Boolean);return rows.length?'<div class="store-grid">'+rows.join('')+'</div>':'<p class="muted">全パーツを入手したセットがここに表示されます。</p>'}
const storePartLabels={bundle:'セット',outfit:'上衣',footwear:'足元',hat:'帽子',cape:'マント',earring:'耳飾り',accessory:'装飾',held:'持ち物'};
function storeSubSet(v){if(!(v in storePartLabels))return;storeSub=v;render()}
function storeVisible(x){if(storeFilter==='owned')return x.owned;if(storeFilter==='theme')return x.kind==='theme';if(storeFilter==='outfit')return x.kind!=='theme'&&x.kind===storeSub;return true}
function storeSetInfo(x){if(x.kind!=='bundle')return '';let total=x.parts.reduce((n,y)=>n+storePartPrice(y),0),credit=x.parts.reduce((n,y)=>n+(y.owned?storePartPrice(y):0),0);return '<p class="muted">単品合計 ¥'+total+' / セット割引 ¥'+(total-x.price_yen)+(credit?' / 所持分 −¥'+credit:'')+'</p><details class="store-set-parts"><summary>'+x.parts.length+'点セット / 所持 '+(Number.isFinite(x.missing)?x.parts.length-x.missing:x.parts.filter(y=>y.owned).length)+'点</summary>'+x.parts.map(y=>'<div>'+esc(y.name)+(y.owned?'（所持）':'')+'</div>').join('')+'</details>'}

function giftaleShopGearArt(a,R,P){
 const o='#292631',star='#e7c477',rose='#efd7a7',moon='#dce6ee';
 if(a.hat===13){P('4,12 14,8 18,0 29,-3 34,7 44,12 37,15 11,15',o);P('7,12 16,8 20,1 29,-1 32,8 41,12 36,13 12,13','#273b79');R(16,8,17,3,star);P('26,0 28,3 31,4 28,6 26,8 24,6 21,4 24,3',star)}
 if(a.hat===14){P('6,12 15,8 18,0 29,-1 34,8 42,12 37,15 11,15',o);P('9,12 17,9 20,2 28,1 32,9 39,12 35,13 13,13','#923449');R(15,9,18,2,rose);R(30,5,6,5,'#d65c7d');R(32,6,3,2,'#f5a9b5');R(29,10,3,2,'#69804e')}
 if(a.hat===15){P('7,24 7,12 12,4 23,-1 34,2 40,9 41,24 35,29 31,26 35,22 35,14 31,10 17,10 13,14 13,22 17,26 13,29',o);P('9,23 9,12 14,5 23,1 33,4 38,10 39,23 35,27 33,26 37,22 37,13 32,8 16,8 11,13 11,23 15,26 13,27','#566178');P('14,5 23,2 33,5 30,8 17,8','#8591a5');R(23,4,3,3,moon)}
 if([11,12,13].includes(a.held)){let colors={11:['#273b79',star],12:['#923449','#f3a8ba'],13:['#566178',moon]},[base,light]=colors[a.held];R(41,14,3,40,o);R(42,15,1,38,base);if(a.held===11){P('42,1 44,7 50,9 44,12 42,18 40,12 34,9 40,7',o);P('42,3 43,8 47,9 43,11 42,15 41,11 37,9 41,8',light)}else if(a.held===12){R(37,5,10,10,o);R(39,6,7,8,base);R(41,8,4,4,light);P('42,14 35,16 39,20 43,17','#69804e')}else{P('45,2 39,3 35,8 37,14 43,17 49,14 45,12 41,8',o);P('43,4 39,5 37,9 39,13 43,15 47,14 43,11 39,8',light)}}
 if(a.outfit===6){P('24,31 26,36 32,38 26,40 24,46 22,40 16,38 22,36',star)}
 if(a.outfit===7){R(21,33,6,5,'#e99aaa');R(23,34,2,2,'#923449');R(23,38,2,5,'#66804f')}
 if(a.outfit===8){P('21,31 26,30 24,34 26,38 29,39 24,41 20,38 19,34',moon)}
}
