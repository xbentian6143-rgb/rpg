-- Operator-only read queries. In production, exclude rows classified as developer
-- in giftale_ops.analytics_account_classification before reporting.
-- Stage events count consented identified accounts, not all page impressions.
select stage,count(*) as accounts
from public.giftale_funnel f cross join lateral unnest(f.stages_seen) stage
group by stage order by accounts desc,stage;
select source,coalesce(referrer_host,'(unknown / not supplied)') as referrer_site,count(*) as accounts
from public.giftale_funnel
group by source,referrer_host order by accounts desc,source,referrer_site;
-- New fully measured save cohorts, by JST calendar days. D1/D3/D7 use only mature cohorts.
with visits as (
 select (nullif(payload->'playStats'->>'firstPlayedAt','')::timestamptz at time zone 'Asia/Tokyo')::date as cohort,
        payload->'playStats'->'visitDaysV1' as days
 from public.giftale_saves
 where jsonb_typeof(payload->'playStats'->'visitDaysV1')='object'
), new_cohorts as (
 select * from visits where days ? cohort::text
)
select offset_day,
 count(*) filter(where cohort+offset_day < (now() at time zone 'Asia/Tokyo')::date) as eligible,
 count(*) filter(where cohort+offset_day < (now() at time zone 'Asia/Tokyo')::date and days ? (cohort+offset_day)::text) as returned
from new_cohorts cross join (values(1),(3),(7)) as x(offset_day)
group by offset_day order by offset_day;
