BEGIN;
-- New year sale: additive tables and service-only functions; no existing saves mutated.
create or replace function giftale_v2.newyear_open() returns boolean language sql stable set search_path='' as $$select now()>='2027-01-01 12:00:00+09'::timestamptz and now()<'2027-01-08 00:00:00+09'::timestamptz$$;
alter table giftale_v2.checkout_products drop constraint checkout_products_kind_check;
alter table giftale_v2.checkout_products add constraint checkout_products_kind_check check(kind in ('theme','bundle','part','ticket'));
insert into giftale_v2.checkout_products(id,name,amount,enabled,kind,wardrobe_parts) values ('newyear-ticket-4','新年記念 交換チケット4枚',1000,true,'ticket','{}'),('newyear-ticket-3','新年記念 交換チケット3枚',1000,true,'ticket','{}') on conflict(id) do nothing;
create table if not exists giftale_v2.newyear_redemption(order_id uuid not null references giftale_v2.checkout_orders(id),slot int not null check(slot between 1 and 4),series text not null,request_id uuid not null unique,grants jsonb not null,primary key(order_id,slot));
alter table giftale_v2.newyear_redemption enable row level security;
revoke all on giftale_v2.newyear_redemption from public,anon,authenticated;
insert into giftale_v2.membership_series(id) select id from giftale_v2.checkout_products where kind='theme' and enabled and id<>'theme-classic' on conflict do nothing;
create or replace function giftale_v2.newyear_balance(who uuid) returns bigint language sql stable set search_path='' as $$select coalesce(sum(case o.product_id when 'newyear-ticket-4' then 4 when 'newyear-ticket-3' then 3 else 0 end-(select count(*) from giftale_v2.newyear_redemption r where r.order_id=o.id)),0)::bigint from giftale_v2.checkout_orders o where o.owner=who and o.status='paid' and o.product_id in ('newyear-ticket-4','newyear-ticket-3')$$;
-- Additive, server-authoritative no-payment trial. Existing paid membership untouched.
create table if not exists giftale_v2.newyear_free_trial(
 owner uuid primary key, started_at timestamptz not null default now(),
 ends_at timestamptz not null default (now()+interval '168 hours'), expiry_read_at timestamptz,
 check(ends_at=started_at+interval '168 hours')
);
alter table giftale_v2.newyear_free_trial enable row level security;
revoke all on giftale_v2.newyear_free_trial from public,anon,authenticated;
create or replace function giftale_v2.newyear_open() returns boolean language sql stable set search_path='' as $$select now()>='2027-01-01 12:00:00+09'::timestamptz and now()<'2027-01-08 00:00:00+09'::timestamptz$$;
insert into giftale_v2.membership_series(id) values ('theme-abyss'),('theme-stars'),('theme-parchment'),('theme-sakura'),('theme-holy'),('theme-forest'),('theme-ocean'),('theme-flame'),('theme-frost'),('theme-clockwork'),('theme-dream'),('theme-aurora') on conflict do nothing;

CREATE OR REPLACE FUNCTION giftale_v2.checkout_action(op text, who uuid, arg jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 o giftale_v2.checkout_orders%rowtype;
 product giftale_v2.checkout_products%rowtype;
 event_key text;
 new_state text;
 event_order uuid;
 sid text;
 pi text;
 qty integer;
 purchase_mode text;
 grants jsonb;
 stock jsonb;
 retail integer;
 missing_retail integer;
 price integer;
begin
 if op in ('catalog','summary','history','start','get','latest') then
   who:=giftale_v2.resolve_login(who);
   if who is null or not giftale_v2.owner_linked(who) then raise exception 'link_and_save_required'; end if;
   if not exists(select from public.giftale_v2_saves s where s.user_id=who) then
     if op in ('summary','catalog','history') then return jsonb_build_object('initializing',true); end if;
     raise exception 'link_and_save_required';
   end if;
 end if;
 if op='catalog' then
   return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'amount',p.amount) order by p.id),'[]')
     from giftale_v2.checkout_products p where p.enabled and (p.kind<>'ticket' or giftale_v2.newyear_open()));
 elsif op='summary' then
   return jsonb_build_object('counts',giftale_v2.wardrobe_counts(who),'owned', (select coalesce(jsonb_agg(distinct product_id),'[]')
     from (select product_id from giftale_v2.checkout_orders where owner=who and status='paid'
       union all select p.id from giftale_v2.checkout_products p where p.enabled and p.kind<>'ticket'
       and exists(select 1 from auth.users u where u.id=who and u.raw_app_meta_data->>'giftale_developer'='true')) owned_products));
 elsif op='history' then
   return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') from
     (select orders.id,orders.product_id,orders.product_name,orders.amount,orders.status,orders.created_at,orders.quantity,orders.purchase_mode from giftale_v2.checkout_orders orders
      where owner=who order by created_at desc limit 100) x);
 elsif op='get' or op='latest' then
   select * into o from giftale_v2.checkout_orders where owner=who
     and (op='latest' or id=(arg->>'order')::uuid)
     order by (status='pending') desc,created_at desc limit 1;
   if not found then return null; end if;
   return to_jsonb(o)-'owner';
 elsif op='start' then
   perform pg_advisory_xact_lock(hashtextextended(who::text,2137));
   perform pg_advisory_xact_lock(hashtextextended(who::text,65438));
   select * into product from giftale_v2.checkout_products p where p.id=arg->>'product' and p.enabled;
   if not found or jsonb_typeof(arg->'expected_amount') is distinct from 'number' then raise exception 'invalid_product_or_amount';end if;
   qty:=coalesce((arg->>'quantity')::int,1);
   purchase_mode:=coalesce(arg->>'purchase_mode','full');
   if qty<1 or purchase_mode not in ('full','complete') or (arg->>'quantity') is not null and jsonb_typeof(arg->'quantity')<>'number' then raise exception 'invalid_quantity';end if;
   if product.kind='ticket' then
     if not giftale_v2.newyear_open() or qty<>1 or purchase_mode<>'full' then raise exception 'sale_closed_or_invalid';end if;
     if product.id='newyear-ticket-4' and exists(select 1 from giftale_v2.checkout_orders where owner=who and product_id=product.id and status in ('paid','review')) then raise exception 'limited_purchased';end if;
     price:=product.amount;
   elsif product.kind='theme' then
     if qty<>1 or purchase_mode<>'full' or exists(select from giftale_v2.checkout_orders where owner=who and product_id=product.id and status in ('paid','review')) then raise exception 'owned_or_review';end if;
     if exists(select 1 from giftale_v2.newyear_redemption r join giftale_v2.checkout_orders x on x.id=r.order_id where x.owner=who and x.status='paid' and r.series=product.id) or exists(select 1 from giftale_v2.notice_ticket where owner=who and redeemed_series=product.id) or exists(select 1 from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id where a.owner=who and not q.revoked and q.redeemed_series=product.id) then raise exception 'already_owned';end if;
     price:=product.amount;
   else
     if exists(select from giftale_v2.checkout_orders where owner=who and product_id=product.id and status='review') then raise exception 'order_review';end if;
     if purchase_mode='complete' then
       if product.kind<>'bundle' or qty<>1 then raise exception 'invalid_completion';end if;
       stock:=giftale_v2.wardrobe_counts(who);
       select sum(value::int),coalesce(sum(value::int) filter(where coalesce((stock->>key)::bigint,0)=0),0),coalesce(jsonb_object_agg(key,1) filter(where coalesce((stock->>key)::bigint,0)=0),'{}'::jsonb)
         into retail,missing_retail,grants from jsonb_each_text(product.wardrobe_parts);
       if missing_retail<=0 or missing_retail>=retail then raise exception 'invalid_completion';end if;
       price:=greatest(50,ceil(product.amount::numeric*missing_retail/retail)::int);
     else
       if product.amount::bigint*qty>100000 then raise exception 'payment_amount_limit';end if;
       price:=product.amount*qty;
       select jsonb_object_agg(key,qty) into grants from jsonb_each_text(product.wardrobe_parts);
     end if;
     if grants is null or grants='{}'::jsonb then raise exception 'empty_grant';end if;
   end if;
   if price is distinct from (arg->>'expected_amount')::int or price<50 or price>100000 then raise exception 'invalid_product_or_amount';end if;
   select * into o from giftale_v2.checkout_orders where owner=who and status='pending' for update;
   if not found then
     insert into giftale_v2.checkout_orders(owner,product_id,product_name,amount,quantity,purchase_mode,wardrobe_grants)
       values(who,product.id,product.name||case when purchase_mode='complete' then '（不足分）' else '' end,price,qty,purchase_mode,grants) returning * into o;
   end if;
   return to_jsonb(o)-'owner';
 elsif op='confirm_expired' then
   -- Only called by the service-role checkout handler after Stripe confirms expired + unpaid.
   who:=giftale_v2.resolve_login(who);
   if who is null or not giftale_v2.owner_linked(who) then raise exception 'link_and_save_required'; end if;
   perform pg_advisory_xact_lock(hashtextextended(who::text,2137));
   select * into o from giftale_v2.checkout_orders where owner=who and id=(arg->>'order')::uuid for update;
   if not found or o.session_id is null or o.session_id is distinct from arg->>'session'
      or (arg->>'currency') is distinct from 'jpy' or (arg->>'amount')::int is distinct from o.amount
   then raise exception 'session_mismatch'; end if;
   if o.status='pending' then
     update giftale_v2.checkout_orders set status='expired',updated_at=now() where id=o.id returning * into o;
   end if;
   return to_jsonb(o)-'owner';
 elsif op in ('bind','event','review') then
   select * into o from giftale_v2.checkout_orders where id=(arg->>'order')::uuid for update;
   if not found then raise exception 'unknown_order'; end if;
   sid:=arg->>'session'; pi:=arg->>'intent';
   if op<>'review' then
     if sid is null or sid !~ '^cs_live_[a-zA-Z0-9]+$' or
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
$function$;
CREATE OR REPLACE FUNCTION giftale_v2.membership_action(op text, who uuid, arg jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 a giftale_v2.membership_checkout%rowtype;
 q giftale_v2.membership_period%rowtype;
 series text;
 expires timestamptz;
 request_id uuid;
 grants jsonb;
 gift giftale_v2.notice_ticket%rowtype;
 sale_order uuid; sale_slot integer; prev_series text; trial_end timestamptz; free_trial giftale_v2.newyear_free_trial%rowtype;
begin
 if op in ('summary','start','redeem','portal','trial_start','trial_ack') then
   who:=giftale_v2.resolve_login(who);
   if who is null or not giftale_v2.owner_linked(who) or not exists(select from public.giftale_v2_saves where user_id=who)
      then raise exception 'link_and_save_required'; end if;
   perform pg_advisory_xact_lock(hashtextextended(who::text,65438));
 end if;
 if op in ('summary','trial_start','trial_ack') then
   select * into free_trial from giftale_v2.newyear_free_trial where owner=who;
 end if;
 if op='trial_start' then
   if free_trial.owner is not null then return jsonb_build_object('trial_until',free_trial.ends_at,'already_started',true);end if;
   if not giftale_v2.newyear_open() or exists(select 1 from giftale_v2.membership_checkout where owner=who and (subscription_id is not null or (not closed and not blocked))) then raise exception 'trial_ineligible';end if;
   insert into giftale_v2.newyear_free_trial(owner) values(who) returning * into free_trial;
   return jsonb_build_object('trial_until',free_trial.ends_at,'already_started',false);
 elsif op='trial_ack' then
   update giftale_v2.newyear_free_trial set expiry_read_at=coalesce(expiry_read_at,now()) where owner=who and ends_at<=now();return jsonb_build_object('ok',true);
 elsif op='summary' then
   select max(q0.period_end) into expires from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id
     where a0.owner=who and not a0.blocked and not q0.revoked and q0.period_start<=now() and q0.period_end>now();
   trial_end:=case when free_trial.ends_at>now() then free_trial.ends_at else null end;
   return jsonb_build_object('trial_eligible',giftale_v2.newyear_open() and free_trial.owner is null and not exists(select 1 from giftale_v2.membership_checkout where owner=who and (subscription_id is not null or (not closed and not blocked))),'trial_until',free_trial.ends_at,'trial_ended_unread',coalesce(free_trial.ends_at<=now() and free_trial.expiry_read_at is null,false),'sale_limited',exists(select 1 from giftale_v2.checkout_orders where owner=who and product_id='newyear-ticket-4' and status in ('paid','review')),'active_until',greatest(expires,trial_end),'tickets',(select count(*) from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and not a0.blocked and q0.redeemed_series is null)+(select count(*) from giftale_v2.notice_ticket t where t.owner=who and t.claimed_at is not null and t.redeemed_at is null)+giftale_v2.newyear_balance(who),
       'sale_tickets',giftale_v2.newyear_balance(who),'notice_tickets',(select count(*) from giftale_v2.notice_ticket t where t.owner=who and t.claimed_at is not null and t.redeemed_at is null),
       'owned',(select coalesce(jsonb_agg(distinct q0.redeemed_series),'[]') from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and q0.redeemed_series is not null)||coalesce((select jsonb_agg(distinct t.redeemed_series) from giftale_v2.notice_ticket t where t.owner=who and t.redeemed_at is not null),'[]'::jsonb)||coalesce((select jsonb_agg(distinct r.series) from giftale_v2.newyear_redemption r join giftale_v2.checkout_orders o on o.id=r.order_id where o.owner=who and o.status='paid'),'[]'::jsonb),
       'managed',exists(select 1 from giftale_v2.membership_checkout where owner=who and subscription_id is not null and not closed and not blocked));
 elsif op='start' then
   if coalesce((arg->>'trial')::boolean,false) then raise exception 'automatic_trial_disabled';end if;
   if exists(select 1 from giftale_v2.newyear_free_trial where owner=who and ends_at>now()) then raise exception 'free_trial_active';end if;
   if exists(select from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not a0.blocked and not q0.revoked and q0.period_end>now()) then raise exception 'already_active';end if;
   select * into a from giftale_v2.membership_checkout where owner=who and not closed and not blocked order by created_at desc limit 1 for update;
   if found and a.subscription_id is not null then raise exception 'subscription_exists'; end if;
   if found and a.created_at<now()-interval '25 hours' then
     update giftale_v2.membership_checkout set closed=true where id=a.id; a.id:=null;
   end if;
   if a.id is null then insert into giftale_v2.membership_checkout(owner) values(who) returning * into a; end if;
   return to_jsonb(a)-'owner';
 elsif op='portal' then
   select * into a from giftale_v2.membership_checkout where owner=who and customer_id is not null order by created_at desc limit 1;
   return jsonb_build_object('customer_id',a.customer_id);
 elsif op='redeem' then
   series:=arg->>'series';
   if not exists(select from giftale_v2.membership_series where id=series) then raise exception 'unknown_series'; end if;
   request_id:=(arg->>'request_id')::uuid;
   select r.series into prev_series from giftale_v2.newyear_redemption r join giftale_v2.checkout_orders o on o.id=r.order_id where o.owner=who and r.request_id=(arg->>'request_id')::uuid;
   if found then if prev_series<>series then raise exception 'request_conflict';end if;return jsonb_build_object('ok',true,'series',series);end if;
   if request_id is not null then
      select q0.* into q from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id
       where a0.owner=who and q0.redemption_request=request_id;
      if found then
        if q.redeemed_series<>series then raise exception 'request_conflict';end if;
        return jsonb_build_object('ok',true,'series',series);
      end if;
      select t.* into gift from giftale_v2.notice_ticket t where t.owner=who and t.redemption_request=request_id;
      if found then
        if gift.redeemed_series<>series then raise exception 'request_conflict';end if;
        return jsonb_build_object('ok',true,'series',series);
      end if;
   end if;
   -- Use bought tickets first; a verified paid order is their source of truth.
   if series like 'theme-%' and (exists(select 1 from giftale_v2.checkout_orders where owner=who and product_id=series and status='paid') or exists(select 1 from giftale_v2.notice_ticket where owner=who and redeemed_series=series) or exists(select 1 from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and q0.redeemed_series=series and not q0.revoked) or exists(select 1 from giftale_v2.newyear_redemption r join giftale_v2.checkout_orders o on o.id=r.order_id where o.owner=who and o.status='paid' and r.series=(arg->>'series'))) then raise exception 'already_owned';end if;
   if series like 'theme-%' then grants:='{}'::jsonb;else select jsonb_object_agg(key,1) into grants from giftale_v2.checkout_products p cross join lateral jsonb_each_text(p.wardrobe_parts) where p.id=series and p.kind='bundle' and p.enabled;end if;
   if grants is null then raise exception 'missing_series_parts';end if;
   select o.id,i into sale_order,sale_slot from giftale_v2.checkout_orders o cross join lateral generate_series(1,case o.product_id when 'newyear-ticket-4' then 4 when 'newyear-ticket-3' then 3 else 0 end) i where o.owner=who and o.status='paid' and not exists(select 1 from giftale_v2.newyear_redemption r where r.order_id=o.id and r.slot=i) order by o.created_at,i limit 1;
   if found then if request_id is null then raise exception 'request_id_required';end if;insert into giftale_v2.newyear_redemption(order_id,slot,series,request_id,grants) values(sale_order,sale_slot,series,request_id,grants);return jsonb_build_object('ok',true,'series',series);end if;
   -- Consume claimed promotional tickets first. They never create Stripe periods or pass access.
   select t.* into gift from giftale_v2.notice_ticket t where t.owner=who and t.claimed_at is not null and t.redeemed_at is null order by t.claimed_at,t.id limit 1 for update;
   if found then
     if request_id is null then raise exception 'request_id_required';end if;
     if series not like 'theme-%' and (grants is null or grants='{}'::jsonb) then raise exception 'missing_series_parts';end if;
     update giftale_v2.notice_ticket set redeemed_series=series,redeemed_at=now(),redemption_request=request_id,redeemed_grants=grants where id=gift.id;
     return jsonb_build_object('ok',true,'series',series);
   end if;
   if series not like 'theme-%' and (exists(select from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and q0.redeemed_series=series) or exists(select from giftale_v2.checkout_orders where owner=who and product_id=series and status='paid')) then raise exception 'already_owned';end if;
   if series not like 'theme-%' and (grants is null or grants='{}'::jsonb) then raise exception 'missing_series_parts';end if;
   select q0.* into q from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id
      where a0.owner=who and not a0.blocked and not q0.revoked and q0.redeemed_series is null order by period_start,invoice_id limit 1 for update of q0;
   if not found then raise exception 'no_ticket'; end if;
   update giftale_v2.membership_period set redeemed_series=series,redeemed_at=now(),redemption_request=request_id,redeemed_grants=grants where invoice_id=q.invoice_id;
   return jsonb_build_object('ok',true,'series',series);
 elsif op='find' then
   select * into a from giftale_v2.membership_checkout where subscription_id=arg->>'subscription';
   return case when a.id is null then null else to_jsonb(a)-'owner' end;
 elsif op='bind' or op='paid' or op='close' or op='review' then
   select * into a from giftale_v2.membership_checkout where id=(arg->>'checkout')::uuid for update;
   if not found then raise exception 'unknown_checkout'; end if;
   if op='review' then
      update giftale_v2.membership_checkout set blocked=true where id=a.id;
      update giftale_v2.membership_period set revoked=true where checkout_id=a.id and invoice_id=arg->>'invoice';
      return jsonb_build_object('ok',true);
   end if;
   if op='close' then update giftale_v2.membership_checkout set closed=true where id=a.id;return jsonb_build_object('ok',true);end if;
   if arg->>'session' is not null and a.session_id is not null and a.session_id<>arg->>'session' then raise exception 'session_mismatch';end if;
   if arg->>'subscription' is not null and a.subscription_id is not null and a.subscription_id<>arg->>'subscription' then raise exception 'subscription_mismatch';end if;
   if arg->>'customer' is not null and a.customer_id is not null and a.customer_id<>arg->>'customer' then raise exception 'customer_mismatch';end if;
   update giftale_v2.membership_checkout set session_id=coalesce(a.session_id,arg->>'session'),subscription_id=coalesce(a.subscription_id,arg->>'subscription'),customer_id=coalesce(a.customer_id,arg->>'customer') where id=a.id;
   if op='paid' then
     if a.blocked or arg->>'invoice' is null or arg->>'subscription' is null then return jsonb_build_object('ok',false);end if;
     insert into giftale_v2.membership_period(invoice_id,checkout_id,period_start,period_end)
       values(arg->>'invoice',a.id,to_timestamp((arg->>'start')::double precision),to_timestamp((arg->>'end')::double precision))
       on conflict do nothing;
   end if;
   return jsonb_build_object('ok',true);
 end if;
 raise exception 'invalid_membership_op';
end $function$;

CREATE OR REPLACE FUNCTION giftale_v2.wardrobe_counts(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with legacy as (
   select distinct coalesce(k.key,regexp_replace(o.product_id,'-legColor$','-shoeColor')) id
   from giftale_v2.checkout_orders o join giftale_v2.checkout_products p on p.id=o.product_id
   left join lateral jsonb_each_text(p.wardrobe_parts) k on true
   where o.owner=who and o.status='paid' and o.wardrobe_grants is null and p.kind not in ('theme','ticket')
 ), grants as (
   select id,1::bigint n from legacy
   union all select k.key,k.value::bigint from giftale_v2.checkout_orders o cross join lateral jsonb_each_text(o.wardrobe_grants) k where o.owner=who and o.status='paid'
   union all select k.key,k.value::bigint from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id cross join lateral jsonb_each_text(q.redeemed_grants) k where a.owner=who and not q.revoked
   union all select k.key,k.value::bigint from giftale_v2.notice_ticket t cross join lateral jsonb_each_text(t.redeemed_grants) k where t.owner=who and t.redeemed_at is not null
   union all select k.key,k.value::bigint from giftale_v2.newyear_redemption r join giftale_v2.checkout_orders o on o.id=r.order_id cross join lateral jsonb_each_text(r.grants) k where o.owner=who and o.status='paid'
 ), paid_stock as (select id,sum(n) count from grants group by id),
 developer_stock as (
   select distinct k.key id,4::bigint count
   from giftale_v2.checkout_products p cross join lateral jsonb_each_text(p.wardrobe_parts) k
   where p.enabled and p.kind not in ('theme','ticket')
     and exists(select 1 from auth.users u where u.id=who and u.raw_app_meta_data->>'giftale_developer'='true')
 ), stock as (
   select id,max(count) count from (select * from paid_stock union all select * from developer_stock) all_stock group by id
 )
 select coalesce(jsonb_object_agg(id,count),'{}'::jsonb) from stock
$function$;

revoke all on function giftale_v2.newyear_open() from public,anon,authenticated; grant execute on function giftale_v2.newyear_open() to service_role;
revoke all on function giftale_v2.newyear_balance(uuid) from public,anon,authenticated; grant execute on function giftale_v2.newyear_balance(uuid) to service_role;
revoke all on function giftale_v2.membership_action(text,uuid,jsonb) from public,anon,authenticated; grant execute on function giftale_v2.membership_action(text,uuid,jsonb) to service_role;
COMMIT;
