import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {PGlite}=await import(process.env.GIFTALE_PGLITE_PATH?pathToFileURL(process.env.GIFTALE_PGLITE_PATH).href:'@electric-sql/pglite');
const sql=readFileSync(new URL('../billing/apple-shared-projection.rehearsal.sql',import.meta.url),'utf8');
const normal='10000000-0000-4000-8000-000000000001',dev='10000000-0000-4000-8000-000000000002',other='10000000-0000-4000-8000-000000000003';
test('actual New Year Web grant projection: Apple union before developer maximum, refunds and old history preserved',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create schema giftale_v2; create schema giftale_ios_launch_rehearsal;
   create table auth.users(id uuid primary key,raw_app_meta_data jsonb);
   create table giftale_v2.checkout_products(id text primary key,kind text,enabled bool,wardrobe_parts jsonb);
   create table giftale_v2.checkout_orders(id int primary key,owner uuid,product_id text,status text,wardrobe_grants jsonb);
   create table giftale_v2.membership_checkout(id int primary key,owner uuid);
   create table giftale_v2.membership_period(checkout_id int,revoked bool,redeemed_grants jsonb,redeemed_series text);
   create table giftale_v2.notice_ticket(owner uuid,redeemed_at timestamptz,redeemed_grants jsonb,redeemed_series text);
   create table giftale_v2.newyear_redemption(order_id int,series text,grants jsonb);
   create table giftale_ios_launch_rehearsal.products(sku text primary key,kind text);
   create table giftale_ios_launch_rehearsal.grants(environment text,owner uuid,sku text,parts jsonb,revoked bool);
   insert into auth.users values ('${normal}','{}'),('${dev}','{"giftale_developer":true}'),('${other}','{}');
   insert into giftale_v2.checkout_products values ('star-held','part',true,'{"star-held":100}'),('set-star','bundle',true,'{"star-held":100,"outfit-star":200}'),('theme-abyss','theme',true,'{}');
   insert into giftale_v2.checkout_orders values
    (1,'${normal}','star-held','paid',null),(2,'${normal}','star-held','paid',null),(3,'${normal}','star-held','paid','{"star-held":2}'),
    (4,'${normal}','newyear-ticket-4','paid','{}'),(5,'${normal}','star-held','pending','{"star-held":100}'),
    (6,'${normal}','theme-abyss','paid','{}'),(7,'${normal}','newyear-ticket-3','refunded','{}'),
    (8,'${dev}','star-held','paid','{"star-held":2}');
   insert into giftale_v2.membership_checkout values(1,'${normal}');
   insert into giftale_v2.membership_period values(1,false,'{"star-held":1}','theme-stars'),(1,true,'{"star-held":100}','theme-frost');
   insert into giftale_v2.notice_ticket values ('${normal}',now(),'{"outfit-star":1}','theme-forest'),('${normal}',null,'{"outfit-star":100}',null);
   insert into giftale_v2.newyear_redemption values(4,'theme-sakura','{"star-held":1}'),(7,'theme-flame','{"star-held":100}');
   insert into giftale_ios_launch_rehearsal.products values ('star-held','consumable'),('theme-dream','nonConsumable');
  `);
  await db.exec(sql);
  const counts=async(kind,owner)=>(await db.query('select giftale_ios_launch_rehearsal.'+kind+'($1) v',[owner])).rows[0].v;
  const shared=owner=>counts('shared_counts_candidate',owner);
  const base=owner=>counts('web_counts_baseline',owner);
  const theme=async(owner,sku)=>(await db.query('select giftale_ios_launch_rehearsal.permanent_theme_candidate($1,$2) v',[owner,sku])).rows[0].v;
  for(const owner of [normal,dev,other])assert.deepEqual(await shared(owner),await base(owner));
  assert.deepEqual(await base(normal),{'star-held':5,'outfit-star':1});
  assert.deepEqual(await base(dev),{'star-held':4,'outfit-star':4});
  for(const sku of ['theme-abyss','theme-stars','theme-forest','theme-sakura'])assert.equal(await theme(normal,sku),true);
  for(const sku of ['theme-frost','theme-flame','theme-dream'])assert.equal(await theme(normal,sku),false);
  await db.exec(`insert into giftale_ios_launch_rehearsal.grants values
    ('Production','${normal}','star-held','{"star-held":1}',false),('Production','${normal}','theme-dream','{}',false),
    ('Production','${dev}','star-held','{"star-held":1}',false),('Sandbox','${normal}','star-held','{"star-held":100}',false),
    ('Production','${normal}','star-held','{"star-held":100}',true);`);
  assert.equal((await shared(normal))['star-held'],6);
  assert.equal((await shared(dev))['star-held'],4); // NOT 4+1: developer max happens last.
  assert.deepEqual(await shared(other),{});assert.equal(await theme(normal,'theme-dream'),true);assert.equal(await theme(other,'theme-dream'),false);
  await db.exec(`insert into giftale_ios_launch_rehearsal.grants values('Production','${dev}','star-held','{"star-held":3}',false);`);
  assert.equal((await shared(dev))['star-held'],6);
  await db.exec('update giftale_ios_launch_rehearsal.grants set revoked=true');
  for(const owner of [normal,dev,other])assert.deepEqual(await shared(owner),await base(owner));
  assert.equal(await theme(normal,'theme-dream'),false);assert.equal(await theme(normal,'theme-abyss'),true);
  await db.exec('set role authenticated');
  await assert.rejects(shared(normal),/permission denied/);
 }finally{await db.close()}
});
