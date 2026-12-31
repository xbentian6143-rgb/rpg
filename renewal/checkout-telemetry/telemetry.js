// Isolated, best-effort checkout diagnostics. Never mutate saves or payment state.
(function(root){
 'use strict';
 const LIMIT=96,TTL=7*86400000,pending=new Map(),inflight=new Set();
 const events=new Set(['confirm_shown','confirm_click','confirm_cancel','prepare_start','prepare_error','session_ready','redirect_requested','no_redirect']);
 const reasons=new Set(['cancel_button','dismiss','external_close','dialog_busy','dialog_open_error','account_changed','checkout_unavailable','shop_closed','shop_owner_changed','summary_not_ready','google_not_linked','sale_closed','product_unavailable','price_changed','membership_changed','dialog_closed','busy','network','timeout','invalid_url','pending_order','auth_required','service_unavailable','request_failed','unexpected','already_paid','no_url','invalid_quantity','invalid_mode','invalid_amount','already_owned','beta_disabled']);
 const safe=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(v)?v:null;
 const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:null;
 const ownerNow=()=>{try{return giftaleCloudUser||null}catch{return null}};
 const clientNow=()=>{try{return giftaleCloudClient||null}catch{return null}};
 const key=owner=>'giftale-checkout-telemetry-v1:'+owner;
 function load(owner){
  if(pending.has(owner))return pending.get(owner);
  let rows=[];try{const v=JSON.parse(localStorage.getItem(key(owner))||'[]');if(Array.isArray(v))rows=v.filter(x=>x&&uuid(x.attempt_id)&&events.has(x.event)&&Date.parse(x.client_at)>Date.now()-TTL).slice(-LIMIT)}catch{}
  pending.set(owner,rows);return rows;
 }
 function persist(owner,rows){pending.set(owner,rows);try{localStorage.setItem(key(owner),JSON.stringify(rows))}catch{}}
 function flush(owner=ownerNow()){
  if(!owner||owner!==ownerNow()||inflight.has(owner))return;
  const client=clientNow(),rows=load(owner);if(!client||!rows.length)return;
  inflight.add(owner);
  // Separate RPC, no dependency in the order or redirect flow.
  void (async()=>{try{
    while(owner===ownerNow()&&client===clientNow()&&load(owner).length){
     const row=load(owner)[0];if(Date.parse(row.client_at)<=Date.now()-TTL){persist(owner,load(owner).slice(1));continue}
     const result=await client.rpc('giftale_checkout_telemetry',{arg:row});
     if(result.error||result.data?.ok!==true)return;
     persist(owner,load(owner).filter(x=>x.attempt_id!==row.attempt_id||x.event!==row.event));
    }
   }catch{}finally{inflight.delete(owner)}})();
 }
 function errorReason(error){
  const m=String(error?.message||'').toLowerCase();
  if(/アカウントが切り替わ|account changed/.test(m))return 'account_changed';
  if(/timeout|timed out|タイムアウト/.test(m))return 'timeout';
  if(/network|failed to fetch|通信|offline|接続|クラウド同期/.test(m))return 'network';
  if(/url|不正な.*リンク/.test(m))return 'invalid_url';
  if(/以前の注文|未完了|進行中|pending|409/.test(m))return 'pending_order';
  if(/google|login|認証|連携|アカウント/.test(m))return 'auth_required';
  if(/準備中|販売開始|503|unavailable/.test(m))return 'service_unavailable';
  return 'request_failed';
 }
 function attempt(kind,meta={}){
  const owner=ownerNow();let id=null;
  try{if(owner&&giftaleBetaTrackingAllowed()&&!giftaleReading&&!giftaleResetting&&!giftaleCloudConflict&&!giftalePlayPaused&&!giftaleRestorePending())id=uuid(crypto.randomUUID())}catch{}
  let errorLogged=false;
  const send=(event,reason=null,stage=null,order=null)=>{
   try{
    if(!id||!events.has(event))return;
    const row={attempt_id:id,event,kind,product:safe(meta.product),quantity:Number.isSafeInteger(meta.quantity)&&meta.quantity>=1&&meta.quantity<=2000?meta.quantity:null,mode:safe(meta.mode),reason:reasons.has(reason)?reason:null,stage:safe(stage),order_id:uuid(order),client_at:new Date().toISOString()};
    const rows=load(owner);
    if(rows.some(x=>x.attempt_id===id&&x.event===event))return;
    persist(owner,[...rows,row].slice(-LIMIT));
    flush(owner);
   }catch{}
  };
  const failure=(reason,stage)=>{if(errorLogged)return;errorLogged=true;send('prepare_error',reason,stage)};
  return {
   async confirm(options){
    try{return await giftaleDialog.checkout({...options,telemetryOutcome:outcome=>{
     if(outcome==='confirm_shown'||outcome==='confirm_click')send(outcome,null,'dialog');
     else if(['cancel_button','dismiss','external_close'].includes(outcome))send('confirm_cancel',outcome,'dialog');
     else if(['dialog_busy','dialog_open_error'].includes(outcome))failure(outcome,'dialog');
    }})}catch(e){failure(errorReason(e),'dialog');throw e}
   },
   blocked(reason){failure(reason,'guard');return false},
   failed(e){failure(errorReason(e),'unexpected')},
   async prepare(op,arg){
    send('prepare_start',null,'api');
    try{
     const q=await storeStripeCall(op,arg);
     if(q?.url)send('session_ready',null,'api',q.order?.id);
     else if(q?.order?.status==='paid')send('no_redirect','already_paid','api',q.order?.id);
     else failure('no_url','api');
     return q;
    }catch(e){failure(errorReason(e),'api');throw e}
   },
   redirect(url,order){
    try{
     const result=storeStripeRedirect(url,order);
     send('redirect_requested',null,'redirect',order?.id);
     if(result&&typeof result.then==='function')return result.catch(e=>{failure(errorReason(e),'redirect');throw e});
     return result;
    }catch(e){failure(errorReason(e),'redirect');throw e}
   }
  };
 }
 root.giftaleCheckoutTelemetry={attempt,flush};
 root.addEventListener('pageshow',()=>flush());
 root.addEventListener('online',()=>flush());
 // Retry unsent diagnostics on a later page/session without touching saves.
 root.setInterval(()=>flush(),30000);
})(globalThis);
