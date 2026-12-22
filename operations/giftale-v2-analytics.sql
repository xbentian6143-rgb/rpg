-- Read-only, aggregate-only release report. Use giftale-prod for external analysis.
-- Add all confirmed developer/test user SHA-256 hashes to exclusion before reporting.
-- No personal save JSON or account IDs are emitted. Never mix old beta tables.
with
params as (select (now() at time zone 'Asia/Tokyo')::date as jst_today),
excluded(hash) as (values
 ('408a500ccbec161ea49fd492e66a0c1713135283712ebc80611adef5486b50e0'),
 ('47dfaec2eff20b193656f0f066af5dcc2aa4ff51b0e9d2a6e748a9d703255221')
 -- Append additional confirmed test accounts here as hashes; never infer from level.
),
users as (
 select user_id from public.giftale_v2_saves union select user_id from public.giftale_v2_funnel
),
external as (
 select user_id from users u where not exists(select 1 from excluded e
    where e.hash=encode(sha256(convert_to(u.user_id::text,'UTF8')),'hex'))
),
base as (
 select x.user_id, f.first_seen,f.last_seen,f.source,f.referrer_host,f.stages_seen,f.last_stage,
   s.payload, s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress' as progress,
   case when jsonb_typeof(s.payload#>'{playStats,visitDaysV1}')='object' then s.payload#>'{playStats,visitDaysV1}' else '{}' end visits
 from external x left join public.giftale_v2_funnel f using(user_id)
 left join public.giftale_v2_saves s using(user_id)
),
daily as (
 select day::date as jst_day,
   count(*) filter(where (b.first_seen at time zone 'Asia/Tokyo')::date=day::date) as observed_new,
   count(*) filter(where b.visits ? (day::date::text)) as recorded_active
 from params cross join lateral generate_series(jst_today-14,jst_today-1,interval '1 day') day
 left join base b on true group by day order by day
),
retention as (
 select n.days,
  count(*) filter(where (b.first_seen at time zone 'Asia/Tokyo')::date+n.days<jst_today) as denominator,
  count(*) filter(where (b.first_seen at time zone 'Asia/Tokyo')::date+n.days<jst_today
    and b.visits ? (((b.first_seen at time zone 'Asia/Tokyo')::date+n.days)::text)) as recorded_return
 from params cross join (values(1),(3),(7)) n(days) left join base b on true group by n.days
),
levels as (
 select case when progress->>'level' ~ '^[0-9]{1,4}$' then (progress->>'level')::int end as level,
  count(*) accounts from base where payload is not null group by 1 order by 1
),
sources as (
 select coalesce(source,'unknown') as source,coalesce(referrer_host,'unknown') as referrer_host,count(*) accounts
 from base group by 1,2 order by accounts desc
),
stages as (
 select stage,count(*) accounts from base cross join lateral unnest(stages_seen) stage group by stage order by accounts desc
),
last_stages as (
 select coalesce(last_stage,'unknown') stage,count(*) accounts from base group by 1 order by accounts desc
),
runs as (
 select e.key as dungeon_id,e.value as counts from base
 cross join lateral jsonb_each(case when jsonb_typeof(payload#>'{analyticsV1,runs}')='object' then payload#>'{analyticsV1,runs}' else '{}' end) e
 where e.key ~ '^[a-z0-9-]{1,64}$'
),
dungeons as (
 select dungeon_id,
  sum(case when counts->>'attempts' ~ '^[0-9]{1,9}$' then (counts->>'attempts')::bigint else 0 end) attempts,
  sum(case when counts->>'clears' ~ '^[0-9]{1,9}$' then (counts->>'clears')::bigint else 0 end) clears,
  sum(case when counts->>'defeats' ~ '^[0-9]{1,9}$' then (counts->>'defeats')::bigint else 0 end) defeats,
  sum(case when counts->>'retreats' ~ '^[0-9]{1,9}$' then (counts->>'retreats')::bigint else 0 end) retreats
 from runs group by dungeon_id order by attempts desc
)
select jsonb_build_object(
 'edition','v2','jst_through',(select jst_today-1 from params),
 'external_accounts_with_funnel_or_save',(select count(*) from base),
 'missing_funnel',(select count(*) from base where first_seen is null),
 'missing_visit_records',(select count(*) from base where visits='{}'),
 'excluded_accounts_remaining',(select count(*) from external x join excluded e on e.hash=encode(sha256(convert_to(x.user_id::text,'UTF8')),'hex')),
 'daily_14d',(select coalesce(jsonb_agg(to_jsonb(daily)),'[]') from daily),
 'retention_observed',(select coalesce(jsonb_agg(to_jsonb(retention)),'[]') from retention),
 'current_level_distribution',(select coalesce(jsonb_agg(to_jsonb(levels)),'[]') from levels),
 'lifetime_sources',(select coalesce(jsonb_agg(to_jsonb(sources)),'[]') from sources),
 'lifetime_stages',(select coalesce(jsonb_agg(to_jsonb(stages)),'[]') from stages),
 'latest_stage_snapshot',(select coalesce(jsonb_agg(to_jsonb(last_stages)),'[]') from last_stages),
 'lifetime_dungeon_counts',(select coalesce(jsonb_agg(to_jsonb(dungeons)),'[]') from dungeons)
) as report;
