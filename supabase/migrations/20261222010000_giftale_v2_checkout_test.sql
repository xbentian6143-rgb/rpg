-- Development rehearsal only. Deliberately independent of legacy Stripe orders,
-- saves, beta perks and the final wardrobe IDs. No live catalogue is enabled.
create table giftale_v2.checkout_products (
 id text primary key check(id ~ '^[a-z0-9-]{1,80}$'),
 name text not null check(length(name) between 1 and 100),
 amount int not null check(amount between 50 and 100000),
 enabled boolean not null default false
);
-- Existing, stable theme ID (not an outfit, which is being redesigned).
insert into giftale_v2.checkout_products values ('theme-stars','星詠み',500,true);
create table giftale_v2.checkout_orders (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users(id),
 product_id text not null references giftale_v2.checkout_products(id),
 product_name text not null,
 amount int not null check(amount between 50 and 100000),
 status text not null default 'pending' check(status in ('pending','paid','expired','failed','review')),
 session_id text unique,
 intent_id text unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index v2_checkout_one_pending on giftale_v2.checkout_orders(owner) where status='pending';
create index v2_checkout_order_owner on giftale_v2.checkout_orders(owner,created_at desc);
create table giftale_v2.checkout_events (
 event_id text primary key,
 order_id uuid not null references giftale_v2.checkout_orders(id),
 received_at timestamptz not null default now()
);
alter table giftale_v2.checkout_products enable row level security;
alter table giftale_v2.checkout_orders enable row level security;
alter table giftale_v2.checkout_events enable row level security;
revoke all on giftale_v2.checkout_products,giftale_v2.checkout_orders,giftale_v2.checkout_events from public,anon,authenticated;
grant usage on schema giftale_v2 to service_role;
revoke all on giftale_v2.checkout_products,giftale_v2.checkout_orders,giftale_v2.checkout_events from service_role;

-- Private SECURITY DEFINER: the verified Edge Function's service role alone may call it.
-- This avoids granting the service role direct access to auth.users.
create function giftale_v2.checkout_action(op text, who uuid, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
 o giftale_v2.checkout_orders%rowtype;
 product giftale_v2.checkout_products%rowtype;
 event_key text;
 new_state text;
 event_order uuid;
 sid text;
 pi text;
begin
 if op in ('catalog','summary','history','start','get','latest') then
   if who is null or not exists(select from auth.users u where u.id=who and not coalesce(u.is_anonymous,true))
     or not exists(select from public.giftale_v2_saves s where s.user_id=who)
   then raise exception 'link_and_save_required'; end if;
 end if;
 if op='catalog' then
   return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'amount',p.amount) order by p.id),'[]')
     from giftale_v2.checkout_products p where p.enabled);
 elsif op='summary' then
   return jsonb_build_object('owned', (select coalesce(jsonb_agg(distinct product_id),'[]')
     from giftale_v2.checkout_orders where owner=who and status='paid'));
 elsif op='history' then
   return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') from
     (select id,product_id,product_name,amount,status,created_at from giftale_v2.checkout_orders
      where owner=who order by created_at desc limit 100) x);
 elsif op='get' or op='latest' then
   select * into o from giftale_v2.checkout_orders where owner=who
     and (op='latest' or id=(arg->>'order')::uuid)
     order by (status='pending') desc,created_at desc limit 1;
   if not found then return null; end if;
   return to_jsonb(o)-'owner';
 elsif op='start' then
   perform pg_advisory_xact_lock(hashtextextended(who::text,2137));
   select * into product from giftale_v2.checkout_products p where p.id=arg->>'product' and p.enabled;
   if not found or jsonb_typeof(arg->'expected_amount') is distinct from 'number'
     or product.amount is distinct from (arg->>'expected_amount')::int then raise exception 'invalid_product_or_amount'; end if;
   if exists(select from giftale_v2.checkout_orders where owner=who and product_id=product.id and status in ('paid','review'))
     then raise exception 'owned_or_review'; end if;
   select * into o from giftale_v2.checkout_orders where owner=who and status='pending' for update;
   if not found then
     insert into giftale_v2.checkout_orders(owner,product_id,product_name,amount)
       values(who,product.id,product.name,product.amount) returning * into o;
   end if;
   return to_jsonb(o)-'owner';
 elsif op in ('bind','event','review') then
   select * into o from giftale_v2.checkout_orders where id=(arg->>'order')::uuid for update;
   if not found then raise exception 'unknown_order'; end if;
   sid:=arg->>'session'; pi:=arg->>'intent';
   if op<>'review' then
     if sid is null or sid !~ '^cs_test_[a-zA-Z0-9]+$' or
       (o.session_id is not null and o.session_id<>sid) or
       (o.intent_id is not null and pi is not null and o.intent_id<>pi) or
       (arg->>'currency') is distinct from 'jpy' or
       (arg->>'amount')::int is distinct from o.amount
     then raise exception 'session_mismatch'; end if;
   else
     if pi is null or pi !~ '^pi_[a-zA-Z0-9]+$' or (o.intent_id is not null and o.intent_id<>pi)
       then raise exception 'intent_mismatch'; end if;
   end if;
   if op in ('event','review') then
     event_key:=arg->>'event';
     if event_key is null or event_key !~ '^evt_[a-zA-Z0-9]+$' then raise exception 'invalid_event'; end if;
     insert into giftale_v2.checkout_events values(event_key,o.id,now()) on conflict do nothing;
     if not found then
       select order_id into event_order from giftale_v2.checkout_events where event_id=event_key;
       if event_order<>o.id then raise exception 'event_reused'; end if;
       return to_jsonb(o)-'owner';
     end if;
   end if;
   new_state:=o.status;
   if op='review' then new_state:='review';
   elsif op='event' then
     if coalesce(arg->>'status','') not in ('paid','pending','expired','failed') then raise exception 'invalid_status'; end if;
     if o.status<>'review' and arg->>'status'='paid' then new_state:='paid';
     elsif o.status='pending' and arg->>'status' in ('expired','failed') then new_state:=arg->>'status'; end if;
   end if;
   -- "bind" cannot fulfill an order: only a verified event can grant ownership.
   update giftale_v2.checkout_orders set session_id=coalesce(o.session_id,sid),
     intent_id=coalesce(o.intent_id,pi),status=new_state,updated_at=now() where id=o.id returning * into o;
   return to_jsonb(o)-'owner';
 end if;
 raise exception 'invalid_operation';
end
$fn$;
revoke all on function giftale_v2.checkout_action(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function giftale_v2.checkout_action(text,uuid,jsonb) to service_role;
create function public.giftale_v2_checkout(op text,who uuid,arg jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $fn$
 select giftale_v2.checkout_action(op,who,arg)
$fn$;
revoke all on function public.giftale_v2_checkout(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_v2_checkout(text,uuid,jsonb) to service_role;
