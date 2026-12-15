-- Admin only. Execute separately in the intended environment; never expose as client RPC.
with funnel as (
 select source,stage_rank,last_stage,last_seen from public.giftale_funnel
), retention as (
 select (payload->'playStats'->>'firstPlayedAt')::timestamptz at time zone 'Asia/Tokyo' as first_at,
 payload->'playStats'->'days' as days
 from public.giftale_saves
 where (payload->'playStats'->>'firstPlayedAt') ~ '^\d{4}-\d{2}-\d{2}T'
), cohort as (
 select n,count(*) filter(where first_at::date+n <= (now() at time zone 'Asia/Tokyo')::date-1) eligible,
 count(*) filter(where first_at::date+n <= (now() at time zone 'Asia/Tokyo')::date-1 and days ? ((first_at::date+n)::text)) returned
 from retention cross join (values(1),(7),(30)) d(n) group by n
)
select jsonb_build_object(
 'generated_at',now(),
 'source_funnel',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select source,count(*) consented,count(*) filter(where stage_rank>=2) selection,count(*) filter(where stage_rank>=3) draw_reached,count(*) filter(where stage_rank>=4) tutorial_reached,count(*) filter(where stage_rank>=5) tutorial_completed from funnel group by source) x),
 'inactive_last_stage',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select last_stage,count(*) accounts from funnel where last_seen<now()-interval '30 minutes' group by last_stage order by accounts desc) x),
 'retention',(select jsonb_agg(to_jsonb(cohort)||jsonb_build_object('pct',round(100.0*returned/nullif(eligible,0),1)) order by n) from cohort)
) as report;
