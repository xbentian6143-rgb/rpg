-- Promotional ticket notices are separate from billing and saves. One row = one ticket.
create table if not exists giftale_v2.notice_ticket(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null,
 grant_key text not null,
 title text not null,
 body text not null,
 published_at timestamptz not null default now(),
 expires_at timestamptz,
 active boolean not null default true,
 read_at timestamptz,
 claimed_at timestamptz,
 redeemed_at timestamptz,
 redeemed_series text,
 redemption_request uuid,
 redeemed_grants jsonb,
 unique(owner,grant_key),
 unique(owner,redemption_request),
 check(expires_at is null or expires_at>published_at),
 check(redeemed_at is null or (claimed_at is not null and redeemed_series is not null and redemption_request is not null and redeemed_grants is not null))
);
alter table giftale_v2.notice_ticket enable row level security;
revoke all on giftale_v2.notice_ticket from public,anon,authenticated;
create index if not exists notice_ticket_owner_queue on giftale_v2.notice_ticket(owner,claimed_at,id);
-- Only server-created rows can grant value. No issue/grant operation is exposed.
create or replace function giftale_v2.notice_ticket_api(op text, notice_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $nt$
declare me uuid; n giftale_v2.notice_ticket%rowtype;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 me:=giftale_v2.current_owner();
 if me is null then raise exception 'authentication_required'; end if;
 if op='list' then
   return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'body',t.body,'category','event','published_at',t.published_at,'read',t.read_at is not null,'claimed',t.claimed_at is not null,'gift','衣装シリーズ交換チケット ×1','gift_id','notice-ticket','reward_kind','series_ticket') order by t.published_at desc,t.id) from giftale_v2.notice_ticket t where t.owner=me and t.published_at<=now() and ((t.active and (t.expires_at is null or t.expires_at>now())) or t.claimed_at is not null)),'[]'::jsonb);
 elsif op='summary' then
   return jsonb_build_object('unread',(select count(*) from giftale_v2.notice_ticket t where t.owner=me and t.active and t.published_at<=now() and (t.expires_at is null or t.expires_at>now()) and t.read_at is null),
     'unclaimed',(select count(*) from giftale_v2.notice_ticket t where t.owner=me and t.active and t.published_at<=now() and (t.expires_at is null or t.expires_at>now()) and t.claimed_at is null),
     'attention',(select count(*) from giftale_v2.notice_ticket t where t.owner=me and t.active and t.published_at<=now() and (t.expires_at is null or t.expires_at>now()) and (t.read_at is null or t.claimed_at is null)));
 elsif op in ('read','claim') then
   perform pg_advisory_xact_lock(hashtextextended(me::text,65438));
   select * into n from giftale_v2.notice_ticket t where t.id=notice_id and t.owner=me and t.published_at<=now() and ((t.active and (t.expires_at is null or t.expires_at>now())) or t.claimed_at is not null) for update;
   if not found then raise exception 'notice_not_found'; end if;
   if op='claim' then
     update giftale_v2.notice_ticket t set claimed_at=coalesce(t.claimed_at,now()), read_at=coalesce(t.read_at,now()) where t.id=n.id returning * into n;
   else
     update giftale_v2.notice_ticket t set read_at=coalesce(t.read_at,now()) where t.id=n.id returning * into n;
   end if;
   return jsonb_build_object('ok',true,'claimed',n.claimed_at is not null,'claimed_at',n.claimed_at);
 end if;
 raise exception 'invalid_operation';
end $nt$;
revoke all on function giftale_v2.notice_ticket_api(text,uuid) from public,anon,authenticated;
grant execute on function giftale_v2.notice_ticket_api(text,uuid) to authenticated;
-- Public RPC is invoker-only: the private implementation enforces owner scope.
create or replace function public.giftale_notice_ticket(op text, notice_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $rpc$ select giftale_v2.notice_ticket_api(op,notice_id) $rpc$;
revoke all on function public.giftale_notice_ticket(text,uuid) from public,anon,authenticated;
grant execute on function public.giftale_notice_ticket(text,uuid) to authenticated;

-- Refuse to overwrite changed billing/count functions.
do $check$
declare a text:=pg_get_functiondef('giftale_v2.membership_action(text,uuid,jsonb)'::regprocedure); w text:=pg_get_functiondef('giftale_v2.wardrobe_counts(uuid)'::regprocedure);
begin
if a not like '%giftale_v2.notice_ticket%' then
 if a <> $oldm$CREATE OR REPLACE FUNCTION giftale_v2.membership_action(op text, who uuid, arg jsonb)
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
$oldm$ then raise exception 'membership_action_baseline_changed';end if;
 execute $m$CREATE OR REPLACE FUNCTION giftale_v2.membership_action(op text, who uuid, arg jsonb)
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
   return jsonb_build_object('active_until',expires,'tickets',(select count(*) from giftale_v2.membership_period q0 join giftale_v2.membership_checkout a0 on a0.id=q0.checkout_id where a0.owner=who and not q0.revoked and not a0.blocked and q0.redeemed_series is null)+(select count(*) from giftale_v2.notice_ticket t where t.owner=who and t.claimed_at is not null and t.redeemed_at is null),
       'notice_tickets',(select count(*) from giftale_v2.notice_ticket t where t.owner=who and t.claimed_at is not null and t.redeemed_at is null),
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
      select t.* into gift from giftale_v2.notice_ticket t where t.owner=who and t.redemption_request=request_id;
      if found then
        if gift.redeemed_series<>series then raise exception 'request_conflict';end if;
        return jsonb_build_object('ok',true,'series',series);
      end if;
   end if;
   -- Consume claimed promotional tickets first. They never create Stripe periods or pass access.
   select t.* into gift from giftale_v2.notice_ticket t where t.owner=who and t.claimed_at is not null and t.redeemed_at is null order by t.claimed_at,t.id limit 1 for update;
   if found then
     if request_id is null then raise exception 'request_id_required';end if;
     select jsonb_object_agg(key,1) into grants from giftale_v2.checkout_products p cross join lateral jsonb_each_text(p.wardrobe_parts) where p.id=series and p.kind='bundle' and p.enabled;
     if grants is null or grants='{}'::jsonb then raise exception 'missing_series_parts';end if;
     update giftale_v2.notice_ticket set redeemed_series=series,redeemed_at=now(),redemption_request=request_id,redeemed_grants=grants where id=gift.id;
     return jsonb_build_object('ok',true,'series',series);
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
end $function$;$m$;
end if;
if w not like '%giftale_v2.notice_ticket%' then
 if w = $oldw1$CREATE OR REPLACE FUNCTION giftale_v2.wardrobe_counts(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with legacy as (
   select distinct coalesce(k.key,regexp_replace(o.product_id,'-legColor$','-shoeColor')) id
   from giftale_v2.checkout_orders o join giftale_v2.checkout_products p on p.id=o.product_id
   left join lateral jsonb_each_text(p.wardrobe_parts) k on true
   where o.owner=who and o.status='paid' and o.wardrobe_grants is null and p.kind<>'theme'
 ), grants as (
   select id,1::bigint n from legacy
   union all select k.key,k.value::bigint from giftale_v2.checkout_orders o cross join lateral jsonb_each_text(o.wardrobe_grants) k where o.owner=who and o.status='paid'
   union all select k.key,k.value::bigint from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id cross join lateral jsonb_each_text(q.redeemed_grants) k where a.owner=who and not q.revoked
 ), stock as (select id,sum(n) count from grants group by id)
 select coalesce(jsonb_object_agg(id,count),'{}'::jsonb) from stock
$function$
$oldw1$ then execute $w1$CREATE OR REPLACE FUNCTION giftale_v2.wardrobe_counts(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with legacy as (
   select distinct coalesce(k.key,regexp_replace(o.product_id,'-legColor$','-shoeColor')) id
   from giftale_v2.checkout_orders o join giftale_v2.checkout_products p on p.id=o.product_id
   left join lateral jsonb_each_text(p.wardrobe_parts) k on true
   where o.owner=who and o.status='paid' and o.wardrobe_grants is null and p.kind<>'theme'
 ), grants as (
   select id,1::bigint n from legacy
   union all select k.key,k.value::bigint from giftale_v2.checkout_orders o cross join lateral jsonb_each_text(o.wardrobe_grants) k where o.owner=who and o.status='paid'
   union all select k.key,k.value::bigint from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id cross join lateral jsonb_each_text(q.redeemed_grants) k where a.owner=who and not q.revoked
   union all select k.key,k.value::bigint from giftale_v2.notice_ticket t cross join lateral jsonb_each_text(t.redeemed_grants) k where t.owner=who and t.redeemed_at is not null
 ), stock as (select id,sum(n) count from grants group by id)
 select coalesce(jsonb_object_agg(id,count),'{}'::jsonb) from stock
$function$;$w1$;
 elsif w = $oldw2$CREATE OR REPLACE FUNCTION giftale_v2.wardrobe_counts(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with legacy as (
   select distinct coalesce(k.key,regexp_replace(o.product_id,'-legColor$','-shoeColor')) id
   from giftale_v2.checkout_orders o join giftale_v2.checkout_products p on p.id=o.product_id
   left join lateral jsonb_each_text(p.wardrobe_parts) k on true
   where o.owner=who and o.status='paid' and o.wardrobe_grants is null and p.kind<>'theme'
 ), grants as (
   select id,1::bigint n from legacy
   union all select k.key,k.value::bigint from giftale_v2.checkout_orders o cross join lateral jsonb_each_text(o.wardrobe_grants) k where o.owner=who and o.status='paid'
   union all select k.key,k.value::bigint from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id cross join lateral jsonb_each_text(q.redeemed_grants) k where a.owner=who and not q.revoked
 ), paid_stock as (select id,sum(n) count from grants group by id),
 developer_stock as (
   select distinct k.key id,4::bigint count
   from giftale_v2.checkout_products p cross join lateral jsonb_each_text(p.wardrobe_parts) k
   where p.enabled and p.kind<>'theme'
     and exists(select 1 from auth.users u where u.id=who and u.raw_app_meta_data->>'giftale_developer'='true')
 ), stock as (
   select id,max(count) count from (select * from paid_stock union all select * from developer_stock) all_stock group by id
 )
 select coalesce(jsonb_object_agg(id,count),'{}'::jsonb) from stock
$function$
$oldw2$ then execute $w2$CREATE OR REPLACE FUNCTION giftale_v2.wardrobe_counts(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with legacy as (
   select distinct coalesce(k.key,regexp_replace(o.product_id,'-legColor$','-shoeColor')) id
   from giftale_v2.checkout_orders o join giftale_v2.checkout_products p on p.id=o.product_id
   left join lateral jsonb_each_text(p.wardrobe_parts) k on true
   where o.owner=who and o.status='paid' and o.wardrobe_grants is null and p.kind<>'theme'
 ), grants as (
   select id,1::bigint n from legacy
   union all select k.key,k.value::bigint from giftale_v2.checkout_orders o cross join lateral jsonb_each_text(o.wardrobe_grants) k where o.owner=who and o.status='paid'
   union all select k.key,k.value::bigint from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id cross join lateral jsonb_each_text(q.redeemed_grants) k where a.owner=who and not q.revoked
   union all select k.key,k.value::bigint from giftale_v2.notice_ticket t cross join lateral jsonb_each_text(t.redeemed_grants) k where t.owner=who and t.redeemed_at is not null
 ), paid_stock as (select id,sum(n) count from grants group by id),
 developer_stock as (
   select distinct k.key id,4::bigint count
   from giftale_v2.checkout_products p cross join lateral jsonb_each_text(p.wardrobe_parts) k
   where p.enabled and p.kind<>'theme'
     and exists(select 1 from auth.users u where u.id=who and u.raw_app_meta_data->>'giftale_developer'='true')
 ), stock as (
   select id,max(count) count from (select * from paid_stock union all select * from developer_stock) all_stock group by id
 )
 select coalesce(jsonb_object_agg(id,count),'{}'::jsonb) from stock
$function$;$w2$;
 else raise exception 'wardrobe_counts_baseline_changed';end if;
end if;
end $check$;

