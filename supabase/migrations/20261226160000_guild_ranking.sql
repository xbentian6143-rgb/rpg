-- Read-only ranking over existing V2 saves; no trigger or write to player saves.
-- Private cached summary, refreshed at most once every 5 minutes on demand.
begin;
create schema if not exists giftale_guild_private;
revoke all on schema giftale_guild_private from public, anon, authenticated;
create table if not exists giftale_guild_private.cache (
 singleton boolean primary key default true check(singleton),
 refreshed_at timestamptz not null,
 rows jsonb not null
);
alter table giftale_guild_private.cache enable row level security;
revoke all on table giftale_guild_private.cache from public, anon, authenticated;
create or replace function giftale_guild_private.avatar(a jsonb)
returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_object_agg(key,value),'{}'::jsonb)
 from jsonb_each(case when jsonb_typeof(a)='object' then a else '{}'::jsonb end)
 where key in ('hairColor','skin','eyes','topColor','footwear','legColor','shoeColor','hair','palette','style','face','eyeShape','brow','mouth','hat','outfit','cape','accessory','held','aura','earring','gender','freckles')
 and jsonb_typeof(value) in ('string','number','boolean') and length(value::text)<=24
$$;
revoke all on function giftale_guild_private.avatar(jsonb) from public, anon, authenticated;
create or replace function giftale_guild_private.ranking()
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
 viewer uuid := giftale_v2.current_owner();
 snapshot jsonb;
 stamp timestamptz;
begin
 if auth.uid() is null or viewer is null then raise exception 'authentication_required' using errcode='42501'; end if;
 select c.rows,c.refreshed_at into snapshot,stamp from giftale_guild_private.cache c where singleton;
 if stamp is null or stamp < now()-interval '5 minutes' then
   if pg_try_advisory_xact_lock(hashtextextended('giftale-guild-rank-v1',0)) then
     select c.rows,c.refreshed_at into snapshot,stamp from giftale_guild_private.cache c where singleton;
     if stamp is null or stamp < now()-interval '5 minutes' then
       with source as (
         select s.user_id,s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress' as p
         from public.giftale_v2_saves s
         where s.payload->>'edition'='giftale-v2'
       ), clears as (
         select user_id,p,
           case when jsonb_typeof(p->'level')='number' then least(100000,greatest(0,trunc((p->>'level')::numeric)))::int else 0 end as level,
           array(select e.key from jsonb_each(case when jsonb_typeof(p->'records')='object' then p->'records' else '{}'::jsonb end) e
             where e.value='true'::jsonb or case when jsonb_typeof(e.value->'count')='number' then (e.value->>'count')::numeric>0 else false end) as ids
         from source where jsonb_typeof(p)='object'
       ), scored as (
         select user_id,p,level,
           (select count(*)::int from unnest(ids) k where k=any(array['grass-cave','pack-forest','flame-ruins','deep-sea-temple','sky-tower','demon-castle','twin-fort','phantom-maze','union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree'])) as story,
           (select count(*)::int from unnest(ids) k where k=any(array['raid-fire','raid-water','raid-wind','raid-earth','raid-thunder'])) as raid,
           coalesce((select max(f) from generate_series(1,100) f where (f%10 in (0,3,6,9)) and ('tower-solo-'||lpad(f::text,3,'0'))=any(ids)),0) as solo,
           coalesce((select max(f) from generate_series(1,100) f where (f%10 in (0,3,6,9)) and ('tower-party-'||lpad(f::text,3,'0'))=any(ids)),0) as party
         from clears
       ), ranked as (
         select *, story*100+raid*500+(solo+party)*30+level*20 as points,
           rank() over(order by story*100+raid*500+(solo+party)*30+level*20 desc) as position
         from scored where story+raid+solo+party>0
       ), projected as (
         select user_id,position,points,jsonb_build_object(
           'uid',user_id,'rank',position,'points',points,'level',level,'story',story,'raid',raid,'solo',solo,'party',party,
           'name',coalesce(nullif(left(p->>'avatarName',6),''),'冒険者'),
           'members',jsonb_build_array(jsonb_build_object('name',coalesce(nullif(left(p->>'avatarName',6),''),'冒険者'),'appearance',giftale_guild_private.avatar(p->'avatarAppearance'),'title',left(coalesce(p->>'titleEquipped',''),100))) ||
             coalesce((select jsonb_agg(jsonb_build_object('name',coalesce(nullif(left(m->>'name',20),''),'仲間'),'appearance',giftale_guild_private.avatar(m->'appearance'),'title',left(coalesce(m->>'titleEquipped',''),100)) order by ord)
               from (select value as m,ordinality as ord from jsonb_array_elements(jsonb_build_array(p->'companion') ||
                 case when jsonb_typeof(p->'extraCompanions')='array' then p->'extraCompanions' else '[]'::jsonb end) with ordinality where jsonb_typeof(value)='object' order by ordinality limit 3) companions),'[]'::jsonb)
         ) as summary from ranked
       )
       select coalesce(jsonb_agg(summary order by points desc,user_id),'[]'::jsonb) into snapshot from projected;
       stamp:=clock_timestamp();
       insert into giftale_guild_private.cache(singleton,refreshed_at,rows) values(true,stamp,snapshot)
       on conflict(singleton) do update set refreshed_at=excluded.refreshed_at,rows=excluded.rows;
     end if;
   end if;
 end if;
 snapshot:=coalesce(snapshot,'[]'::jsonb);
 return jsonb_build_object(
   'rows',coalesce((select jsonb_agg((x - 'uid') || jsonb_build_object('isSelf',x->>'uid'=viewer::text) order by ord)
       from jsonb_array_elements(snapshot) with ordinality j(x,ord) where ord<=50),'[]'::jsonb),
   'self',(select x-'uid' from jsonb_array_elements(snapshot) x where x->>'uid'=viewer::text limit 1),
   'total',jsonb_array_length(snapshot),'refreshed_at',stamp);
end
$$;
revoke all on function giftale_guild_private.ranking() from public, anon, authenticated;
grant usage on schema giftale_guild_private to authenticated;
grant execute on function giftale_guild_private.ranking() to authenticated;
create or replace function public.giftale_v2_guild_ranking()
returns jsonb language sql volatile security invoker set search_path='' as $$
 select giftale_guild_private.ranking()
$$;
revoke all on function public.giftale_v2_guild_ranking() from public, anon, authenticated;
grant execute on function public.giftale_v2_guild_ranking() to authenticated;
commit;
