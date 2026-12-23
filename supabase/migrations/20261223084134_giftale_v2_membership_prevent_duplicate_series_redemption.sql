-- Verified production and development function parity. Production applied 20261223084134.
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
begin
 if op in ('summary','start','redeem','portal') then
   who:=giftale_v2.resolve_login(who);
   if who is null or not giftale_v2.owner_linked(who) or not exists(select from public.giftale_v2_saves where user_id=who)
      then raise exception 'link_and_save_required'; end if;
   perform pg_advisory_xact_lock(hashtextextended(who::text,65438));
 end if;
 if op='summary' then
   select max(q0.period_end) into expires from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id
     where a0.owner=who and not a0.blocked and not q0.revoked and q0.period_start<=now() and q0.period_end>now();
   return jsonb_build_object('active_until',expires,'tickets',(select count(*) from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and not a0.blocked and q0.redeemed_series is null),
       'owned',(select coalesce(jsonb_agg(distinct q0.redeemed_series),'[]') from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and q0.redeemed_series is not null),
       'managed',exists(select 1 from giftale_v2.membership_checkout where owner=who and subscription_id is not null and not closed and not blocked));
 elsif op='start' then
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
   if request_id is not null then
      select q0.* into q from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id
       where a0.owner=who and q0.redemption_request=request_id;
      if found then
        if q.redeemed_series<>series then raise exception 'request_conflict';end if;
        return jsonb_build_object('ok',true,'series',series);
      end if;
   end if;
   if exists(select from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and q0.redeemed_series=series)
      or exists(select from giftale_v2.checkout_orders where owner=who and product_id=series and status='paid') then raise exception 'already_owned';end if;
   select jsonb_object_agg(key,1) into grants from giftale_v2.checkout_products p cross join lateral jsonb_each_text(p.wardrobe_parts) where p.id=series and p.kind='bundle';
   if grants is null or grants='{}'::jsonb then raise exception 'missing_series_parts';end if;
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
end $function$

;
REVOKE ALL ON FUNCTION giftale_v2.membership_action(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION giftale_v2.membership_action(text,uuid,jsonb) TO service_role;
