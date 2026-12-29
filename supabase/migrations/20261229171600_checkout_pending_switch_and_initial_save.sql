do $$ begin if md5(pg_get_functiondef('giftale_v2.checkout_action(text,uuid,jsonb)'::regprocedure)) <> '294b7e5d97a14176c2a450849d593d67' then raise exception 'checkout baseline changed'; end if; end $$;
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
     from giftale_v2.checkout_products p where p.enabled);
 elsif op='summary' then
   return jsonb_build_object('counts',giftale_v2.wardrobe_counts(who),'owned', (select coalesce(jsonb_agg(distinct product_id),'[]')
     from (select product_id from giftale_v2.checkout_orders where owner=who and status='paid'
       union all select p.id from giftale_v2.checkout_products p where p.enabled
       and exists(select 1 from auth.users u where u.id=who and u.raw_app_meta_data->>'giftale_developer'='true')) owned_products));
 elsif op='history' then
   return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') from
     (select id,product_id,product_name,amount,status,created_at,quantity,purchase_mode from giftale_v2.checkout_orders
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
   if product.kind='theme' then
     if qty<>1 or purchase_mode<>'full' or exists(select from giftale_v2.checkout_orders where owner=who and product_id=product.id and status in ('paid','review')) then raise exception 'owned_or_review';end if;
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
$function$
;
