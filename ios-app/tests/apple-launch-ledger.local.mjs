import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {PGlite}=await import(process.env.GIFTALE_PGLITE_PATH?pathToFileURL(process.env.GIFTALE_PGLITE_PATH).href:'@electric-sql/pglite');
const sql=readFileSync(new URL('../billing/apple-launch-ledger.rehearsal.sql',import.meta.url),'utf8');
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',alias='10000000-0000-4000-8000-000000000003',guest='10000000-0000-4000-8000-000000000004';
test('synthetic PostgreSQL: isolated Apple one-time ledger; existing save and Stripe records unchanged',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create schema giftale_v2;
   create table auth.users(id uuid primary key,is_anonymous boolean not null);
   create table auth.identities(user_id uuid,provider text);
   create table public.giftale_v2_saves(user_id uuid primary key,revision bigint,payload jsonb);
   create table giftale_v2.login_binding(login_id uuid primary key,owner_id uuid unique);
   create function giftale_v2.resolve_login(login uuid) returns uuid language sql stable as $$select coalesce((select owner_id from giftale_v2.login_binding where login_id=login),login)$$;
   create table giftale_v2.checkout_products(id text primary key,kind text,amount int,enabled boolean,wardrobe_parts jsonb);
   create table giftale_v2.checkout_orders(owner uuid,product_id text,status text,wardrobe_grants jsonb);
   create table giftale_v2.membership_period(owner uuid,active_until text,tickets int);
   insert into auth.users values('${a}',false),('${b}',false),('${alias}',false),('${guest}',true);
   insert into auth.identities values('${a}','apple'),('${b}','google'),('${alias}','google');
   insert into public.giftale_v2_saves values('${a}',8,'{"level":17}'),('${b}',25,'{"level":35}'),('${guest}',1,'{"level":1}');
   insert into giftale_v2.login_binding values('${alias}','${b}');
   insert into giftale_v2.checkout_products values
    ('star-held','part',100,true,'{"star-held":100}'),
    ('set-star','bundle',500,true,'{"star-hat":100,"star-held":100,"outfit-star":200,"star-shoeColor":200}'),
    ('theme-abyss','theme',500,true,'{}'),('theme-stars','theme',500,true,'{}');
   insert into giftale_v2.checkout_orders values('${b}','star-held','paid','{"star-held":3}'),('${b}','theme-stars','paid','{}');
   insert into giftale_v2.membership_period values('${b}','2027-02-01',2);
  `);
  const snapshot=async()=>JSON.stringify((await db.query(`select jsonb_build_object('saves',(select jsonb_agg(to_jsonb(s) order by user_id) from public.giftale_v2_saves s),'stripe',(select jsonb_agg(to_jsonb(o) order by owner,product_id) from giftale_v2.checkout_orders o),'pass',(select jsonb_agg(to_jsonb(p) order by owner) from giftale_v2.membership_period p)) s`)).rows[0].s);
  const before=await snapshot();
  await db.exec(sql);
  const account=async login=>(await db.query('select giftale_ios_launch_rehearsal.account($1) x',[login])).rows[0].x;
  const delta=async login=>(await db.query('select giftale_ios_launch_rehearsal.delta_for($1) x',[login])).rows[0].x;
  const confirm=async(login,tx)=>(await db.query('select giftale_ios_launch_rehearsal.confirm_fixture($1,$2::jsonb) x',[login,JSON.stringify(tx)])).rows[0].x;
  await assert.rejects(account(guest),/protected_identity_required/);
  await assert.rejects(account(b),/canonical_owner_unavailable/);
  const aa=await account(a),ba=await account(alias);
  assert.equal(ba.id,b);assert.deepEqual(await account(alias),ba);
  assert.deepEqual(await delta(alias),{counts:{},themes:[]});
  const tx={environment:'Production',bundleId:'games.giftale.app',inAppOwnershipType:'PURCHASED',quantity:1,originalTransactionId:'100',transactionId:'100',appAccountToken:ba.appAccountToken,productId:'games.giftale.app.item.star_held',kind:'consumable',revoked:false,parts:{'forged':999}};
  await assert.rejects(confirm(alias,tx),/product_disabled/);
  await db.exec('update giftale_ios_launch_rehearsal.products set enabled=true');
  for(const bad of [{environment:'Sandbox'},{bundleId:'games.other.app'},{productId:'games.giftale.app.pass.monthly'},{quantity:2},{appAccountToken:aa.appAccountToken}])await assert.rejects(confirm(alias,{...tx,...bad}));
  assert.deepEqual(await delta(alias),{counts:{},themes:[]});
  assert.equal((await confirm(alias,tx)).status,'committed');
  assert.equal((await confirm(alias,tx)).status,'already_committed');
  assert.deepEqual(await delta(alias),{counts:{'star-held':1},themes:[]});
  await assert.rejects(confirm(a,{...tx,appAccountToken:aa.appAccountToken,transactionId:'200'}),/original_owner_mismatch/);
  await confirm(alias,{...tx,originalTransactionId:'101',transactionId:'101',productId:'games.giftale.app.item.set_star'});
  assert.deepEqual(await delta(alias),{counts:{'star-held':2,'star-hat':1,'outfit-star':1,'star-shoeColor':1},themes:[]});
  const theme={...tx,originalTransactionId:'102',transactionId:'102',productId:'games.giftale.app.item.theme_abyss',kind:'nonConsumable'};
  await confirm(alias,theme);await confirm(alias,{...theme,transactionId:'103'});
  assert.deepEqual((await delta(alias)).themes,['theme-abyss']);
  await assert.rejects(confirm(alias,{...tx,originalTransactionId:'999',transactionId:'103'}));
  await confirm(alias,{...tx,originalTransactionId:'104',transactionId:'104',revoked:true});
  await confirm(alias,{...tx,originalTransactionId:'104',transactionId:'104',revoked:false});
  assert.equal((await delta(alias)).counts['star-held'],2);
  await confirm(alias,{...tx,revoked:true});await confirm(alias,tx);
  assert.equal((await delta(alias)).counts['star-held'],1);
  assert.deepEqual(await delta(a),{counts:{},themes:[]});
  assert.equal(await snapshot(),before);
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select giftale_ios_launch_rehearsal.delta_for($1)',[alias]),/permission denied/);
  await db.exec('reset role');

 }finally{await db.close()}
});
