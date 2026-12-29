-- Giftale: asynchronous, revision-aware guild ranking. No writes to saves,
-- purchases, auth, inventory, play sessions or coop. No trigger on save writes.
-- Preserve the original cache until a complete first scan has succeeded.
do $$
begin
 if md5(pg_get_functiondef('giftale_guild_private.ranking()'::regprocedure)) not in ('c6a84e33cc3d47507f8699a664be72fd','7b2a10aae06ed05db04820361cb36c8d') then
  raise exception 'Ranking baseline changed; review current definition before promotion';
 end if;
end $$;
create table giftale_guild_private.rank_projection_v2(
 user_id uuid primary key,
 revision bigint not null,
 source_updated_at timestamptz not null,
 character_id text,
 summary jsonb,
 points bigint not null default 0
);
create table giftale_guild_private.rank_published_v2(
 user_id uuid primary key,
 character_id text,
 rival_key text not null unique,
 points bigint not null,
 position bigint not null,
 summary jsonb not null
);
create index rank_published_v2_order on giftale_guild_private.rank_published_v2(points desc,user_id);
create table giftale_guild_private.rank_refresh_v2(
 singleton boolean primary key default true check(singleton),
 cursor_user uuid,
 cycle_started_at timestamptz not null default now(),
 last_step_at timestamptz,
 last_published_at timestamptz,
 last_step_rows int not null default 0,
 last_step_changed int not null default 0,
 cycle_scanned bigint not null default 0,
 total_published bigint not null default 0,
 publish_count bigint not null default 0
);
insert into giftale_guild_private.rank_refresh_v2(singleton) values(true);
alter table giftale_guild_private.rank_projection_v2 enable row level security;
alter table giftale_guild_private.rank_published_v2 enable row level security;
alter table giftale_guild_private.rank_refresh_v2 enable row level security;
revoke all on giftale_guild_private.rank_projection_v2,giftale_guild_private.rank_published_v2,giftale_guild_private.rank_refresh_v2 from public,anon,authenticated;
create function giftale_guild_private.rival_key_v2(u uuid) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to('giftale-spar-v1:'||u::text,'UTF8')),'hex')
$$;
-- The same original score and public fields. A single pass over records, no
-- generated floor list, and no repeated detoasting of the save payload.
create function giftale_guild_private.project_rank_v2(p jsonb) returns jsonb
language sql immutable set search_path='' as $$
 with source as (
 select case when jsonb_typeof(p->'level')='number' then least(100000,greatest(0,trunc((p->>'level')::numeric)))::int else 0 end as level
 where jsonb_typeof(p)='object'
 ), records as (
 select e.key k,
 e.value='true'::jsonb or case when jsonb_typeof(e.value->'count')='number' then (e.value->>'count')::numeric>=1 else false end as cleared,
 case when jsonb_typeof(e.value->'count')='number' then greatest(0,least(1000000,trunc((e.value->>'count')::numeric))-1)::bigint else 0 end as repeats
 from jsonb_each(case when jsonb_typeof(p->'records')='object' then p->'records' else '{}'::jsonb end) e
 ), classified as (
 select *,
 k=any(array['grass-cave','pack-forest','flame-ruins','deep-sea-temple','sky-tower','demon-castle','twin-fort','phantom-maze','union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree']) as story,
 k=any(array['raid-fire','raid-water','raid-wind','raid-earth','raid-thunder']) as raid,
 k ~ '^tower-solo-(00[369]|0[1-9][0369]|100)$' as solo,
 k ~ '^tower-party-(00[369]|0[1-9][0369]|100)$' as party
 from records
 ), tally as (
 select count(*) filter(where story and cleared)::int as story,count(*) filter(where raid and cleared)::int as raid,
 coalesce(max(case when solo and cleared then right(k,3)::int end),0) as solo,
 coalesce(max(case when party and cleared then right(k,3)::int end),0) as party,
 coalesce(sum(repeats) filter(where story),0)::bigint as repeat_story,
 coalesce(sum(repeats) filter(where solo),0)::bigint as repeat_solo,
 coalesce(sum(repeats) filter(where party),0)::bigint as repeat_party,
 coalesce(sum(repeats) filter(where raid),0)::bigint as repeat_raid
 from classified
 ), totals as (
 select *, (repeat_story+repeat_solo+repeat_party)*10+repeat_raid*50 as repeat_points from source cross join tally
 )
 select jsonb_build_object(
 'points',story*100+raid*500+(solo+party)*30+level*20+repeat_points,
 'level',level,'story',story,'raid',raid,'solo',solo,'party',party,
 'repeatStory',repeat_story,'repeatSolo',repeat_solo,'repeatParty',repeat_party,'repeatRaid',repeat_raid,'repeatPoints',repeat_points,
 'name',coalesce(nullif(left(p->>'avatarName',6),''),'冒険者'),
 'guildName',coalesce(nullif(left(btrim(regexp_replace(coalesce(p->>'guildName',''),'[[:cntrl:]]','','g')),16),''),coalesce(nullif(left(p->>'avatarName',6),''),'冒険者')||'の旅団'),
 'members',jsonb_build_array(jsonb_build_object('name',coalesce(nullif(left(p->>'avatarName',6),''),'冒険者'),'level',level,'appearance',giftale_guild_private.avatar(p->'avatarAppearance'),'title',left(coalesce(p->>'titleEquipped',''),100))) ||
 coalesce((select jsonb_agg(jsonb_build_object('name',coalesce(nullif(left(m->>'name',20),''),'仲間'),'level',level,'appearance',giftale_guild_private.avatar(m->'appearance'),'title',left(coalesce(m->>'titleEquipped',''),100)) order by ord)
 from (select value m,ordinality ord from jsonb_array_elements(jsonb_build_array(p->'companion')||case when jsonb_typeof(p->'extraCompanions')='array' then p->'extraCompanions' else '[]'::jsonb end) with ordinality where jsonb_typeof(value)='object' order by ordinality limit 2) companions),'[]'::jsonb)
 ) from totals where story+raid+solo+party>0
$$;
-- Publish only a COMPLETE pass; if an exception occurs, the transaction rolls
-- back and readers retain the last successfully published result.
create function giftale_guild_private.publish_rank_v2() returns bigint
language plpgsql security definer set search_path='' as $$
declare n bigint; t timestamptz:=clock_timestamp(); gp_join text;
begin
 delete from giftale_guild_private.rank_projection_v2 p where not exists(select 1 from public.giftale_v2_saves s where s.user_id=p.user_id);
 -- Sparring can be shipped later; the projection never depends on a client GP
 -- field. Join only the authoritative server ledger if present.
 if to_regclass('giftale_spar_live.matches') is not null then
  gp_join:='left join (select actor,actor_char,sum(gp)::bigint gp from giftale_spar_live.matches where result is not null and gp>0 group by actor,actor_char) g on p.user_id=g.actor and p.character_id=g.actor_char';
 else
  gp_join:='left join (select null::uuid actor,null::text actor_char,0::bigint gp where false) g on false';
 end if;
 execute 'with scored as (select p.user_id,p.character_id,p.summary,p.points+coalesce(g.gp,0) points,coalesce(g.gp,0) gp from giftale_guild_private.rank_projection_v2 p '||gp_join||' where p.summary is not null),
 ranked as (select *,rank() over(order by points desc) position from scored)
 insert into giftale_guild_private.rank_published_v2(user_id,character_id,rival_key,points,position,summary)
 select user_id,character_id,giftale_guild_private.rival_key_v2(user_id),points,position,summary||jsonb_build_object(''rank'',position,''points'',points,''sparringPoints'',gp) from ranked
 on conflict(user_id) do update set character_id=excluded.character_id,points=excluded.points,position=excluded.position,summary=excluded.summary
 where (rank_published_v2.character_id,rank_published_v2.points,rank_published_v2.position,rank_published_v2.summary) is distinct from (excluded.character_id,excluded.points,excluded.position,excluded.summary)';
 delete from giftale_guild_private.rank_published_v2 p where not exists(select 1 from giftale_guild_private.rank_projection_v2 q where q.user_id=p.user_id and q.summary is not null);
 select count(*) into n from giftale_guild_private.rank_published_v2;
 update giftale_guild_private.rank_refresh_v2 set last_published_at=t,total_published=n,publish_count=publish_count+1 where singleton;
 return n;
end $$;
-- Use the existing primary-key index for bounded metadata scans. The original
-- large payload is fetched ONLY when its revision or update timestamp changed.
-- Do not hold locks on save rows. Small transactions; no synchronous work on reads.
create function giftale_guild_private.refresh_rank_v2(max_rows int default 100,budget_ms int default 2000) returns jsonb
language plpgsql security definer set search_path='' as $$
declare st giftale_guild_private.rank_refresh_v2; r record; payload jsonb; s jsonb; k text; n int:=0; changed int:=0;
 started timestamptz:=clock_timestamp(); latest_revision bigint; latest_updated_at timestamptz; last_uid uuid; completed boolean:=false; result_n bigint;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('giftale-guild-rank-refresh-v2',0)) then return jsonb_build_object('busy',true); end if;
 max_rows:=least(500,greatest(1,max_rows));budget_ms:=least(5000,greatest(50,budget_ms));
 select * into strict st from giftale_guild_private.rank_refresh_v2 where singleton for update;
 last_uid:=st.cursor_user;
 -- Separate null and continuation branches so the PK range scan remains indexable.
 for r in
  select x.user_id,x.revision,x.updated_at,x.changed from (
   (select s.user_id,s.revision,s.updated_at,(p.user_id is null or p.revision<>s.revision or p.source_updated_at<>s.updated_at) changed
    from public.giftale_v2_saves s left join giftale_guild_private.rank_projection_v2 p on p.user_id=s.user_id
    where st.cursor_user is null order by s.user_id limit max_rows)
   union all
   (select s.user_id,s.revision,s.updated_at,(p.user_id is null or p.revision<>s.revision or p.source_updated_at<>s.updated_at) changed
    from public.giftale_v2_saves s left join giftale_guild_private.rank_projection_v2 p on p.user_id=s.user_id
    where st.cursor_user is not null and s.user_id>st.cursor_user order by s.user_id limit max_rows)
  ) x order by x.user_id
 loop
  if r.changed then
   -- Read the latest payload, revision and timestamp together. Never
   -- label an older payload with a newer revision or skip a concurrent saver.
   select v.payload,v.revision,v.updated_at into payload,latest_revision,latest_updated_at from public.giftale_v2_saves v where v.user_id=r.user_id;
   if found then
    k:=payload->>'activeCharacterId';
    s:=case when payload->>'edition'='giftale-v2' then giftale_guild_private.project_rank_v2(payload->'characters'->k->'progress') else null end;
    insert into giftale_guild_private.rank_projection_v2(user_id,revision,source_updated_at,character_id,summary,points)
    values(r.user_id,latest_revision,latest_updated_at,k,s,coalesce((s->>'points')::bigint,0))
    on conflict(user_id) do update set revision=excluded.revision,source_updated_at=excluded.source_updated_at,character_id=excluded.character_id,summary=excluded.summary,points=excluded.points;
    changed:=changed+1;
   end if;
  end if;
  n:=n+1;last_uid:=r.user_id;
  exit when clock_timestamp()-started>budget_ms*interval '1 millisecond';
 end loop;
 -- Existence check uses PK, not the payload; publish after reaching the end.
 if last_uid is null or not exists(select 1 from public.giftale_v2_saves where user_id>last_uid) then
  result_n:=giftale_guild_private.publish_rank_v2();completed:=true;last_uid:=null;
 end if;
 update giftale_guild_private.rank_refresh_v2 set cursor_user=last_uid,last_step_at=clock_timestamp(),last_step_rows=n,last_step_changed=changed,
 cycle_scanned=case when completed then 0 else cycle_scanned+n end,cycle_started_at=case when completed then clock_timestamp() else cycle_started_at end
 where singleton;
 return jsonb_build_object('scanned',n,'changed',changed,'published',completed,'total',result_n,'elapsed_ms',extract(epoch from clock_timestamp()-started)*1000);
end $$;
create function giftale_guild_private.read_rank_v2(viewer uuid,with_sparring boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare st giftale_guild_private.rank_refresh_v2; snapshot jsonb; stamp timestamptz; out_rows jsonb; own jsonb;
begin
 if auth.uid() is null or viewer is null or viewer is distinct from giftale_v2.current_owner() then raise exception 'authentication_required' using errcode='42501'; end if;
 select * into strict st from giftale_guild_private.rank_refresh_v2 where singleton;
 if st.last_published_at is not null then
  select coalesce(jsonb_agg(q.item order by q.points desc,q.user_id),'[]'::jsonb) into out_rows from (
   select points,user_id,summary||jsonb_build_object('isSelf',user_id=viewer)||case when with_sparring then jsonb_build_object('rivalKey',rival_key) else '{}'::jsonb end item
   from giftale_guild_private.rank_published_v2 order by points desc,user_id limit 50
  ) q;
  select summary||case when with_sparring then jsonb_build_object('rivalKey',rival_key) else '{}'::jsonb end into own from giftale_guild_private.rank_published_v2 where user_id=viewer;
  return jsonb_build_object('rows',out_rows,'self',own,'total',st.total_published,'refreshed_at',st.last_published_at);
 end if;
 -- Initial backfill (or an interrupted first scan): use the PREVIOUS successful
 -- cache without attempting refresh, even if it is many hours old.
 select rows,refreshed_at into snapshot,stamp from giftale_guild_private.cache where singleton;
 snapshot:=coalesce(snapshot,'[]'::jsonb);
 return jsonb_build_object('rows',coalesce((select jsonb_agg((x-'uid')||jsonb_build_object('isSelf',x->>'uid'=viewer::text)||case when with_sparring then jsonb_build_object('rivalKey',giftale_guild_private.rival_key_v2((x->>'uid')::uuid),'sparringPoints',0) else '{}'::jsonb end order by ord) from jsonb_array_elements(snapshot) with ordinality j(x,ord) where ord<=50),'[]'::jsonb),
 'self',(select x-'uid' from jsonb_array_elements(snapshot) x where x->>'uid'=viewer::text limit 1),'total',jsonb_array_length(snapshot),'refreshed_at',stamp);
end $$;
-- Replace ONLY the expensive existing private reader; preserve the existing
-- public RPC name, auth boundary, grants, output fields and old cache.
create or replace function giftale_guild_private.ranking()
returns jsonb language sql stable security definer set search_path='' as $$
 select giftale_guild_private.read_rank_v2(giftale_v2.current_owner(),false)
$$;
revoke all on function giftale_guild_private.rival_key_v2(uuid),giftale_guild_private.project_rank_v2(jsonb),giftale_guild_private.publish_rank_v2(),giftale_guild_private.refresh_rank_v2(int,int),giftale_guild_private.read_rank_v2(uuid,boolean) from public,anon,authenticated;
-- If the new sparring RPC already exists in development, route through the
-- indexed published ranking. In production it may be installed in a later migration.
do $$
begin
 if to_regprocedure('public.giftale_spar_live_ranking()') is not null then
  execute 'create or replace function public.giftale_spar_live_ranking() returns jsonb language sql stable security definer set search_path='''' as $f$ select giftale_guild_private.read_rank_v2(giftale_v2.current_owner(),true) $f$';
 end if;
end $$;
-- Server-scheduled refresh. The one new named job is the only cron change.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
select cron.schedule('giftale-guild-rank-refresh-v2','15 seconds','select giftale_guild_private.refresh_rank_v2(100,2000)');
