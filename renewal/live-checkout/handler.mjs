// Dependency-injected handler: the Node tests use only fake Stripe and DB clients.
// Production only. New Checkout sessions require a separate explicit sales gate.
const allowed=new Set(['https://giftale.games']);
const project='https://hyofjttopgcaroabclpt.supabase.co';
const validId=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const eventType=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired']);
const reviewType=new Set(['charge.refunded','charge.dispute.created','charge.dispute.closed','radar.early_fraud_warning.created']);
const intent=s=>typeof s?.payment_intent==='string'?s.payment_intent:s?.payment_intent?.id??null;
const publicOrder=o=>o?Object.fromEntries(['id','product_id','product_name','amount','status','created_at','quantity','purchase_mode'].map(k=>[k,o[k]])):null;
export function createCheckoutHandler({url,key,signing,rpc,getUser,stripe,verifyEvent,membership,salesEnabled=false,now=()=>Date.now()}) {
 const ready=url===project&&/^rk_live_/.test(key)&&/^whsec_/.test(signing)&&!!stripe;
 const saleReady=ready&&salesEnabled===true;
 const cors=origin=>allowed.has(origin)?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'}:{};
 const respond=(origin,value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors(origin),'Content-Type':'application/json','Cache-Control':'no-store'}});
 function sessionData(session){
   const order=session.metadata?.giftale_v2_order;
   if(session.livemode!==true||session.mode!=='payment'||!validId(order)||session.client_reference_id!==order||
     typeof session.id!=='string'||!session.id.startsWith('cs_live_')||
     !Number.isInteger(session.amount_total)||session.currency!=='jpy')throw Error('foreign_session');
   return {order,session:session.id,amount:session.amount_total,currency:session.currency,intent:intent(session)};
 }
 async function ensureSession(o,origin){
   if(o.session_id){if(!o.session_id.startsWith('cs_live_'))throw Error('foreign_session');return stripe.checkout.sessions.retrieve(o.session_id)}
   if(!saleReady)throw Error('sales_paused');
   if(!Number.isSafeInteger(o.quantity||1)||!Number.isSafeInteger(o.amount/(o.quantity||1)))throw Error('invalid_unit_amount');
   if(!Number.isFinite(Date.parse(o.created_at))||now()-Date.parse(o.created_at)>23*3600_000)throw Error('order_review');
   const s=await stripe.checkout.sessions.create({
     mode:'payment',ui_mode:'hosted_page',integration_identifier:'giftale_v2_live_fqmdkrpw',
     line_items:[{price_data:{currency:'jpy',unit_amount:o.amount/(o.quantity||1),product_data:{name:o.product_name}},quantity:o.quantity||1}],
     custom_text:{submit:{message:'ご注文時に決済し、決済確認後にゲーム内でご利用いただけます。正常に付与された商品のお客様都合の返品・返金は原則不可です（法令上の権利を除く）。未付与・二重決済はお問い合わせください。特定商取引法に基づく表記：https://giftale.games/tokushoho.html'}},
     managed_payments:{enabled:false},adaptive_pricing:{enabled:false},client_reference_id:o.id,
     metadata:{giftale_v2_order:o.id},payment_intent_data:{metadata:{giftale_v2_order:o.id}},
     // A stable canonical production return URL keeps retries idempotent.
     success_url:'https://giftale.games/?giftale_v2_checkout=return',
     cancel_url:'https://giftale.games/?giftale_v2_checkout=cancel'
   },{idempotencyKey:'giftale-v2-live-'+o.id});
   const data=sessionData(s);
   if(data.order!==o.id||data.amount!==o.amount)throw Error('order_mismatch');
   await rpc('bind',null,data);
   return s;
 }
 // Only Stripe-confirmed expired and unpaid sessions may release the pending slot.
 async function expireUnpaid(o,origin,uid){
   let s=await ensureSession(o,origin);
   const check=x=>{const d=sessionData(x);if(d.order!==o.id||d.amount!==o.amount||(o.session_id&&d.session!==o.session_id))throw Error('order mismatch');return d};
   check(s);
   if(s.status==='open'&&s.payment_status==='unpaid'){
     try{s=await stripe.checkout.sessions.expire(s.id)}catch{s=await stripe.checkout.sessions.retrieve(s.id)}
   }
   const d=check(s);
   if(s.status!=='expired'||s.payment_status!=='unpaid')return false;
   const closed=await rpc('confirm_expired',uid,d);
   return closed?.status==='expired';
 }
 async function webhook(req,origin,sig){
   if(!ready)return respond(origin,{error:'not configured'},503);
   let ev;try{ev=await verifyEvent(await req.text(),sig,signing)}catch{return respond(origin,{error:'signature'},400)}
   if(ev.livemode!==true)return respond(origin,{error:'test forbidden'},400);
   try{
     if(membership&&await membership.event(ev))return respond(origin,{received:true});
     if(eventType.has(ev.type)){
       const obj=ev.data?.object;
       // The live account may emit unrelated checkout events. Never process legacy orders.
       if(!obj?.metadata?.giftale_v2_order)return respond(origin,{received:true});
       const session=await stripe.checkout.sessions.retrieve(obj.id);
       const data=sessionData(session);
       const status=session.payment_status==='paid'?'paid':session.status==='expired'?'expired':
         ev.type==='checkout.session.async_payment_failed'?'failed':'pending';
       await rpc('event',null,{...data,status,event:ev.id});
     }else if(reviewType.has(ev.type)){
       const obj=ev.data?.object;
       const charge=typeof obj?.charge==='string'?obj.charge:obj?.charge?.id;
       const pi=intent(obj)||(charge?intent(await stripe.charges.retrieve(charge)):null);
       if(pi){
         const payment=await stripe.paymentIntents.retrieve(pi);
         const order=payment.metadata?.giftale_v2_order;
         if(order){
           if(payment.livemode!==true||!validId(order))throw Error('foreign_intent');
           await rpc('review',null,{order,intent:pi,event:ev.id});
         }
       }
     }
     return respond(origin,{received:true});
   }catch{return respond(origin,{error:'retry'},500)}
 }
 return async function handle(req){
   const origin=req.headers.get('origin')||'';
   if(req.method==='OPTIONS')return allowed.has(origin)?new Response(null,{headers:cors(origin)}):respond(origin,{error:'origin'},403);
   if(req.method!=='POST')return respond(origin,{error:'method'},405);
   const sig=req.headers.get('stripe-signature');
   if(sig)return webhook(req,origin,sig);
   if(url!==project||!allowed.has(origin))return respond(origin,{error:'origin'},403);
   const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
   if(!token)return respond(origin,{error:'login required'},401);
   let user;try{user=await getUser(token)}catch{return respond(origin,{error:'login required'},401)}
   if(!user||user.is_anonymous||!user.identities?.some(i=>i.provider==='google'))return respond(origin,{error:'Google連携が必要です'},403);
   let body;try{body=await req.json()}catch{return respond(origin,{error:'body'},400)}
   if(!body||typeof body!=='object'||Array.isArray(body))return respond(origin,{error:'body'},400);
   const uid=user.id;
   try{
     if(typeof body.op==='string'&&body.op.startsWith('membership_')&&membership)return respond(origin,await membership.request(body,uid));
     if(body.op==='ready')return respond(origin,{ready:saleReady});
     if(body.op==='summary'){
       const q=await rpc('summary',uid);
       if(q?.initializing)return respond(origin,{owned:[],counts:{},linked:true,ready:false,initializing:true});
       return respond(origin,{...q,linked:true,ready:saleReady});
     }
     if(body.op==='catalog'){
       const q=saleReady?await rpc('catalog',uid):[];
       return respond(origin,{products:Array.isArray(q)?q:[],ready:saleReady&&!q?.initializing});
     }
     if(body.op==='history'){
       const q=await rpc('history',uid);
       return respond(origin,{orders:Array.isArray(q)?q:[],initializing:!!q?.initializing});
     }
     if(!ready)return respond(origin,{error:'決済の準備中です'},503);
     if(body.op==='start'){
       if(!saleReady)return respond(origin,{error:'販売開始までお待ちください'},503);
       if(typeof body.product!=='string'||!Number.isInteger(body.expected_amount)||body.expected_amount<50||body.expected_amount>100000||!Number.isSafeInteger(body.quantity??1)||(body.quantity??1)<1||!['full','complete'].includes(body.purchase_mode??'full'))
         return respond(origin,{error:'invalid product'},400);
       const args={product:body.product,expected_amount:body.expected_amount,quantity:body.quantity??1,purchase_mode:body.purchase_mode??'full'};
       const matches=o=>o.product_id===args.product&&o.amount===args.expected_amount&&(o.quantity??1)===args.quantity&&(o.purchase_mode??'full')===args.purchase_mode;
       let o=await rpc('start',uid,args);
       if(!matches(o)){
         if(!await expireUnpaid(o,origin,uid))return respond(origin,{order:publicOrder(o),error:'以前の注文の決済結果を確認中です。少し待ってから再度お試しください。'},409);
         o=await rpc('start',uid,args);
         if(!matches(o))return respond(origin,{order:publicOrder(o),error:'別の購入手続きが進行中です。もう一度お試しください。'},409);
       }
       let session=await ensureSession(o,origin);
       if(sessionData(session).order!==o.id||session.amount_total!==o.amount)throw Error('order mismatch');
       if(session.status==='expired'&&session.payment_status==='unpaid'){
         if(!await expireUnpaid(o,origin,uid))return respond(origin,{order:publicOrder(o),error:'以前の注文の決済結果を確認中です。'},409);
         o=await rpc('start',uid,args);
         if(!matches(o))return respond(origin,{order:publicOrder(o),error:'別の購入手続きが進行中です。もう一度お試しください。'},409);
         session=await ensureSession(o,origin);
         if(sessionData(session).order!==o.id||session.amount_total!==o.amount)throw Error('order mismatch');
       }
       return respond(origin,{order:publicOrder(o),url:session.status==='open'&&session.payment_status==='unpaid'?session.url:null});
     }
     if(body.op==='status'||body.op==='cancel'){
       if(body.order!=null&&!validId(body.order))return respond(origin,{error:'invalid order'},400);
       let o=body.order?await rpc('get',uid,{order:body.order}):await rpc('latest',uid);
       if(!o)return respond(origin,{order:null});
       if(o.status!=='pending')return respond(origin,{order:publicOrder(o)});
       let s=await ensureSession(o,origin);
       if(sessionData(s).order!==o.id||s.amount_total!==o.amount)throw Error('order mismatch');
       if(body.op==='cancel'&&s.status==='open')try{s=await stripe.checkout.sessions.expire(s.id)}catch{s=await stripe.checkout.sessions.retrieve(s.id)}
       // A return page never grants ownership. Only a verified webhook changes status.
       o=await rpc('get',uid,{order:o.id});
       return respond(origin,{order:publicOrder(o),url:o.status==='pending'&&s.status==='open'&&s.payment_status==='unpaid'?s.url:null});
     }
     return respond(origin,{error:'invalid operation'},400);
   }catch{return respond(origin,{error:'注文を処理できませんでした。購入履歴をご確認ください。'},409)}
 };
}

