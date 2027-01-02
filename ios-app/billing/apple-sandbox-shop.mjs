import {createApplePurchases} from './apple-purchases.mjs';

// Adapter for a separately opted-in development build. Never fall back to
// Stripe, trust the local save, or display a price guessed from the Web shop.
export function createSandboxShop({native,session,invoke,oneTimeOnly=false}){
  const current=async()=>{
    const s=await session();
    if(!s?.userId||!s?.accessToken)throw Error('開発セーブの同期が必要です');
    return s;
  };
  const call=async(op,arg={},expected=null)=>{
    const before=await current();
    if(expected&&before.userId!==expected)throw Error('アカウントが切り替わりました');
    const result=await invoke({op,...arg},before.accessToken);
    const after=await current();
    if(before.userId!==after.userId)throw Error('アカウントが切り替わりました');
    return result;
  };
  const identity=async()=>{
    const u=await current(),a=await call('account',{},u.userId);
    if(a?.id!==u.userId)throw Error('開発検証アカウントが必要です');
    return a;
  };
  const offers=async()=>{
    const a=await identity(),c=await call('catalog',{},a.id);
    if(!c?.ready||!Array.isArray(c.products))throw Error('Apple決済準備中');
    const items=c.products.filter(x=>(!oneTimeOnly||x.kind!=='subscription')&&typeof x.sku==='string'&&typeof x.productId==='string'&&
      (x.kind==='subscription'?x.sku==='pass-monthly'&&x.productId==='games.giftale.app.pass.monthly':x.productId==='games.giftale.app.item.'+x.sku.replaceAll('-','_'))&&
      ['consumable','nonConsumable','subscription'].includes(x.kind));
    if(!items.length)return [];
    const ids=[...new Set(items.map(x=>x.productId))];
    const result=await native.products({productIds:ids});
    const updated=await identity();
    if(updated.id!==a.id||updated.appAccountToken!==a.appAccountToken)throw Error('アカウントが切り替わりました');
    const products=new Map((result.products||[]).filter(p=>typeof p.displayPrice==='string'&&p.displayPrice.length>0).map(p=>[p.productId,p]));
    return items.filter(x=>products.has(x.productId)).map(x=>({...x,displayPrice:products.get(x.productId).displayPrice,displayName:products.get(x.productId).displayName}));
  };
  // The coordinator rechecks account ownership before and after the Apple sheet.
  const coordinator=createApplePurchases({native,account:identity,acceptTransaction:t=>!oneTimeOnly||/^games\.giftale\.app\.item\.[A-Za-z0-9_]+$/.test(t?.productId),backend:{
    prepare:async({sku,quantity})=>{
      const a=await identity(),visible=await offers();
      const product=visible.find(x=>x.sku===sku);
      if(!product)throw Error('商品を取得できません');
      const intent=await call('prepare',{sku,quantity},a.id);
      if(intent?.productId!==product.productId||intent?.kind!==product.kind)throw Error('商品が一致しません');
      return intent;
    },
    confirm:arg=>call('confirm',arg)
  }});
  return {offers,summary:()=>call('summary'),purchase:coordinator.purchase,reconcile:coordinator.reconcile,
    redeem:(sku,requestId,owner=null)=>call('redeem',{sku,requestId},owner)};
}
