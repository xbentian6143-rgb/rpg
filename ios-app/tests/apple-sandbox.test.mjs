import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSandboxHandler,normalizeVerifiedTransaction} from '../../supabase/functions/giftale-ios-apple-sandbox/handler.mjs';
import {createSandboxShop} from '../billing/apple-sandbox-shop.mjs';
const owner='a1234567-1234-1234-1234-123456789012',token='c1234567-1234-1234-1234-123456789012',tid='123',now=Date.now();
const tx={bundleId:'games.giftale.app',environment:'Sandbox',transactionId:tid,originalTransactionId:tid,appAccountToken:token,productId:'games.giftale.app.item.theme_abyss',type:'Non-Consumable',inAppOwnershipType:'PURCHASED',quantity:1,purchaseDate:now-10,signedDate:now};
test('only valid signed sandbox app, purchased ownership, matching types/quantity and account token accepted',()=>{
 const t=normalizeVerifiedTransaction(tx);assert.equal(t.kind,'nonConsumable');assert.equal(t.appAccountToken,token);
 for(const invalid of [{bundleId:'wrong'},{environment:'Production'},{environment:'Xcode'},{appAccountToken:null},{quantity:2},{transactionId:123},{type:'constructor'},{inAppOwnershipType:'FAMILY_SHARED'},{productId:'other'},{signedDate:null},{purchaseDate:0},{signedDate:now+600000},{purchaseDate:now+600000},{expiresDate:now+1}])
   assert.throws(()=>normalizeVerifiedTransaction({...tx,...invalid}));
 const reversed=normalizeVerifiedTransaction({...tx,signedDate:now-20});
 assert.equal(reversed.signedAt,new Date(now-20).toISOString());
 assert.equal(reversed.purchasedAt,new Date(tx.purchaseDate).toISOString());
 const pass={...tx,type:'Auto-Renewable Subscription',productId:'games.giftale.app.pass.monthly'};
 assert.throws(()=>normalizeVerifiedTransaction(pass));assert.equal(normalizeVerifiedTransaction({...pass,expiresDate:now+1000}).kind,'subscription');
});
function server(){
 const log=[];let verified={...tx};
 const run=createSandboxHandler({authenticate:async a=>{if(a!=='valid')throw Error('bad auth');return {id:owner}},verifyTransaction:async j=>{if(j!=='a.b.c')throw Error('bad signature');return verified},verifyNotification:async j=>{if(j!=='n.o.p')throw Error('bad notification');return {data:{environment:'Sandbox',bundleId:'games.giftale.app',appAppleId:6852923416,signedTransactionInfo:'a.b.c'}}},db:async(...args)=>{log.push(args);return {status:'committed'}}});
 return {run,log,setTx:t=>verified=t};
}
test('forged JWS, wrong transaction ID, invalid auth or production cannot reach DB',async()=>{
 const f=server(),b={op:'confirm',transactionId:tid,signedTransaction:'a.b.c'};
 await assert.rejects(f.run({...b,signedTransaction:'x.y.z'},'valid'));await assert.rejects(f.run({...b,transactionId:'456'},'valid'));await assert.rejects(f.run(b,'bad'));f.setTx({...tx,environment:'Production'});await assert.rejects(f.run(b,'valid'));assert.deepEqual(f.log,[]);
});
test('confirmation ignores client entitlement/account fields; refund envelope and nested signature verified',async()=>{
 const f=server();
 await f.run({op:'confirm',signedTransaction:'a.b.c',transactionId:tid,who:'attacker',quantity:10,productId:'fake',appAccountToken:'fake'},'valid');
 assert.equal(f.log[0][1],owner);assert.equal(f.log[0][2].quantity,1);assert.equal(f.log[0][2].productId,tx.productId);
 f.setTx({...tx,revocationDate:now});
 await f.run({op:'notification',signedPayload:'n.o.p'},null);
 assert.equal(f.log[1][0],'notify');assert.equal(f.log[1][2].revokedAt,new Date(now).toISOString());
 await assert.rejects(f.run({op:'notification',signedPayload:'x.y.z'},null));assert.equal(f.log.length,2);
});
test('prepare ignores arbitrary product, price and owner; account comes from auth',async()=>{
 const f=server();await f.run({op:'prepare',sku:'theme-abyss',quantity:1,price:0,who:'other',productId:'other'},'valid');
 assert.deepEqual(f.log,[['prepare',owner,{sku:'theme-abyss',quantity:1}]]);
 await assert.rejects(f.run({op:'prepare',sku:'theme-abyss',quantity:0},'valid'));assert.equal(f.log.length,1);
});
function client(){
 let user=owner;const log=[],productId=tx.productId;
 const intent={id:'intent',accountId:owner,appAccountToken:token,productId,kind:'nonConsumable',quantity:1};
 const ack={status:'committed',accountId:owner,transactionId:tid,productId,quantity:1};
 let listed=[{productId,displayPrice:'¥500',displayName:'深淵'}];
 const native={products:async()=>({products:listed}),purchase:async()=>{log.push('purchase');return {status:'verified',transaction:{transactionId:tid,productId,appAccountToken:token,quantity:1,signedTransaction:'a.b.c'}}},finish:async()=>{log.push('finish');return {finished:true}}};
 const shop=createSandboxShop({native,session:async()=>({userId:user,accessToken:'access'}),invoke:async(b,t)=>{assert.equal(t,'access');if(b.op==='account')return {id:user,appAccountToken:token};if(b.op==='catalog')return {ready:true,products:[{sku:'theme-abyss',productId,kind:'nonConsumable'},{sku:'fake',productId,kind:'nonConsumable'}]};if(b.op==='prepare')return intent;if(b.op==='confirm'){log.push('confirm');return ack}throw Error('unsupported')}});
 return {shop,log,intent,native,setUser:u=>user=u,hide:()=>listed=[]};
}
test('only Apple localized price and exact mapped enabled product shown; purchase durably committed before finish',async()=>{
 const f=client();assert.deepEqual(await f.shop.offers(),[{sku:'theme-abyss',productId:tx.productId,kind:'nonConsumable',displayPrice:'¥500',displayName:'深淵'}]);
 await f.shop.purchase('theme-abyss');assert.deepEqual(f.log,['purchase','confirm','finish']);
});
test('unavailable Apple product or mismatched server SKU cannot launch payment',async()=>{
 const f=client();f.hide();await assert.rejects(f.shop.purchase('theme-abyss'));assert.deepEqual(f.log,[]);
 const g=client();g.intent.productId='wrong';await assert.rejects(g.shop.purchase('theme-abyss'));assert.deepEqual(g.log,[]);
});
test('account switch after purchase leaves transaction unfinished rather than assigning it to another account',async()=>{
 const f=client(),original=f.native.purchase;
 f.native.purchase=async()=>{const r=await original();f.setUser('b1234567-1234-1234-1234-123456789012');return r};
 await assert.rejects(f.shop.purchase('theme-abyss'));assert.deepEqual(f.log,['purchase']);
});
test('deployment guards and SQL draft are isolated, unexposed ledger; no write to Web saves',()=>{
 const source=readFileSync(new URL('../../supabase/functions/giftale-ios-apple-sandbox/index.ts',import.meta.url),'utf8');
 const sql=readFileSync(new URL('../billing/apple-sandbox-schema.draft.sql',import.meta.url),'utf8');
 assert.match(source,/url === DEV_URL && Deno\.env\.get\("GIFTALE_APPLE_SANDBOX_ENABLED"\) === "YES"/);
 assert.match(source,/true,Environment\.SANDBOX/);assert.match(source,/auth\.getUser/);
 assert.match(sql,/security invoker set search_path=''/);assert.match(sql,/revoke all on function public\.giftale_ios_apple_sandbox\(text,uuid,jsonb\) from public,anon,authenticated/);
 assert.match(sql,/enabled boolean not null default false/);assert.match(sql,/transaction_id text primary key/);assert.match(sql,/revoked_at=coalesce\(x.revoked_at,revoked\)/);
 assert.doesNotMatch(sql,/\b(?:update|insert into|delete from|alter table)\s+(?:public\.giftale_v2_saves|giftale_v2\.|giftale_store\.)/i);
});
