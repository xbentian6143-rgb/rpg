// Membership is live-mode only. Entitlements are written only from verified webhooks.
const ref=x=>typeof x==='string'?x:x?.id;
const validUuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const canonical='https://giftale.games/';
const invoiceSub=x=>ref(x?.parent?.subscription_details?.subscription)||ref(x?.subscription);
const risk=new Set(['charge.refunded','charge.dispute.created','radar.early_fraud_warning.created']);
export function createMembership({rpc,stripe,ready,salesEnabled=false,priceId,portalConfiguration}){
 const saleReady=ready&&salesEnabled===true&&/^price_[A-Za-z0-9]+$/.test(priceId||'')&&/^bpc_[A-Za-z0-9]+$/.test(portalConfiguration||'');
 async function subData(id){
  if(!id||!id.startsWith('sub_'))return null;
  const s=await stripe.subscriptions.retrieve(id);
  if(s.livemode!==true)return null;
  const existing=await rpc('find',null,{subscription:s.id});
  const checkout=existing?.id||s.metadata?.giftale_membership_checkout;
  if(!validUuid(checkout))return null;
  const items=s.items?.data;
  if(items?.length!==1||items[0].quantity!==1||items[0].price?.id!==priceId||items[0].price?.currency!=='jpy'||items[0].price?.unit_amount!==500||items[0].price?.recurring?.interval!=='month'||items[0].price?.recurring?.interval_count!==1)throw Error('invalid_subscription');
  return {s,checkout,subscription:s.id,customer:ref(s.customer)};
 }
 async function paid(invoice){
  if(invoice.livemode!==true||invoice.status!=='paid'||invoice.currency!=='jpy'||invoice.amount_paid!==500)return false;
  if(typeof invoice.id!=='string'||!invoice.id.startsWith('in_')||!['subscription_create','subscription_cycle'].includes(invoice.billing_reason))return false;
  let data=await subData(invoiceSub(invoice));if(!data)return false;
  if(ref(invoice.customer)!==data.customer)throw Error('customer mismatch');
  if(invoice.lines?.has_more!==false)throw Error('incomplete_invoice_lines');
  const lines=invoice.lines?.data||[];
  const item=data.s.items.data[0];
  // Accept only a full-priced, non-prorated monthly subscription line.
  const rows=lines.filter(x=>x.amount===500&&x.currency==='jpy'&&x.quantity===1&&x.period?.start&&x.period?.end&&x.parent?.type==='subscription_item_details'&&x.parent.subscription_item_details.proration===false&&ref(x.parent.subscription_item_details.subscription_item)===item.id&&ref(x.pricing?.price_details?.price)===item.price.id);
  if(rows.length!==1)throw Error('invalid_invoice_period');
  const {start,end}=rows[0].period;
  if(!Number.isInteger(start)||!Number.isInteger(end)||end-start<26*86400||end-start>32*86400)throw Error('invalid_period');
  await rpc('paid',null,{checkout:data.checkout,subscription:data.subscription,customer:data.customer,invoice:invoice.id,start,end});
  return true;
 }
 async function event(ev){
  const o=ev.data?.object;
  if(!o)return false;
  if(ev.type.startsWith('checkout.session.')&&o.metadata?.giftale_membership_checkout){
   const checkout=o.metadata.giftale_membership_checkout;
   if(!validUuid(checkout)||o.mode!=='subscription'||o.client_reference_id!==checkout||o.livemode!==true||!o.id?.startsWith('cs_live_'))throw Error('invalid_membership_session');
   let data=o.subscription?await subData(ref(o.subscription)):null;
   if(data&&data.checkout!==checkout)throw Error('subscription_mismatch');
   await rpc('bind',null,{checkout,session:o.id,subscription:data?.subscription,customer:ref(o.customer)});
   if(ev.type==='checkout.session.expired')await rpc('close',null,{checkout});
   return true;
  }
  if(ev.type==='invoice.paid'){
   await paid(await stripe.invoices.retrieve(o.id));return true;
  }
  if(ev.type==='invoice.payment_failed'){
   // No new paid period means access expires automatically at the prior paid end.
   return true;
  }
  if(ev.type.startsWith('customer.subscription.')){
   const data=await subData(o.id);if(!data)return true;
   await rpc('bind',null,{checkout:data.checkout,subscription:data.subscription,customer:data.customer});
   if(ev.type==='customer.subscription.deleted'||data.s.status==='canceled'||data.s.status==='incomplete_expired')await rpc('close',null,{checkout:data.checkout});
   return true;
  }
  if(risk.has(ev.type)){
   // Resolve a payment's actual invoices instead of trusting metadata.
   const pi=ref(o.payment_intent)||ref((o.charge&&await stripe.charges.retrieve(ref(o.charge)))?.payment_intent);
   if(pi){
    const intent=await stripe.paymentIntents.retrieve(pi);if(intent.metadata?.giftale_v2_order)return false;
    const payments=await stripe.invoicePayments.list({payment:{type:'payment_intent',payment_intent:pi},limit:100});
    for(const item of payments.data||[]){const inv=await stripe.invoices.retrieve(ref(item.invoice));const data=await subData(invoiceSub(inv));if(data)await rpc('review',null,{checkout:data.checkout,invoice:inv.id})}
   }
   // Existing one-time checkout must still handle its own refund and disputes.
   return false;
  }
  return false;
 }
 async function request(body,uid){
  if(body.op==='membership_trial_start')return rpc('trial_start',uid);
  if(body.op==='membership_trial_ack')return rpc('trial_ack',uid);
  if(body.op==='membership_summary')return {...await rpc('summary',uid),ready:saleReady};
  if(body.op==='membership_redeem'){if(typeof body.series!=='string'||body.series.length>100)throw Error('invalid_series');if(body.request_id!=null&&!validUuid(body.request_id))throw Error('invalid_request');return rpc('redeem',uid,{series:body.series,request_id:body.request_id??null})}
  if(!ready)throw Error('not_configured');
  if(body.op==='membership_start'){
   if(body.trial===true)throw Error('automatic_trial_disabled');
   if(!saleReady)throw Error('sales_paused');
   const price=await stripe.prices.retrieve(priceId);
   if(price.livemode!==true||price.id!==priceId||price.active!==true||price.currency!=='jpy'||price.unit_amount!==500||price.recurring?.interval!=='month'||price.recurring?.interval_count!==1)throw Error('invalid_live_price');
   let a=await rpc('start',uid);
   if(!a.session_id&&(!Number.isFinite(Date.parse(a.created_at))||Date.now()-Date.parse(a.created_at)>23*3600_000))throw Error('checkout_review_required');
   let session=a.session_id?await stripe.checkout.sessions.retrieve(a.session_id):await stripe.checkout.sessions.create({
    mode:'subscription',ui_mode:'hosted_page',integration_identifier:'giftale_membership_live_xqkfjpts',managed_payments:{enabled:false},adaptive_pricing:{enabled:false},
    line_items:[{price:priceId,quantity:1}],
    custom_text:{submit:{message:'初回500円、以後1か月ごと500円で自動更新。最低継続期間なし。12か月継続の場合6,000円。初回・毎月の決済確認後に交換チケット1枚付与。次回更新前にゲーム内の契約管理から解約でき、支払済み期間の終了まで会員特典を利用可能。日割り返金なし（法令上の権利を除く）。未使用チケットは繰越・解約後も利用可能。詳細：https://giftale.games/tokushoho.html'}},
    client_reference_id:a.id,metadata:{giftale_membership_checkout:a.id},subscription_data:{metadata:{giftale_membership_checkout:a.id}},
    success_url:canonical+'?giftale_membership=return',cancel_url:canonical+'?giftale_membership=cancel'
   },{idempotencyKey:'giftale-member-live-v2-'+a.id});
   if(!session.id?.startsWith('cs_live_')||session.livemode!==true||session.mode!=='subscription'||session.metadata?.giftale_membership_checkout!==a.id||session.client_reference_id!==a.id)throw Error('invalid_session');
   await rpc('bind',null,{checkout:a.id,session:session.id});
   if(session.status==='expired'){await rpc('close',null,{checkout:a.id});throw Error('expired_session_retry')}
   if(session.status!=='open'||!session.url)throw Error('session_not_open');
   return {url:session.url};
  }
  if(body.op==='membership_portal'){
   const a=await rpc('portal',uid);
   if(!a.customer_id||!/^bpc_[A-Za-z0-9]+$/.test(portalConfiguration||''))throw Error('no_subscription');
   const portal=await stripe.billingPortal.sessions.create({customer:a.customer_id,configuration:portalConfiguration,return_url:canonical+'?giftale_membership=portal'});
   return {url:portal.url};
  }
  throw Error('invalid_operation');
 }
 return {request,event};
}

