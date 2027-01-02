-- LOCAL ONLY. Source baseline: renewal/newyear-20270101/migration.sql at 06ebc26.
-- Never replace existing Web functions from this file; read-only synthetic rehearsal.
CREATE OR REPLACE FUNCTION giftale_ios_launch_rehearsal.web_counts_baseline(who uuid)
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

CREATE OR REPLACE FUNCTION giftale_ios_launch_rehearsal.shared_counts_candidate(who uuid)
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
   union all select k.key,k.value::bigint from giftale_ios_launch_rehearsal.grants g cross join lateral jsonb_each_text(g.parts) k where g.owner=who and not g.revoked and g.environment='Production'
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
-- Return permanent theme ownership from all current paths. Active subscription
-- access is separate from permanent ownership and remains unchanged.
create function giftale_ios_launch_rehearsal.permanent_theme_candidate(who uuid,wanted_sku text)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from giftale_v2.checkout_orders o where o.owner=who and o.status='paid' and o.product_id=wanted_sku)
 or exists(select 1 from giftale_v2.notice_ticket t where t.owner=who and t.redeemed_series=wanted_sku)
 or exists(select 1 from giftale_v2.membership_period q join giftale_v2.membership_checkout a on a.id=q.checkout_id where a.owner=who and not q.revoked and q.redeemed_series=wanted_sku)
 or exists(select 1 from giftale_v2.newyear_redemption r join giftale_v2.checkout_orders o on o.id=r.order_id where o.owner=who and o.status='paid' and r.series=wanted_sku)
 or exists(select 1 from giftale_ios_launch_rehearsal.grants g join giftale_ios_launch_rehearsal.products p on p.sku=g.sku where g.owner=who and g.environment='Production' and not g.revoked and p.kind='nonConsumable' and g.sku=wanted_sku)
$$;
revoke all on function giftale_ios_launch_rehearsal.web_counts_baseline(uuid),giftale_ios_launch_rehearsal.shared_counts_candidate(uuid),giftale_ios_launch_rehearsal.permanent_theme_candidate(uuid,text) from public,anon,authenticated;
grant execute on function giftale_ios_launch_rehearsal.web_counts_baseline(uuid),giftale_ios_launch_rehearsal.shared_counts_candidate(uuid),giftale_ios_launch_rehearsal.permanent_theme_candidate(uuid,text) to service_role;
