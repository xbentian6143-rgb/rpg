(()=>{
 const M=GiftaleNewYearModel;
 // QA state is separate from cloud saves/real payment history and cannot grant a real entitlement.
 const qa=false; // Production never enables mock purchasing from a URL.
 const key='giftale-newyear-qa-v2';
 let state=M.initial(),time=M.START+3600000;
 if(qa)try{state=JSON.parse(sessionStorage.getItem(key))||state}catch{}
 const now=()=>qa?time:Date.now();
 // The development host may rehearse with the sandbox before the real launch.
 // Mock mode remains isolated and never calls Stripe.
 const sandboxHost=false;
 const visible=()=>M.open(now())||(!qa&&sandboxHost&&now()>=Date.parse('2027-01-01T00:00:00+09:00')&&now()<M.END);
 const keep=()=>{if(qa)sessionStorage.setItem(key,JSON.stringify(state))};
 const orig={open:storeOpen,badge:storeTicketBadge,info:storeTicketInfo,pass:storeMembershipPage,shop:storeShopPage,detail:storeDetailRender,tickets:storeMembershipTickets,home:giftaleHome.markup,active:storeMembershipActive,own:storeOwn,filter:storeFilterSet,unread:v2InboxUnread,purchaseComplete:storePurchaseComplete};
 let saleTab=false,previewDialog=null,previewCategory=null,returnCategory="outfit";
 // Best-effort telemetry through the existing bounded first-party analytics log.
 // No additional save, authentication, payment or network calls for access events.
 let saleSource='direct',seenOwner=null,seenSave=null,seen=new Set();
 const track=(event,meta={},once=null)=>{
  try{
   if(qa||!visible()&&event!=='newyear_purchase_complete'&&event!=='newyear_redeem_complete'&&event!=='newyear_redeem_click')return;
   if(seenOwner!==giftaleCloudUser||seenSave!==accountSave){seenOwner=giftaleCloudUser;seenSave=accountSave;seen.clear()}
   if(once&&seen.has(once))return;
   if(window.giftaleMonetization?.emit(event,meta)&&once)seen.add(once);
  }catch{}
 };
 const product=n=>'newyear-ticket-'+n;
 const trackSource=el=>el?.closest?.('.ny-popup')?'popup':el?.closest?.('.ny-notice-entry,.ny-notice-body,.ny-notice')?'notice':el?.closest?.('.ny-home-sale-button')?'home_banner':el?.closest?.('.ny-banner')?'shop_banner':el?.closest?.('dialog')?'ticket_info':'direct';
 function trackVisible(){
  try{
   if(!visible()||document.hidden)return;
   const modal=document.querySelector('dialog[open]');
   for(const el of document.querySelectorAll('.ny-home-sale-button,.ny-banner,.ny-notice-entry,.ny-notice,.ny-popup[open],.ny-sale,.ny-offer[data-ny-product]')){
    if(modal&&!modal.contains(el)&&modal!==el)continue;
    if(el.closest('dialog:not([open])'))continue;
    const r=el.getBoundingClientRect(),h=Math.min(r.bottom,innerHeight)-Math.max(r.top,0);
    if(r.width<=0||r.height<=0||h<Math.min(100,r.height*.25)||r.right<=0||r.left>=innerWidth)continue;
    const source=trackSource(el),item=el.dataset.nyProduct;
    if(item)track('newyear_offer_view',{product:item,source:saleSource},'offer:'+item);
    else if(el.matches('.ny-sale'))track('newyear_sale_view',{source:saleSource},'sale:'+saleSource);
    else if(el.matches('.ny-popup'))track('newyear_popup_view',{source},'popup');
    else if(el.matches('.ny-notice-entry,.ny-notice'))track('newyear_notice_view',{source},'notice');
    else track('newyear_banner_view',{source},'banner:'+source);
   }
  }catch{}
 }
 storeOpen=async function(...args){saleTab=false;return orig.open.apply(this,args)};
 const ready=()=>storeStripeDev()&&storeSummary?.ready===true&&storeMembership()?.ready===true;
 const limited=()=>qa?state.limited:storeMembership()?.sale_limited===true;
 const readKey=()=>v2DevKey('giftale-newyear-read-'+(giftaleCloudUser||'guest'));
 const isRead=()=>{try{return qa?state.read:localStorage.getItem(readKey())==='1'}catch{return false}};
 const markRead=()=>{if(qa){state=M.apply(state,'read',null,now());keep()}else try{localStorage.setItem(readKey(),'1')}catch{}};
 
 const banner=()=>'<button type="button" class="ny-banner" onclick="GiftaleNewYear.open(this)"><span class="ny-banner-body"><span class="ny-banner-heading"><b><span class="ny-spark" aria-hidden="true">✦</span> 新年記念セール</b><small>1/1〜1/7限定</small></span><span class="ny-banner-offers"><span class="ny-banner-ticket-group"><span class="ny-banner-product"><img src="media/ticket-series.png" alt="">衣装・テーマ交換チケット</span><span class="ny-banner-ticket-packs"><span class="ny-banner-featured"><span>お一人様1回限り</span><strong>4枚 ¥1,000</strong></span><span><span>期間中何度でも</span><strong>3枚 ¥1,000</strong></span></span></span><span class="ny-banner-pass"><span class="ny-banner-product">月額パス</span><span>初回限定</span><strong>7日間無料</strong></span></span></span></button>';
 const homeBanner=()=>'<button type="button" class="ny-home-sale-button" onclick="GiftaleNewYear.open(this)" aria-label="新年記念セール、セール会場はこちら"><span class="ny-home-sale-title"><b>✦ 新年記念セール</b><small>1/1〜1/7限定</small></span><span class="ny-home-sale-deals"><span class="ny-home-ticket"><img src="media/ticket-series.png" alt=""><span>交換チケット<br><strong>4枚 ¥1,000</strong></span></span><span class="ny-home-sale-other"><span>3枚 ¥1,000</span><span>初回パス7日無料</span></span></span><span class="ny-home-sale-cta">セール会場はこちら</span></button>';
 // Reset the actual shop scroll container, not a descendant via scrollIntoView.
 // The latter can scroll the root during the home-to-shop layout transition.
 function scrollShopTop(){
  const reset=()=>{if(screen!=='shop')return;const app=document.getElementById('app');if(app)app.scrollTop=0;const root=document.scrollingElement;if(root)root.scrollTop=0};
  reset();requestAnimationFrame(reset);
 }
 const ticketArt=n=>'<div class="ny-ticket-art">'+Array.from({length:n},(_,i)=>'<img alt="" src="media/ticket-series.png" style="--i:'+i+'">').join('')+'</div>';
 const btnNY=(label,op,disabled=false)=>'<button type="button" class="ny-cta" onclick="'+op+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const passEligible=()=>qa?!state.trialUsed&&!state.paid:storeMembership()?.trial_eligible===true;
 function contents(){
  return '<div class="ny-sale"><header class="ny-hero"><span>2027 · HAPPY NEW YEAR</span><h2>新年記念セール</h2><p>新しい年を、新しい装いで。</p><small>1月1日 12:00 ～ 1月7日 23:59（日本時間）</small></header>'+
   (qa?'<p class="ny-qa">疑似決済モード（Stripe未接続）・実際の決済やセーブへの付与はありません。所持 '+state.tickets+'枚'+(M.active(state,now())?' ／ パス有効・全テーマ解放':'')+'</p>':'')+
   '<section class="ny-offer ny-limited" data-ny-product="newyear-ticket-4"><span class="ny-label">お一人様1回限り</span>'+ticketArt(4)+'<h3>衣装・テーマ交換チケット 4枚</h3><p>3人分の衣装シリーズ＋好きなテーマ1つにも！</p><div class="ny-value">通常購入なら <b>2,000〜2,400円分</b></div><strong class="ny-price"><small>今なら</small> ¥1,000</strong><div class="ny-value-note">※交換する商品によって金額は異なります。</div>'+btnNY(limited()?'購入済み':'購入する','GiftaleNewYear.buy(4)',limited()||!visible()||(!qa&&storeStripeDev()&&!ready()))+'</section>'+
   '<section class="ny-offer" data-ny-product="newyear-ticket-3"><span class="ny-label">期間中何度でも</span>'+ticketArt(3)+'<h3>衣装・テーマ交換チケット 3枚</h3><p>旅団の衣装を揃えよう。</p><div class="ny-value">通常購入なら <b>1,500〜1,800円分</b></div><strong class="ny-price"><small>今なら</small> ¥1,000</strong><div class="ny-value-note">※交換する商品によって金額は異なります。</div>'+btnNY('購入する','GiftaleNewYear.buy(3)',!visible()||(!qa&&storeStripeDev()&&!ready()))+'</section>'+
   '<section class="ny-offer" data-ny-product="newyear-trial"><span class="ny-label">お一人様1回限り・初回限定</span><h3>月額パス 7日間無料体験</h3>'+membershipVisual('theme')+(giftaleDetailAnalysis.salePreview?.()||'')+'<p>全テーマ解放・リーダー切替・冒険の詳細分析</p><strong class="ny-price">¥0</strong><p class="ny-trust">決済情報の登録不要・自動課金なし</p><p>開始から7日間で自動終了します。有料パスへの切り替えはご希望の方だけ。無料期間中の交換チケット付与はありません。</p>'+((qa?state.trialUntil:Date.parse(storeMembership()?.trial_until))>now()?'<p class="ny-trial-state">体験中：'+new Date(qa?state.trialUntil:storeMembership().trial_until).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'まで</p>':btnNY((passEligible()||!qa&&!storeStripeDev())?'7日間無料で体験する':(qa?state.trialUsed:storeMembership()?.trial_until)?'体験済み':'無料体験対象外','GiftaleNewYear.trial()',!visible()||(qa?!passEligible():storeStripeDev()&&!passEligible())))+'</section>'+
   ''+
   (qa?'<details class="ny-test"><summary>開発テスト操作</summary><p>検証日時：'+new Date(time).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'</p>'+btnNY('開催期間に戻す',"GiftaleNewYear.clock('start')")+btnNY('セール終了後',"GiftaleNewYear.clock('end')")+btnNY('7日間経過・終了通知を検証',"GiftaleNewYear.expire()")+btnNY('テスト状態をリセット',"GiftaleNewYear.reset()")+'</details>':'')+'</div>';
 }
 const noticeId='local:newyear-20270101';
 function noticeBody(){return '<div class="ny-notice-body">'+ '<p>あけましておめでとうございます！</p><p>Giftaleの正式リリースから、約1週間が経ちました。</p><p>個人で開発しているゲームですが、想像以上に多くの方に遊んでいただき、ストーリーをクリアしたり、魔法を極めたり、それぞれの旅団で冒険を楽しんでくださっていることを、本当に嬉しく思っています。</p><p>皆さまが楽しんでくださっていることが、日々の開発の大きな励みになっています。</p><p>そんな皆さまへの感謝を込めて、1月1日〜7日の期間限定で、新年記念キャンペーンを開催します。</p><p>この機会に、仲間たちのおしゃれや拠点の模様替えなども楽しんでいただければ幸いです。</p><p>これからも、皆さまが長く楽しめる世界を作っていけるよう、少しずつGiftaleを育てていきたいと思います。</p><p>本年もGiftaleをよろしくお願いいたします！</p><hr><ul><li><strong>衣装・テーマ交換チケット4枚 ¥1,000</strong><small>お一人様1回限り</small></li><li>衣装・テーマ交換チケット3枚 ¥1,000<small>期間中何度でも購入可能</small></li><li>月額パス 初回7日間無料<small>決済情報不要・自動課金なし</small></li></ul><p>チケットでテーマも永久交換できるようになりました。</p>'+btnNY('セール会場へ','GiftaleNewYear.open(this)')+'</div>'}
 function notice(){return panel('<div class="store-mail-meta ny-notice-entry"><span>イベント</span><small>'+esc(storeDate(new Date(M.START).toISOString()))+'</small>'+(!isRead()?'<span class="store-unread">未読</span>':'')+'</div><strong>新年のご挨拶と、感謝を込めた新年キャンペーン</strong>'+(storeOpened===noticeId?noticeBody()+btn('閉じる','GiftaleNewYear.closeNotice()',storeBusy):btn('読む','GiftaleNewYear.readNotice()',storeBusy)))}
 function refresh(){if(previewDialog?.open){previewPaint();return}if(screen==='shop'&&qa){storeCatalog=storeWardrobeCatalog(renewalStoreCatalog);for(const x of storeCatalog)x.checkout_available=false}render();if(storeDetailDialog?.open)storeDetailRender()}
 async function act(op,arg,label){if(!qa)return;try{if(label&&!await giftaleDialog.ask(label,{title:'開発検証',yes:'テスト確定'}))return;state=M.apply(state,op,arg,now());keep();refresh();if(['buy','redeem','trial'].includes(op))void giftaleDialog.notice(op==='buy'?'交換チケット'+arg+'枚を入手しました。':op==='trial'?'無料体験を開始しました。7日後に自動終了します。請求はありません。':(renewalStoreCatalog.find(x=>x.id===arg)?.name||'商品')+'を入手しました。',{title:op==='redeem'?'交換完了':'テスト完了'})}catch(e){void giftaleDialog.notice(e.message,{title:'確認'})}}
 storePurchaseComplete=function(order){
  const pack=order?.product_id==='newyear-ticket-4'?4:order?.product_id==='newyear-ticket-3'?3:0;
  if(!pack||order.status!=='paid')return orig.purchaseComplete(order);
  if(order.id)track('newyear_purchase_complete',{product:product(pack),order:order.id},'paid:'+order.id);
  if(screen!=='shop')return;
  void giftaleDialog.notice('衣装・テーマ交換チケット'+pack+'枚を入手しました。',{title:'購入完了',yes:'閉じる'});
 };
 function select(v){saleTab=false;orig.filter(v)}
 storeFilterSet=select;
 storeMembershipTickets=()=>orig.tickets()+(qa?state.tickets:0);
 storeTicketBadge=()=>'<button type="button" class="shop-ticket-badge" onclick="storeTicketInfo()" aria-label="衣装・テーマ交換チケット '+storeMembershipTickets()+'枚"><img src="media/ticket-series.png" alt=""><strong>'+storeMembershipTickets()+'</strong></button>';
 storeTicketInfo=()=>{const d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>衣装・テーマ交換チケット</h2><p>所持 '+storeMembershipTickets()+'枚。1枚で対象衣装1セット、またはテーマ1種類を永久入手できます。未使用分は繰り越しできます。</p>'+btnNY('衣装シリーズを選ぶ',"GiftaleNewYear.category('outfit');this.closest('dialog').close()")+btnNY('テーマを選ぶ',"GiftaleNewYear.category('theme');this.closest('dialog').close()")+(visible()?btnNY('新年記念セール',"this.closest('dialog').close();GiftaleNewYear.open(this)"):'')+'<button onclick="this.closest(\'dialog\').close()">閉じる</button>';d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()};
 storeMembershipPage=()=> {let h=orig.pass().replaceAll('衣装シリーズ交換チケット','衣装・テーマ交換チケット').replace('お好きな1シリーズを選んで1セット永久に入手できます。','お好きな衣装1シリーズ、またはテーマ1種類を永久に入手できます。').replace('対象の拠点テーマを自由に利用','全拠点テーマを自由に利用');const until=qa?state.trialUntil:Date.parse(storeMembership()?.trial_until);return until>now()?h.replace('会員特典が有効です','無料体験中（'+new Date(until).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'まで）・自動課金なし'):h};
 
 // Only display QA entitlement in this separate, explicit preview mode. Never normalize or write QA entitlement to cloud.
 storeShopPage=function(){
  const h=orig.shop();
  if(!visible()&&!saleTab)return h;
  if(saleTab)return '<div class="ny-sale-nav"><button type="button" onclick="GiftaleNewYear.back()">戻る</button><span class="ny-balance">交換チケット '+storeMembershipTickets()+'枚</span></div>'+contents();
  return h.replace('<div class="shop-category-tabs"',banner()+'<div class="shop-category-tabs"');

 };
 const expired=()=>qa?M.expired(state,now()):storeMembership()?.trial_ended_unread===true;
 function expiryNotice(){return '<section class="ny-notice"><h3>無料体験期間が終了しました</h3><p>7日間お試しいただき、ありがとうございます。料金は一切発生していません。気に入った特典があれば、いつでも月額パスにご登録いただけます。</p>'+btnNY('月額パスを見る','GiftaleNewYear.expiryAck(true)')+'<button class="ny-dismiss" onclick="GiftaleNewYear.expiryAck(false)">確認しました</button></section>'}
 storeInboxExtraNotices=()=>expired()?expiryNotice():'';
 storeInboxExtraRows=()=>visible()?[{published_at:new Date(M.START).toISOString(),html:notice()}]:[];
 storeInboxExtraUnread=()=>(visible()&&!isRead()?1:0)+(expired()?1:0);
 v2InboxUnread=()=>orig.unread()+storeInboxExtraUnread();
 giftaleHome.markup=function(v){let h=orig.home(v);return visible()?h.replace('<div class="gh-stage"', '<div class="ny-home-banner">'+homeBanner()+'</div><div class="gh-stage"'):h};
 storeDetailRender=function(){
  orig.detail();const x=storeCatalog.find(x=>x.id===storeDetailId),d=storeDetailDialog;
  if(!d||!x||!x.for_sale||!(x.kind==='theme'&&x.asset!=='classic'||x.kind==='bundle'&&membershipSeries.has(x.id)))return;
  const owned=x.kind==='theme'&&(orig.own(x.id)||qa&&state.owned[x.id]);
  for(const b of d.querySelectorAll('button[onclick]'))if(b.getAttribute('onclick').includes('storeRedeemSeries'))b.remove();
  const n=document.createElement('section');n.className='ny-exchange';
  n.innerHTML='<strong>衣装・テーマ交換チケット</strong><p>1枚で永久入手。所持 '+storeMembershipTickets()+'枚</p>'+btnNY(owned?'交換済み':x.kind==='theme'?'チケット1枚でテーマ交換':'チケット1枚で衣装交換','GiftaleNewYear.redeem()',owned||storeMembershipTickets()<1||(!qa&&!storeStripeDev()));
  d.append(n);
 };
 function operationWait(kind){
   const d=document.createElement('dialog');d.className='guide-dialog giftale-custom-dialog giftale-checkout-preparing';
   const h=document.createElement('h2');h.textContent=kind==='redeem'?'チケット交換中です…':kind==='trial'?'無料体験の開始処理中です…':'購入内容を確認中です…';
   const p=document.createElement('p');p.textContent='反映しています。そのままお待ちください。';p.setAttribute('role','status');
   const spinner=document.createElement('span');spinner.className='giftale-checkout-spinner';spinner.setAttribute('aria-hidden','true');
   d.append(spinner,h,p);d.addEventListener('cancel',e=>e.preventDefault());document.body.append(d);d.showModal();return {dispose(){if(d.open)d.close();d.remove()}};
 }
 async function real(op,arg){
   if(qa)return;
   const item=op==='buy'?product(arg):op==='trial'?'newyear-trial':arg;
   const meta={product:item,source:op==='redeem'?'shop_detail':saleSource};
   track(op==='buy'?'newyear_buy_click':op==='trial'?'newyear_trial_click':'newyear_redeem_click',meta);if(storeBusy){track('newyear_action_blocked',{...meta,kind:'busy'});return}if(!storeStripeDev()){track('newyear_action_blocked',{...meta,kind:'account_link_required'});giftaleAccountDialog();return}
   if(op==='buy'&&!ready()){track('newyear_action_blocked',{...meta,kind:'not_ready'});return void giftaleDialog.notice('決済の準備中です。',{title:'確認'})}
   if(op!=='redeem'&&!visible())return;
   const owner=giftaleCloudUser;
   storeBusy=true;let progress=null,checkout=null,trialStarted=false;
   try{
    if(op==='redeem'){
      const x=storeCatalog.find(y=>y.id===arg);if(!x||!storeMembershipTickets())return;
      if(!await giftaleDialog.ask(x.name+'をチケット1枚で永久交換します。',{title:'チケット交換',yes:'交換する'}))return;
      if(owner!==giftaleCloudUser||storeDetailId!==arg)return;
      const key=v2DevKey('giftale-ny-redeem-'+owner+'-'+arg);let id=sessionStorage.getItem(key)||crypto.randomUUID();sessionStorage.setItem(key,id);
      progress=operationWait('redeem');
      await storeStripeCall('membership_redeem',{series:arg,request_id:id});if(owner===giftaleCloudUser)track('newyear_redeem_complete',meta);sessionStorage.removeItem(key);
      // The server has confirmed the exchange. Do not report failure merely
      // because a subsequent catalogue refresh failed.
      let refreshFailed=false;
      try{await storeRefresh(true);if(owner!==giftaleCloudUser||giftaleRestorePending())return;const catalog=await storeRPC('catalog');if(owner!==giftaleCloudUser||giftaleRestorePending())return;storeCatalog=catalog}
      catch(e){refreshFailed=true;console.warn('Exchange catalogue refresh pending',e)}
      if(owner!==giftaleCloudUser||giftaleRestorePending())return;
      storeMessage='交換が完了しました。';
      render();if(storeDetailDialog?.open)storeDetailRender();
      progress?.dispose();progress=null;
      await giftaleDialog.notice(x.name+'を入手しました。'+(refreshFailed?'表示が更新されない場合は再読み込みしてください。':''),{title:'交換完了',yes:'閉じる'});
    }else{
      if(op==='trial'&&!passEligible()||op==='buy'&&arg===4&&limited())return;
      if(op==='trial'){
       if(!await giftaleDialog.ask('7日間無料体験を開始しますか？ 決済情報の登録は不要です。7日後に自動終了し、料金は一切発生しません。',{title:'無料体験の開始',yes:'無料体験を開始する'})){track('newyear_trial_cancel',meta);return}track('newyear_trial_confirm',meta);
       if(owner!==giftaleCloudUser||!visible())return;
       progress=operationWait('trial');
       const q=await storeStripeCall('membership_trial_start');trialStarted=true;if(owner===giftaleCloudUser)track('newyear_trial_start',meta);await storeRefresh(true);if(owner!==giftaleCloudUser||giftaleRestorePending())return;
       progress?.dispose();progress=null;
       void giftaleDialog.notice('無料体験を開始しました。'+new Date(q.trial_until).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'までお楽しみください。終了後に自動課金はありません。',{title:'無料体験が始まりました'});
      }else{
       checkout=window.giftaleCheckoutTelemetry?.attempt('shop',{product:item,quantity:1,mode:'full'});
       const opts={name:'衣装・テーマ交換チケット'+arg+'枚',amount:1000,test:false};
       if(!await (checkout?checkout.confirm(opts):giftaleDialog.checkout(opts))){track('newyear_checkout_cancel',meta);return}
       track('newyear_checkout_confirm',meta);
       if(owner!==giftaleCloudUser){checkout?.blocked('account_changed');return}
       if(!visible()){checkout?.blocked('sale_closed');return}
       const args={product:'newyear-ticket-'+arg,expected_amount:1000,quantity:1,purchase_mode:'full'};
       const q=await (checkout?checkout.prepare('start',args):storeStripeCall('start',args));
       if(q.url){track('newyear_checkout_redirect',{...meta,order:q.order?.id});if(checkout)checkout.redirect(q.url,q.order??null);else storeStripeRedirect(q.url,q.order??null);return}progress=operationWait('reflect');await storeRefresh(true);
      }
    }
   }catch(e){checkout?.failed(e);if(owner===giftaleCloudUser&&op!=='redeem'&&!trialStarted)track(op==='buy'?'newyear_checkout_error':'newyear_trial_error',meta);progress?.dispose();progress=null;void giftaleDialog.notice(e.message,{title:'処理を完了できませんでした'})}finally{progress?.dispose();storeBusy=false;render();if(storeDetailDialog?.open)storeDetailRender()}
 }
 function previewPaint(){
  if(!previewDialog)return;
  let html=contents();
  if(previewCategory){
   const rows=renewalStoreCatalog.filter(x=>x.for_sale&&(previewCategory==='theme'?x.kind==='theme'&&x.asset!=='classic':x.kind==='bundle'&&membershipSeries.has(x.id)));
   html='<h2>交換対象：'+(previewCategory==='theme'?'テーマ':'衣装シリーズ')+'</h2><p>所持 '+state.tickets+'枚</p>'+btnNY('セールへ戻る','GiftaleNewYear.previewBack()')+'<div class="ny-preview-list">'+rows.map(x=>'<section class="ny-offer"><h3>'+esc(x.name)+'</h3>'+storeProductPreview(x)+'<p>交換済み '+(state.owned[x.id]||0)+'</p>'+btnNY('チケット1枚で交換','GiftaleNewYear.previewRedeem(\''+x.id+'\')',state.tickets<1||x.kind==='theme'&&state.owned[x.id])+'</section>').join('')+'</div>';
  }
  previewDialog.innerHTML=html+'<button class="ny-cta" onclick="this.closest(\'dialog\').close()">閉じる</button>';
 }
 function previewOpen(){if(!qa)return;previewDialog?.close();const d=document.createElement('dialog');previewDialog=d;previewCategory=null;d.className='guide-dialog ny-preview-dialog';d.addEventListener('close',()=>{d.remove();if(previewDialog===d)previewDialog=null},{once:true});document.body.append(d);previewPaint();d.showModal()}
 window.GiftaleNewYear={
  readNotice(){if(screen!=='inbox'||storeInboxTab!=='notice'||storeBusy||!visible())return;markRead();storeOpened=noticeId;render();trackVisible()},
  closeNotice(){if(screen!=='inbox'||storeOpened!==noticeId)return;storeOpened=null;render()},
  async open(el){if(!visible())return;const source=trackSource(el);track('newyear_sale_click',{source});markRead();if(screen!=='shop')await storeOpen('shop');if(screen!=='shop')return;saleSource=source;returnCategory=storeFilter;saleTab=true;refresh();scrollShopTop();trackVisible()},
  back(){saleTab=false;select(returnCategory);refresh();scrollShopTop()},
  async expiryAck(goPass){if(qa){state=M.apply(state,'ack',null,now());keep()}else {try{await storeStripeCall('membership_trial_ack');await storeRefresh(true)}catch(e){return void giftaleDialog.notice(e.message,{title:'確認'})}}if(goPass)await storeOpen('shop','membership');else refresh()},
  category(v){if(previewDialog?.open){if(v==='membership'){previewCategory=null}else previewCategory=v;previewPaint();return}saleTab=false;select(v);refresh()},
  previewOpen,previewBack(){previewCategory=null;previewPaint()},previewRedeem(id){const x=renewalStoreCatalog.find(y=>y.id===id);if(qa&&x)act('redeem',id,x.name+'を交換するテストです。')},
  buy:n=>!qa?real('buy',n):act('buy',n,'交換チケット'+n+'枚を1,000円で購入するテストです。実際の請求はありません。'),
  trial:()=>!qa?real('trial'):act('trial',null,'7日間無料体験を開始しますか？ 決済情報不要・自動課金なし。7日後に自動終了します。'),
  redeem(){const x=storeCatalog.find(x=>x.id===storeDetailId);if(x&&!qa)return real('redeem',x.id);if(x)act('redeem',x.id,x.name+'をチケット1枚で永久交換するテストです。')},
  clock(v){time=v==='end'?M.END:M.START+3600000;refresh()},
  expire(){if(!qa||!state.trialUsed)return;time=Math.max(time,state.trialUntil);keep();previewDialog?.close();saleTab=false;void storeOpen('inbox').then(()=>{storeInboxTab='notice';refresh()})},
  reset(){if(!qa)return;state=M.initial();time=M.START+3600000;keep();refresh()}
 };
 let popupSeen=false;
 // One automatic announcement per browser/device slot, independent of the
 // logged-in account and inbox read status. OAuth reloads must not replay it.
 const popupKey=v2DevKey('giftale-newyear-2027-popup-seen');
 const hasSeenPopup=()=>{try{return localStorage.getItem(popupKey)==='1'}catch{return false}};
 const rememberPopup=()=>{popupSeen=true;if(!qa)try{localStorage.setItem(popupKey,'1')}catch{}};
 const popupSafe=()=>screen==='home'&&document.body.dataset.screen==='home'&&giftaleResumeReady&&!giftaleRestorePending()&&!giftaleCloudConflict&&!giftaleResetting&&!giftaleFlowActive&&!giftalePlayPaused&&!giftaleAuthActionBusy&&!guideOpen&&!guideQueue.length&&!storeBusy&&!document.hidden&&!document.querySelector('dialog[open]');
 const popupQA=false;
 const forcePopup=popupQA&&new URLSearchParams(location.search).get('newyearPopup')==='1';
 const showPopup=()=>{if(!popupSafe())return;
  const d=document.createElement('dialog');d.className='guide-dialog ny-popup';d.innerHTML='<div class="ny-hero"><span>2027 · HAPPY NEW YEAR</span><h2>新年記念セール</h2><p>1月1日〜7日限定</p></div>'+ticketArt(4)+'<ul class="ny-popup-offers" aria-label="セール商品"><li class="ny-popup-featured"><strong class="ny-popup-title">衣装・テーマ交換チケット4枚 ¥1,000</strong><small>お一人様1回限り</small></li><li><span class="ny-popup-title">衣装・テーマ交換チケット3枚 ¥1,000</span><small>期間中何度でも購入可能</small></li><li>月額パス 初回7日間無料<small>決済情報不要・自動課金なし</small></li></ul>'+btnNY('セールを確認する',"this.closest(\'dialog\').close();GiftaleNewYear.open(this)")+'<button onclick="this.closest(\'dialog\').close()">あとで見る</button>';let proceeded=false;d.addEventListener('click',e=>{if(e.target.closest('.ny-cta'))proceeded=true},true);d.addEventListener('close',()=>{if(!proceeded)track('newyear_popup_dismiss',{source:'popup'});d.remove()},{once:true});document.body.append(d);try{d.showModal();rememberPopup();track('newyear_popup_view',{source:'popup'},'popup')}catch(e){d.remove()}};
 const announce=()=>{if(popupSeen||!popupSafe()||(!forcePopup&&(!visible()||isRead()||(!qa&&hasSeenPopup()))))return;showPopup()};
 let saleWasVisible=visible();
 setInterval(()=>{const v=visible();if(v!==saleWasVisible&&['home','shop'].includes(screen)&&!giftaleRestorePending()&&!storeBusy&&!document.querySelector('dialog[open]')){saleWasVisible=v;if(!v)saleTab=false;render();if(storeStripeDev())void storeRefresh(true).then(()=>{if(['home','shop'].includes(screen)&&!storeBusy&&!giftaleRestorePending()&&!document.querySelector('dialog[open]'))render()}).catch(()=>{});}announce();trackVisible()},1600);
 if(qa){storeStripeDev=()=>false;const goQA=()=>{if(!document.querySelector('.ny-qa-launch:not(.ny-qa-popup-launch)')){const b=document.createElement('button');b.className='ny-qa-launch';b.textContent='新年セール検証';b.onclick=()=>screen==='home'?window.GiftaleNewYear.open(this):window.GiftaleNewYear.previewOpen();document.body.append(b)}};setInterval(goQA,1000)}
 if(popupQA){const goPopupQA=()=>{if(!document.querySelector('.ny-qa-popup-launch')){const b=document.createElement('button');b.className='ny-qa-launch ny-qa-popup-launch';b.textContent='ポップアップ再表示';b.onclick=showPopup;document.body.append(b)}};goPopupQA();setInterval(goPopupQA,1000)}
})();
