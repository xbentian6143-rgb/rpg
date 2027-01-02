// Optional test lab embedded inside the shop only in an explicitly generated
// development Sandbox build. The game reads only authenticated server entitlements.
import {createSandboxShop} from './apple-sandbox-shop.mjs';
const plugin=()=>window.Capacitor?.Plugins?.GiftaleStoreKit;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let open=false;
function session(){
  // Global game variables are accessible from its installed module; no auth
  // namespace changes, no silent creation or switching of users.
  if(typeof giftaleCloudReady==='undefined'||!giftaleCloudReady||giftaleCloudConflict||giftaleResetting||!giftaleCloudClient||!giftaleCloudUser)
    throw Error('クラウド同期が必要です');
  const client=giftaleCloudClient,owner=giftaleCloudUser;
  return client.auth.getSession().then(({data,error})=>{
    if(error||giftaleCloudClient!==client||giftaleCloudUser!==owner||data.session?.user?.id!==owner)throw Error('アカウントが切り替わりました');
    return {userId:owner,accessToken:data.session.access_token};
  });
}
const makeShop=()=>createSandboxShop({native:plugin(),session,oneTimeOnly:window.GiftaleReleaseQA===true,invoke:async(body,token)=>{
  const {data,error}=await giftaleCloudClient.functions.invoke('giftale-ios-apple-sandbox',{body,headers:{Authorization:'Bearer '+token}});
  if(error||data?.error)throw Error('開発決済に接続できません');
  return data;
}});
const sharedShop=()=>{if(!sharedShop.instance)sharedShop.instance=makeShop();return sharedShop.instance};
window.GiftaleAppleSandbox={async offers(){return sharedShop().offers()},async purchase(sku,quantity,owner){
  const current=await session();
  if(current.userId!==owner||!await window.GiftaleNativeAccounts?.purchaseProtected())throw Error('アカウント連携が必要です');
  return sharedShop().purchase(sku,quantity,owner);
},async reconcile(restore,owner){
  const current=await session();
  if(current.userId!==owner||!await window.GiftaleNativeAccounts?.purchaseProtected())throw Error('アカウント連携が必要です');
  return sharedShop().reconcile({restore,expectedOwner:owner});
},async summary(){
  const value=await sharedShop().summary();
  if(value?.ready!==true||!Array.isArray(value.owned)||!value.counts||typeof value.counts!=='object')
    throw Error('Apple Sandbox not ready');
  return {...value,unread:0,friends:0,storyGifts:[]};
},async redeem(sku,requestId,owner){
  const current=await session();if(current.userId!==owner)throw Error('アカウントが切り替わりました');
  const r=await sharedShop().redeem(sku,requestId,owner);
  if(!['committed','already_committed'].includes(r?.status))throw Error('交換を確認できません');
  return r;
},async open(){
  if(window.GiftaleReleaseQA||open||!plugin())return;
  open=true;
  const dialog=document.createElement('dialog');dialog.className='guide-dialog';
  dialog.innerHTML='<h2>Apple決済テスト</h2><p>開発専用・Sandbox。テスト専用の新規セーブにだけ反映します。</p><p data-account class="muted"></p><button type="button" data-copy disabled>検証アカウントIDをコピー</button><p data-status role="status">確認中…</p><div data-products></div><button data-refresh disabled>商品・購入状況を再取得</button><button data-restore disabled>購入を復元</button><button data-renew disabled>未完了購入を確認</button><button data-close>閉じる</button>';
  const status=dialog.querySelector('[data-status]'),products=dialog.querySelector('[data-products]'),refresh=dialog.querySelector('[data-refresh]'),restore=dialog.querySelector('[data-restore]'),renew=dialog.querySelector('[data-renew]'),close=dialog.querySelector('[data-close]');
  let busy=false,active=true,connected=false;
  const shop=makeShop();
  const account=dialog.querySelector('[data-account]'),copy=dialog.querySelector('[data-copy]');
  let displayedAccount='';
  copy.onclick=async()=>{if(!displayedAccount)return;try{const native=window.Capacitor?.Plugins?.GiftaleDeviceUI;if(native?.copyAccountId)await native.copyAccountId({accountId:displayedAccount});else await navigator.clipboard.writeText(displayedAccount);status.textContent='検証アカウントIDをコピーしました。'}catch{status.textContent='コピーできませんでした。IDを長押ししてコピーしてください。'}};
  account.style.userSelect='text';
  const update=async()=>{
    const identity=await session();displayedAccount=identity.userId;account.textContent='検証アカウントID：'+displayedAccount;copy.disabled=false;
    const [items,summary]=await Promise.all([shop.offers(),shop.summary()]);
    if(!active)return;
    connected=true;
    status.textContent='検証用購入済み：'+(summary.owned||[]).length+'種類／チケット：'+(summary.membership?.tickets||0)+'枚'+(summary.membership?.active_until?'／パス期限：'+new Date(summary.membership.active_until).toLocaleString('ja-JP'):'');
    products.replaceChildren();
    if(!items.length){products.textContent='Apple側で利用できるテスト商品はまだありません。';return}
    for(const p of items){
      const row=document.createElement('div');
      const owned=p.kind==='nonConsumable'&&(summary.owned||[]).includes(p.sku);
      const pass=p.kind==='subscription'&&Date.parse(summary.membership?.active_until)>Date.now();
      row.innerHTML='<strong>'+esc(p.displayName||p.sku)+'</strong><p>'+esc(p.displayPrice)+'</p><button '+(owned||pass?'disabled':'')+'>'+ (owned?'入手済み':pass?'加入中':'テスト購入')+'</button>';
      row.querySelector('button').onclick=async()=>{
        if(busy||!active)return;
        if(window.GiftaleNativeAccounts&&!await window.GiftaleNativeAccounts.purchaseProtected()){
          status.textContent='購入した衣装や特典を守るため、先にApple・Game Center・Googleのいずれかで冒険データを保護してください。';
          if(!dialog.querySelector('[data-protect]')){const b=document.createElement('button');b.dataset.protect='1';b.textContent='アカウント連携へ';b.onclick=()=>{dialog.close();void window.GiftaleNativeAccounts.open()};status.after(b)}return;
        }
        return action(async()=>{const r=await shop.purchase(p.sku,1);return r.status==='pending'?'承認待ち':r.status==='cancelled'?'キャンセル':'購入確認完了'});};
      if(p.sku==='set-star'&&Number(summary.membership?.tickets)>0){
        const redeem=document.createElement('button');redeem.textContent='交換チケット1枚で入手';
        redeem.onclick=()=>action(async()=>{
          const identity=await session();
          // Preserve request ID on transport failure; retry cannot consume twice.
          const key=v2DevKey('apple-redeem:'+identity.userId+':'+p.sku);
          let requestId=localStorage.getItem(key);
          if(!requestId){requestId=crypto.randomUUID();localStorage.setItem(key,requestId)}
          const result=await shop.redeem(p.sku,requestId);
          if(!['committed','already_committed'].includes(result.status))throw Error('交換未確認');
          localStorage.removeItem(key);return 'チケット交換完了';
        });row.append(redeem);
      }
      products.append(row);
    }
  };
  const action=async(fn)=>{
    if(busy||!active)return;busy=true;dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{const msg=await fn();await update();if(typeof storeRefresh==='function')await storeRefresh(true);if(active)status.textContent=msg+'／'+status.textContent}
    catch{if(active)status.textContent=connected?'処理できませんでした。未完了購入は復元・再確認できます。':account.textContent?'接続を確認できません。上の検証アカウントIDを開発者に共有し、許可後に再取得してください。':'クラウド同期を完了し、もう一度商品を再取得してください。';}
    finally{busy=false;if(active){close.disabled=false;refresh.disabled=false;restore.disabled=false;renew.disabled=false;copy.disabled=!displayedAccount;}}
  };
  const reconcile=async(restore)=>{const result=await shop.reconcile({restore});return '確認 '+result.completed.length+'件／保留 '+result.deferred.length+'件'};
  refresh.onclick=()=>action(async()=>'接続確認');
  restore.onclick=()=>action(()=>reconcile(true));renew.onclick=()=>action(()=>reconcile(false));
  close.onclick=()=>{if(!busy)dialog.close()};dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('close',()=>{active=false;open=false;dialog.remove()},{once:true});document.body.append(dialog);dialog.showModal();
  await action(async()=> '接続確認');
}};
