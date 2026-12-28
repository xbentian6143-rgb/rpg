-- Reference snapshot. Applied to giftale-dev as migrations 20261228190839 and 20261228192617 only.
-- NEVER apply in production; canonical applied migration is under supabase/migrations/.
-- No existing tables, triggers, save rows, Stripe ownership or membership rows
-- are modified. The sandbox has its own disposable accounts and entitlements.
begin;
create schema giftale_apple_sandbox;
revoke all on schema giftale_apple_sandbox from public,anon,authenticated;
grant usage on schema giftale_apple_sandbox to service_role;
create table giftale_apple_sandbox.accounts(
 owner uuid primary key references auth.users(id),
 token uuid unique not null default gen_random_uuid(),
 enabled boolean not null default false
);
create table giftale_apple_sandbox.products(
 sku text primary key,
 product_id text unique not null,
 kind text not null check(kind in ('consumable','nonConsumable','subscription')),
 parts text[] not null default '{}',
 ticket_eligible boolean not null default false,
 enabled boolean not null default false
);
-- All pilot SKUs start disabled; manually reconcile against the registered
-- Apple products and current authoritative catalogue before enabling any.
insert into giftale_apple_sandbox.products(sku,product_id,kind,parts,ticket_eligible) values
 ('star-held','games.giftale.app.item.star_held','consumable',array['star-held'],false),
 ('set-star','games.giftale.app.item.set_star','consumable',array['star-hat','star-held','outfit-star','star-shoeColor'],true),
 ('theme-stars','games.giftale.app.item.theme_stars','nonConsumable',array['theme-stars'],false),
 ('theme-abyss','games.giftale.app.item.theme_abyss','nonConsumable',array['theme-abyss'],false),
 ('pass-monthly','games.giftale.app.pass.monthly','subscription','{}',false);
create table giftale_apple_sandbox.intents(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references giftale_apple_sandbox.accounts(owner),
 sku text not null references giftale_apple_sandbox.products(sku),
 quantity integer not null check(quantity between 1 and 10),
 created_at timestamptz not null default now(),
 transaction_id text unique
);
create table giftale_apple_sandbox.originals(
 original_id text primary key,
 owner uuid not null references giftale_apple_sandbox.accounts(owner),
 sku text not null references giftale_apple_sandbox.products(sku)
);
create table giftale_apple_sandbox.transactions(
 transaction_id text primary key,
 original_id text not null references giftale_apple_sandbox.originals(original_id),
 owner uuid not null references giftale_apple_sandbox.accounts(owner),
 sku text not null references giftale_apple_sandbox.products(sku),
 quantity integer not null check(quantity between 1 and 10),
 parts text[] not null,
 purchase_at timestamptz not null,
 signed_at timestamptz not null,
 expires_at timestamptz,
 revoked_at timestamptz,
 recorded_at timestamptz not null default now()
);
create index apple_sandbox_transactions_owner on giftale_apple_sandbox.transactions(owner,sku);
create table giftale_apple_sandbox.redemptions(
 owner uuid not null references giftale_apple_sandbox.accounts(owner),
 request_id uuid not null,
 sku text not null references giftale_apple_sandbox.products(sku),
 parts text[] not null,
 redeemed_at timestamptz not null default now(),
 primary key(owner,request_id)
);
alter table giftale_apple_sandbox.accounts enable row level security;
alter table giftale_apple_sandbox.products enable row level security;
alter table giftale_apple_sandbox.intents enable row level security;
alter table giftale_apple_sandbox.originals enable row level security;
alter table giftale_apple_sandbox.transactions enable row level security;
alter table giftale_apple_sandbox.redemptions enable row level security;
revoke all on all tables in schema giftale_apple_sandbox from public,anon,authenticated;
grant select,insert,update on all tables in schema giftale_apple_sandbox to service_role;

-- Service-role-only; not a SECURITY DEFINER function, no privilege elevation.
create function public.giftale_ios_apple_sandbox(op text,who uuid,arg jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 a giftale_apple_sandbox.accounts%rowtype;
 p giftale_apple_sandbox.products%rowtype;
 i giftale_apple_sandbox.intents%rowtype;
 o giftale_apple_sandbox.originals%rowtype;
 t giftale_apple_sandbox.transactions%rowtype;
 r giftale_apple_sandbox.redemptions%rowtype;
 q int; tid text; oid text; fresh boolean; expiry timestamptz;
 tickets int; counts jsonb; owned jsonb; revoked timestamptz;
begin
 if op='notify' then
   select * into a from giftale_apple_sandbox.accounts x where x.token=(arg->>'appAccountToken')::uuid and x.enabled;
   if not found then return jsonb_build_object('status','ignored'); end if;
   who:=a.owner;
 end if;
 if who is null then raise exception 'unknown_account'; end if;
 -- Serializes all grants/redemptions/preparation for one owner.
 perform pg_advisory_xact_lock(hashtextextended(who::text,734219));
 select * into a from giftale_apple_sandbox.accounts x where x.owner=who and x.enabled;
 if not found then raise exception 'sandbox_test_account_required'; end if;
 if op='account' then return jsonb_build_object('id',who,'appAccountToken',a.token); end if;
 select max(x.expires_at),count(*) into expiry,tickets
 from giftale_apple_sandbox.transactions x join giftale_apple_sandbox.products sp on sp.sku=x.sku
 where x.owner=who and sp.kind='subscription' and x.revoked_at is null;
 tickets:=tickets-(select count(*) from giftale_apple_sandbox.redemptions x where x.owner=who);
 if op='summary' then
   select coalesce(jsonb_object_agg(k,n),'{}'::jsonb),coalesce(jsonb_agg(k),'[]'::jsonb) into counts,owned
   from (select k,sum(n) n from (
     select unnest(x.parts) k,x.quantity n from giftale_apple_sandbox.transactions x where x.owner=who and x.revoked_at is null
     union all select unnest(x.parts),1 from giftale_apple_sandbox.redemptions x where x.owner=who
   ) entries group by k) aggregated;
   return jsonb_build_object('ready',true,'linked',true,'owned',owned,'counts',counts,'membership',
      jsonb_build_object('ready',true,'provider','apple_sandbox','active_until',expiry,'tickets',greatest(tickets,0)));
 elsif op='catalog' then
   return jsonb_build_object('ready',true,'products',(select coalesce(jsonb_agg(jsonb_build_object('sku',x.sku,'productId',x.product_id,'kind',x.kind)),'[]')
     from giftale_apple_sandbox.products x where x.enabled));
 elsif op='prepare' or op='redeem' then
   select * into p from giftale_apple_sandbox.products x where x.sku=arg->>'sku' and x.enabled;
   if not found then raise exception 'product_disabled'; end if;
   if op='redeem' then
     if not p.ticket_eligible then raise exception 'invalid_ticket_product'; end if;
     select * into r from giftale_apple_sandbox.redemptions x where x.owner=who and x.request_id=(arg->>'requestId')::uuid;
     if found then
       if r.sku<>p.sku then raise exception 'request_reused'; end if;
       return jsonb_build_object('status','already_committed');
     end if;
     if tickets<=0 then raise exception 'no_ticket'; end if;
     insert into giftale_apple_sandbox.redemptions(owner,request_id,sku,parts) values(who,(arg->>'requestId')::uuid,p.sku,p.parts);
     return jsonb_build_object('status','committed');
   end if;
   q:=(arg->>'quantity')::int;
   if q is null or q not between 1 and 10 or (p.kind<>'consumable' and q<>1) then raise exception 'bad_quantity'; end if;
   if p.kind='subscription' and expiry>now() then raise exception 'active_pass'; end if;
   if p.kind='nonConsumable' and exists(select from giftale_apple_sandbox.transactions x where x.owner=who and x.sku=p.sku and x.revoked_at is null) then raise exception 'already_owned'; end if;
   insert into giftale_apple_sandbox.intents(owner,sku,quantity) values(who,p.sku,q) returning * into i;
   return jsonb_build_object('id',i.id,'accountId',who,'appAccountToken',a.token,'productId',p.product_id,'kind',p.kind,'quantity',q);
 elsif op in ('confirm','notify') then
   if a.token is distinct from (arg->>'appAccountToken')::uuid then raise exception 'account_mismatch'; end if;
   select * into p from giftale_apple_sandbox.products x where x.product_id=arg->>'productId';
   if not found or p.kind is distinct from arg->>'kind' then raise exception 'product_mismatch'; end if;
   q:=(arg->>'quantity')::int;tid:=arg->>'transactionId';oid:=arg->>'originalTransactionId';revoked:=(arg->>'revokedAt')::timestamptz;
   if q is null or q not between 1 and 10 or (p.kind<>'consumable' and q<>1) or tid is null or oid is null then raise exception 'bad_transaction'; end if;
   if op='confirm' and arg->>'intentId' is not null then
     select * into i from giftale_apple_sandbox.intents x where x.id=(arg->>'intentId')::uuid and x.owner=who;
     if not found or i.sku<>p.sku or i.quantity<>q or (i.transaction_id is not null and i.transaction_id<>tid) then raise exception 'intent_mismatch'; end if;
   end if;
   -- Original IDs and individual IDs are globally unique, including across users.
   insert into giftale_apple_sandbox.originals values(oid,who,p.sku) on conflict do nothing;
   select * into o from giftale_apple_sandbox.originals x where x.original_id=oid for update;
   if o.owner<>who or o.sku<>p.sku then raise exception 'original_reused'; end if;
   insert into giftale_apple_sandbox.transactions(transaction_id,original_id,owner,sku,quantity,parts,purchase_at,signed_at,expires_at,revoked_at)
   values(tid,oid,who,p.sku,q,p.parts,(arg->>'purchasedAt')::timestamptz,(arg->>'signedAt')::timestamptz,(arg->>'expiresAt')::timestamptz,revoked)
   on conflict do nothing;
   fresh:=found;
   select * into t from giftale_apple_sandbox.transactions x where x.transaction_id=tid for update;
   if t.owner<>who or t.sku<>p.sku or t.quantity<>q or t.original_id<>oid or t.purchase_at is distinct from (arg->>'purchasedAt')::timestamptz
     or t.expires_at is distinct from (arg->>'expiresAt')::timestamptz then raise exception 'transaction_reused'; end if;
   -- Disabled products cannot grant new purchases, but accept signed refunds
   -- for known products. Refund-first delivery is a tombstone that blocks replay.
   if fresh and not p.enabled and revoked is null then raise exception 'product_disabled'; end if;
   update giftale_apple_sandbox.transactions x set revoked_at=coalesce(x.revoked_at,revoked),
     signed_at=greatest(x.signed_at,(arg->>'signedAt')::timestamptz)
     where x.transaction_id=tid returning * into t;
   if i.id is not null then update giftale_apple_sandbox.intents x set transaction_id=tid where x.id=i.id; end if;
   return jsonb_build_object('status',case when t.revoked_at is not null then 'revoked' when fresh then 'committed' else 'already_committed' end,
     'accountId',who,'transactionId',tid,'productId',p.product_id,'quantity',q);
 end if;
 raise exception 'unsupported_operation';
end
$$;
revoke all on function public.giftale_ios_apple_sandbox(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_ios_apple_sandbox(text,uuid,jsonb) to service_role;
commit;
