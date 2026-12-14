-- Giftale v150: administrator-only read-only analysis in Supabase SQL Editor.
-- Do not expose this query as an RPC or client-side endpoint. No emails or user IDs returned.
-- All figures reflect latest synchronized saves, including development/test users.
-- Account-level runs begin at v150; historical character counters are not substituted.
with saves as (
 select payload, payload->'characters'->(payload->>'activeCharacterId')->'progress' as p
 from public.giftale_saves
), players as (
 select *, payload->'playStats' as ps, payload->'analyticsV1' as a,
 case when (payload->'playStats'->>'firstPlayedAt') ~ '^\d{4}-\d{2}-\d{2}' then ((payload->'playStats'->>'firstPlayedAt')::timestamptz at time zone 'Asia/Tokyo')::date end as start_day
 from saves where jsonb_typeof(p)='object'
), owners as (
 select 'player' role,p ch from players
 union all select 'companion',p->'companion' from players where jsonb_typeof(p->'companion')='object'
 union all select 'companion',c from players cross join lateral jsonb_array_elements(case when jsonb_typeof(p->'extraCompanions')='array' then p->'extraCompanions' else '[]'::jsonb end) c
), usage as (
 select role,k core,sum(case when jsonb_typeof(v->'casts')='number' then (v->>'casts')::numeric else 0 end) casts,
 sum(case when jsonb_typeof(v->'damage')='number' then (v->>'damage')::numeric else 0 end) damage,
 sum(case when jsonb_typeof(v->'mp')='number' then (v->>'mp')::numeric else 0 end) mp
 from owners cross join lateral jsonb_each(case when jsonb_typeof(ch->'achievementStats'->'styleV1'->'byCore')='object' then ch->'achievementStats'->'styleV1'->'byCore' else '{}'::jsonb end) e(k,v)
 group by role,k
), rates as (
 select *,round(100*casts/nullif(sum(casts) over(partition by role),0),1) pct from usage
), runs as (
 select k dungeon,sum(coalesce((v->>'attempts')::numeric,0)) attempts,sum(coalesce((v->>'clears')::numeric,0)) clears,sum(coalesce((v->>'defeats')::numeric,0)) defeats,sum(coalesce((v->>'retreats')::numeric,0)) retreats
 from players cross join lateral jsonb_each(case when jsonb_typeof(a->'runs')='object' then a->'runs' else '{}'::jsonb end) e(k,v) group by k
), chapters as (
 select n chapter,count(*) filter(where jsonb_typeof(p->'records'->id)='object' and coalesce(p->'records'->id->>'debug','false')<>'true') cleared
 from players cross join (values(1,'flame-ruins'),(2,'demon-castle'),(3,'union-sanctuary'),(4,'forgotten-palace'),(5,'world-tree')) x(n,id) group by n
), levels as (
 select case when jsonb_typeof(p->'level')='number' then (p->>'level')::int end level,count(*) players from players group by 1
)
select jsonb_build_object(
 'generated_at',now(),'environment','development',
 'release_errors',coalesce((select jsonb_object_agg(k,n) from (select k,sum((v #>> '{}')::numeric) n from players cross join lateral jsonb_each(case when jsonb_typeof(payload->'releaseFeedbackV1'->'errors')='object' then payload->'releaseFeedbackV1'->'errors' else '{}'::jsonb end) e(k,v) where k in ('script','promise','cloud','resume') and jsonb_typeof(v)='number' group by k) x),'{}'::jsonb),
 'feedback',coalesce((select jsonb_agg(jsonb_build_object('kind',r->>'kind','message',left(r->>'message',1000),'at',r->>'at','context',jsonb_build_object('screen',r->'context'->>'screen','level',r->'context'->>'level','version',r->'context'->>'version','online',r->'context'->>'online')) order by r->>'at' desc) from players cross join lateral jsonb_array_elements(case when jsonb_typeof(payload->'releaseFeedbackV1'->'reports')='array' then payload->'releaseFeedbackV1'->'reports' else '[]'::jsonb end) r),'[]'::jsonb),
 'overview',(select jsonb_build_object('saved_accounts',count(*),'play_tracking_accounts',count(ps),'v150_tracking_accounts',count(a),'tutorial_completed',count(*) filter(where p->>'giftaleIntro'='done'),'mean_visible_minutes',round(avg(case when jsonb_typeof(ps->'activeSeconds')='number' then (ps->>'activeSeconds')::numeric/60 end),1),'d1_eligible',count(*) filter(where start_day<(now() at time zone 'Asia/Tokyo')::date),'d1_returned',count(*) filter(where start_day<(now() at time zone 'Asia/Tokyo')::date and ps->'days' ? ((start_day+1)::text))) from players),
 'chapter_clears',coalesce((select jsonb_agg(to_jsonb(chapters) order by chapter) from chapters),'[]'::jsonb),
 'levels',coalesce((select jsonb_agg(to_jsonb(levels) order by level) from levels),'[]'::jsonb),
 'magic_usage',coalesce((select jsonb_agg(to_jsonb(rates) order by role,casts desc) from rates),'[]'::jsonb),
 'v150_onboarding',(select jsonb_build_object('draw_recorded',count(*) filter(where a->'milestones' ? 'draw'),'tutorial_complete_recorded',count(*) filter(where a->'milestones' ? 'tutorialComplete'),'tutorial_starts',coalesce(sum((a->'tutorial'->>'tutorialStart')::numeric),0),'tutorial_losses',coalesce(sum((a->'tutorial'->>'tutorialLoss')::numeric),0)) from players),
 'v150_screens',coalesce((select jsonb_object_agg(k,n) from (select k,sum((v #>> '{}')::numeric) n from players cross join lateral jsonb_each(case when jsonb_typeof(a->'screens')='object' then a->'screens' else '{}'::jsonb end) e(k,v) where jsonb_typeof(v)='number' group by k) x),'{}'::jsonb),
 'daily_active_accounts',coalesce((select jsonb_object_agg(k,n) from (select k,count(*) n from players cross join lateral jsonb_each(case when jsonb_typeof(ps->'days')='object' then ps->'days' else '{}'::jsonb end) e(k,v) where v='true'::jsonb and k >= ((now() at time zone 'Asia/Tokyo')::date-29)::text group by k) x),'{}'::jsonb),
 'v150_dungeons',coalesce((select jsonb_agg(to_jsonb(runs)||jsonb_build_object('clear_pct',round(100*clears/nullif(clears+defeats+retreats,0),1)) order by dungeon) from runs),'[]'::jsonb)
 ) as report;