// Optional test lab embedded inside the shop only in an explicitly generated
// development Sandbox build. It never grants game state locally.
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
window.GiftaleAppleSandbox={async open(){
  if(open||!plugin())return;
  open=true;
  const dialog=document.createElement('dialog');dialog.className='guide-dialog';
  dialog.innerHTML='<h2>Apple決済テスト</h2><p>開発専用・Sandbox。既存の購入やセーブには反映しません。</p><p data-status role="status">確認中…</p><div data-products></div><button data-refresh disabled>商品・購入状況を再取得</button><button data-restore disabled>購入を復元</button><button data-renew disabled>未完了購入を確認</button><button data-close>閉じる</button>';
  const status=dialog.querySelector('[data-status]'),products=dialog.querySelector('[data-products]'),refresh=dialog.querySelector('[data-refresh]'),restore=dialog.querySelector('[data-restore]'),renew=dialog.querySelector('[data-renew]'),close=dialog.querySelector('[data-close]');
  let busy=false,active=true;
  const shop=createSandboxShop({native:plugin(),session,invoke:async(body,token)=>{
    const {data,error}=await giftaleCloudClient.functions.invoke('giftale-ios-apple-sandbox',{body,headers:{Authorization:'Bearer '+token}});
    if(error||data?.error)throw Error('開発決済に接続できません');
    return data;
  }});
  const update=async()=>{
    const [items,summary]=await Promise.all([shop.offers(),shop.summary()]);
    if(!active)return;
    status.textContent='検証用購入済み：'+(summary.owned||[]).length+'種類／チケット：'+(summary.membership?.tickets||0)+'枚'+(summary.membership?.active_until?'／パス期限：'+new Date(summary.membership.active_until).toLocaleString('ja-JP'):'');
    products.replaceChildren();
    if(!items.length){products.textContent='Apple側で利用できるテスト商品はまだありません。';return}
    for(const p of items){
      const row=document.createElement('div');
      const owned=p.kind==='nonConsumable'&&(summary.owned||[]).includes(p.sku);
      const pass=p.kind==='subscription'&&Date.parse(summary.membership?.active_until)>Date.now();
      row.innerHTML='<strong>'+esc(p.displayName||p.sku)+'</strong><p>'+esc(p.displayPrice)+'</p><button '+(owned||pass?'disabled':'')+'>'+ (owned?'入手済み':pass?'加入中':'テスト購入')+'</button>';
      row.querySelector('button').onclick=()=>action(async()=>{const r=await shop.purchase(p.sku,1);return r.status==='pending'?'承認待ち':r.status==='cancelled'?'キャンセル':'購入確認完了'});
      products.append(row);
    }
  };
  const action=async(fn)=>{
    if(busy||!active)return;busy=true;dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{const msg=await fn();await update();if(active)status.textContent=msg+'／'+status.textContent}
    catch{if(active)status.textContent='処理できませんでした。未完了購入は復元・再確認できます。';}
    finally{busy=false;if(active){close.disabled=false;refresh.disabled=false;restore.disabled=false;renew.disabled=false;}}
  };
  const reconcile=async(restore)=>{const result=await shop.reconcile({restore});return '確認 '+result.completed.length+'件／保留 '+result.deferred.length+'件'};
  refresh.onclick=()=>action(async()=>'接続確認');
  restore.onclick=()=>action(()=>reconcile(true));renew.onclick=()=>action(()=>reconcile(false));
  close.onclick=()=>{if(!busy)dialog.close()};dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
  dialog.addEventListener('close',()=>{active=false;open=false;dialog.remove()},{once:true});document.body.append(dialog);dialog.showModal();
  await action(async()=> '接続確認');
}};
