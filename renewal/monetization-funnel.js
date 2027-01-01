// Best-effort first-party telemetry. No calls to save(), auth, network or checkout.
window.giftaleMonetization=(()=>{
 'use strict';
 const allowed=new Set(['newyear_action_blocked',"newyear_banner_view","newyear_popup_view","newyear_popup_dismiss","newyear_notice_view","newyear_sale_click","newyear_sale_view","newyear_offer_view","newyear_buy_click","newyear_checkout_confirm","newyear_checkout_cancel","newyear_checkout_redirect","newyear_checkout_error","newyear_purchase_complete","newyear_trial_click","newyear_trial_confirm","newyear_trial_cancel","newyear_trial_start","newyear_trial_error","newyear_redeem_click","newyear_redeem_complete",'shop_view','shop_detail','shop_try_view','shop_try_action','shop_buy_click','shop_checkout_redirect','record_view','record_locked_tap','pass_view','pass_join_click','pass_checkout_redirect','ranking_view','ranking_other_party','ranking_to_wardrobe','ranking_to_shop']);
 const topics=new Set(['all','style','attribute','form','damage','status','indirect']);
 const max=256,ttl=30*86400000;
 let owner=null,uid=null,lastScreen='',rankAt=0,rankTargets=new Set(),detailAt=0,detailTopic='',passOrigin='';
 function context(){
  if(!giftaleBetaTrackingAllowed()||giftaleReading||giftaleResetting||giftaleCloudConflict||giftalePlayPaused||giftaleRestorePending()||!accountSave||!p||p.giftaleIntro!=='done')return false;
  const id=typeof giftaleCloudUser==='string'?giftaleCloudUser:null;
  if(owner!==accountSave||uid!==id){owner=accountSave;uid=id;lastScreen='';rankAt=0;rankTargets=new Set();detailAt=0;detailTopic='';passOrigin=''}
  return true;
 }
 const safeId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(v)?v:undefined;
 function emit(event,meta={}){
  try{
   if(!allowed.has(event)||!context())return false;
   const now=Date.now(),a=accountSave.analyticsV1??={milestones:{},runs:{},tutorial:{},screens:{}};
   let log=a.monetizationV1;
   if(!log||!Array.isArray(log.events))log=a.monetizationV1={events:[],dropped:0};
   const e={event,at:new Date(now).toISOString(),level:Math.max(1,Math.min(100000,Math.trunc(Number(p.level)||1)))};
   for(const k of ['product','series','kind','order','source','topic','scope','mode']){const v=safeId(meta[k]);if(v)e[k]=v}
   if(typeof meta.member==='boolean')e.member=meta.member;
   if(Number.isSafeInteger(meta.quantity)&&meta.quantity>0&&meta.quantity<=2000)e.quantity=meta.quantity;
   const valid=log.events.filter(x=>x&&typeof x.at==='string'&&Date.parse(x.at)>=now-ttl);
   log.dropped=(Math.max(0,Number(log.dropped)||0))+Math.max(0,valid.length-max+1);
   log.events=valid.slice(-(max-1));log.events.push(e);
   return true;
  }catch{return false}
 }
 function productMeta(x,extras={}){
  let series;try{series=x.kind==='bundle'?x.asset:cosmeticSets.find(t=>t.parts.some(([k])=>k===x.kind&&cosmeticPartProductId(t,k)===x.id))?.id}catch{}
  return {product:x?.id,kind:x?.kind,series,...extras};
 }
 function product(event,x,extras={}){try{if(x)emit(event,productMeta(x,extras))}catch{}}
 function detail(x,action=false){try{product('shop_detail',x);if(x?.kind!=='theme'){product('shop_try_view',x);if(action)product('shop_try_action',x,{mode:'variant'})}}catch{}}
 function trial(x,mode){try{if(x?.kind!=='theme')product('shop_try_action',x,{mode})}catch{}}
 function recordView(active){emit('record_view',{member:!!active})}
 function locked(topic,scope){try{if(!context())return;detailAt=Date.now();detailTopic=topics.has(topic)?topic:'all';emit('record_locked_tap',{topic:detailTopic,scope})}catch{}}
 function rankView(){try{if(!context())return;rankAt=0;rankTargets.clear();emit('ranking_view')}catch{}}
 function otherParty(){try{if(!context())return;rankAt=Date.now();rankTargets.clear();emit('ranking_other_party')}catch{}}
 function passMeta(){return {source:passOrigin||'other',topic:passOrigin==='record'?detailTopic:undefined}}
 function passView(source){try{if(!context())return;passOrigin=source==='navigation'&&detailAt&&Date.now()-detailAt<=60*1000?'record':source==='leader'?'leader':'other';if(passOrigin==='record')detailAt=0;emit('pass_view',passMeta())}catch{}}
 function passClick(){try{if(context())emit('pass_join_click',passMeta())}catch{}}
 function passCheckout(){try{if(context())emit('pass_checkout_redirect',passMeta())}catch{}}
 function screenView(current,filter){try{
  if(!context())return;const key=current+(current==='shop'?':'+filter:'');if(key===lastScreen)return;
  const previous=lastScreen;lastScreen=key;
  if(current==='shop'&&!previous.startsWith('shop:'))emit('shop_view');
  if(current==='shop'&&filter==='membership')passView('navigation');
  else if(current!=='shop'||filter!=='membership')passOrigin='';
  if(rankAt&&Date.now()-rankAt<=10*60000){const target=current==='shop'?'shop':['appearance','companionAppearance'].includes(current)?'wardrobe':null;
   if(target&&!rankTargets.has(target)){rankTargets.add(target);emit('ranking_to_'+target,{source:'other_party_within_10m'})}
  }else rankAt=0;
 }catch{}}
 return {emit,product,detail,trial,recordView,locked,rankView,otherParty,passView,passClick,passCheckout,screenView};
})();
