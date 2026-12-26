-- Read only. Before reporting, apply ALL known developer, beta, verification,
-- abnormal acquisition and reroll exclusions to eligible (AGENTS.md + operating rules).
-- Counts reflect successfully synced existing saves, not GA4 or all visits.
with eligible as (
 select s.user_id,s.payload
 from public.giftale_v2_saves s
 where encode(sha256(convert_to(s.user_id::text,'UTF8')),'hex') not in (
 '408a500ccbec161ea49fd492e66a0c1713135283712ebc80611adef5486b50e0',
 '47dfaec2eff20b193656f0f066af5dcc2aa4ff51b0e9d2a6e748a9d703255221')
 and not exists(select 1 from giftale_ops.analytics_account_classification c where c.user_id=s.user_id and c.account_type='developer')
 -- Apply additional known exclusion IDs here before external-player analysis.
), events as (
 select s.user_id,e,
 case when pg_input_is_valid(e->>'at','timestamp with time zone') then (e->>'at')::timestamptz end as at
 from eligible s
 cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload#>'{analyticsV1,monetizationV1,events}')='array' then s.payload#>'{analyticsV1,monetizationV1,events}' else '[]'::jsonb end) e
), recent as (
 select * from events where at>=now()-interval '3 hours' and at<=now()
)
select e->>'event' as event,e->>'product' as product,e->>'series' as series,e->>'topic' as topic,e->>'source' as source,
 case when e->>'level'~'^[0-9]{1,6}$' then case when (e->>'level')::int>=20 then '20+' when (e->>'level')::int>=10 then '10-19' else '1-9' end else 'unknown' end as level_band,
 count(*) as actions,count(distinct user_id) as accounts
from recent group by 1,2,3,4,5,6 order by 1,2,3,4,5,6;
-- For real payments, join shop_checkout_redirect e.order to checkout_orders.id
-- AND user_id=checkout_orders.owner; count distinct paid orders, NOT return clicks.
-- Use Stripe live confirmed payment success by time, separating refunded/expired/failed.
-- For membership join, confirm distinct initial paid invoice in membership_period
-- joined membership_checkout, not renewals; attribute from the SAME owner and
-- closest preceding pass_checkout_redirect / pass_join_click in the same purchase flow.
-- Where a membership checkout cannot be linked unambiguously, mark source unknown.
-- Derive ordered user-level funnels with timestamps; do not treat event counts as cohort conversion.
-- Ranking transition means same-tab within ten minutes of viewing another party.
-- Default try view is automatic; explicit try action is mode or color selection.
-- Log capped at 256 events/account/30 days. Report drop counters and late-sync limitations.
