-- Payment ledger. All operations are service-role only; no client writes.
create table giftale_store.stripe_orders (
 id uuid primary key default gen_random_uuid(),
 uid uuid not null references auth.users(id),
 product_id text not null references giftale_store.products(id),
 product_name text not null,
 amount integer not null check(amount >= 50),
 grant_ids text[] not null,
 status text not null default 'pending' check(status in ('pending','paid','expired','failed','review')),
 session_id text unique,
 payment_intent_id text unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table giftale_store.stripe_orders enable row level security;
revoke all on giftale_store.stripe_orders from public,anon,authenticated;
create unique index giftale_stripe_one_pending on giftale_store.stripe_orders(uid) where status='pending';
create table giftale_store.stripe_events(event_id text primary key, order_id uuid not null references giftale_store.stripe_orders(id), received_at timestamptz not null default now());
alter table giftale_store.stripe_events enable row level security;
revoke all on giftale_store.stripe_events from public,anon,authenticated;

-- Operations have explicit service-role grants only. No client can choose user or price.
create function public.giftale_stripe_order(op text, who uuid, arg jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare o giftale_store.stripe_orders%rowtype; p giftale_store.products%rowtype; ids text[]; missing text[]; amount int; s text;
begin
 if op in ('start','latest','history','get') then
  if who is null or not exists(select 1 from auth.identities where user_id=who and provider='google') then raise exception 'Google連携が必要です'; end if;
 end if;
 if op='start' then
  perform pg_advisory_xact_lock(hashtext(who::text));
  select * into o from giftale_store.stripe_orders where uid=who and status='pending';
  if found then return to_jsonb(o); end if;
  select * into p from giftale_store.products where id=arg->>'product' and for_sale;
  if not found then raise exception '販売中の商品ではありません'; end if;
  if p.kind='bundle' then
   select array_agg(bp.part_id order by bp.part_id),array_agg(bp.part_id order by bp.part_id) filter(where ow.uid is null),greatest(0,p.price_yen-coalesce(sum(pp.price_yen) filter(where ow.uid is not null),0))::int
   into ids,missing,amount from giftale_store.bundle_parts bp join giftale_store.products pp on pp.id=bp.part_id left join giftale_store.ownership ow on ow.uid=who and ow.product_id=bp.part_id where bp.bundle_id=p.id;
   if missing is null or cardinality(missing)=0 then raise exception '入手済みの商品です'; end if;
   ids:=array_append(missing,p.id);
  else
   if exists(select 1 from giftale_store.ownership where uid=who and product_id=p.id) then raise exception '入手済みの商品です'; end if;
   ids:=array[p.id]; amount:=p.price_yen;
  end if;
  if amount<50 then raise exception '最低決済金額は50円です'; end if;
  if amount is distinct from (arg->>'expected_amount')::int then raise exception '価格が変わりました。ショップを更新してください'; end if;
  insert into giftale_store.stripe_orders(uid,product_id,product_name,amount,grant_ids) values(who,p.id,p.name,amount,ids) returning * into o;
  return to_jsonb(o);
 elsif op='latest' then
  select * into o from giftale_store.stripe_orders where uid=who order by (status='pending') desc,created_at desc limit 1;
  return case when found then to_jsonb(o) else null end;
 elsif op='history' then
  return coalesce((select jsonb_agg(to_jsonb(x) order by created_at desc) from (select id,product_name,amount,status,created_at from giftale_store.stripe_orders where uid=who order by created_at desc limit 50)x),'[]'::jsonb);
 elsif op='get' then
  select * into o from giftale_store.stripe_orders where id=(arg->>'order')::uuid and uid=who;
  if not found then raise exception '注文がありません';end if;return to_jsonb(o);
 elsif op in ('apply','review') then
  select * into o from giftale_store.stripe_orders where id=(arg->>'order')::uuid for update;
  if not found then raise exception 'order missing';end if;
  if o.session_id is not null and o.session_id is distinct from arg->>'session' then raise exception 'session mismatch';end if;
  if o.amount is distinct from (arg->>'amount')::int or arg->>'currency' is distinct from 'jpy' or arg->>'uid' is distinct from o.uid::text then raise exception 'order mismatch';end if;
  if o.payment_intent_id is not null and arg->>'intent' is not null and o.payment_intent_id is distinct from arg->>'intent' then raise exception 'intent mismatch';end if;
  if nullif(arg->>'event','') is not null then
   insert into giftale_store.stripe_events(event_id,order_id) values(arg->>'event',o.id) on conflict do nothing;
   if not found then return to_jsonb(o);end if;
  end if;
  s:=arg->>'status';
  if op='review' then s:='review'; end if;
  if s not in ('pending','paid','expired','failed','review') then raise exception 'status invalid';end if;
  -- Paid/review states never regress from stale webhook deliveries. A confirmed
  -- payment can recover an expired/failed order; review is intentionally manual.
  if o.status='review' or (o.status='paid' and s not in ('paid','review')) or (o.status in ('expired','failed') and s='pending') then s:=o.status; end if;
  if s='paid' and o.status<>'paid' then
   insert into giftale_store.ownership(uid,product_id,source)
   select o.uid,unnest(o.grant_ids),'paid' on conflict do nothing;
  end if;
  update giftale_store.stripe_orders set session_id=arg->>'session',payment_intent_id=coalesce(arg->>'intent',payment_intent_id),status=s,updated_at=now() where id=o.id returning * into o;
  return to_jsonb(o);
 elsif op='by_intent' then
  select * into o from giftale_store.stripe_orders where payment_intent_id=arg->>'intent';
  return case when found then to_jsonb(o) else null end;
 else raise exception 'invalid operation';end if;
end;$$;
revoke all on function public.giftale_stripe_order(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_stripe_order(text,uuid,jsonb) to service_role;
