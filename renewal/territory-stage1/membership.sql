-- Stage 1 only: authoritative assignment ledger, no live campaign or rewards.
-- Apply in development first. Does not modify giftale_v2_saves or any existing table.
begin;
create schema if not exists giftale_territory_private;
revoke all on schema giftale_territory_private from public, anon, authenticated;
grant usage on schema giftale_territory_private to authenticated;
create table giftale_territory_private.memberships (
 user_id uuid not null,
 character_id text not null check (length(character_id) between 1 and 128),
 home_side text not null check(home_side in ('A','B')),
 side text check(side in ('A','B')),
 level integer not null check(level between 1 and 100000),
 qualified_at timestamptz,
 revision bigint not null default 1,
 assigned_at timestamptz not null default now(),
 changed_at timestamptz not null default now(),
 primary key(user_id,character_id)
);
create table giftale_territory_private.reserves (
 user_id uuid not null, character_id text not null,
 primary key(user_id,character_id)
);
create table giftale_territory_private.membership_history (
 id bigint generated always as identity primary key,
 user_id uuid not null, character_id text not null,
 old_side text, new_side text, reason text not null, changed_at timestamptz not null default now()
);
create table giftale_territory_private.stage1_control (
 id integer primary key check(id=1), registration_open boolean not null default false
);
insert into giftale_territory_private.stage1_control(id) values(1);
alter table giftale_territory_private.stage1_control enable row level security;
alter table giftale_territory_private.memberships enable row level security;
alter table giftale_territory_private.reserves enable row level security;
alter table giftale_territory_private.membership_history enable row level security;
revoke all on all tables in schema giftale_territory_private from public, anon, authenticated;
-- The private definer function cannot access arbitrary users; the public invoker
-- wrapper exposes only the calling session's currently synced brigade.
create function giftale_territory_private.join_training(p_character_id text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid := public.giftale_v2_owner(); 
 payload jsonb; prog jsonb; training jsonb; lv integer; 
 a_count bigint; b_count bigint; a_level bigint; b_level bigint;
 home text; assigned text; reserved boolean; finished boolean;
 m giftale_territory_private.memberships%rowtype;
begin
 if auth.uid() is null or u is null or p_character_id is null or length(p_character_id) not between 1 and 128 then
   raise exception 'authentication required' using errcode='42501';
 end if;
 -- Serialize assignments and administrative changes in the same transaction.
 perform pg_catalog.pg_advisory_xact_lock(606,1);
 if not coalesce((select registration_open from giftale_territory_private.stage1_control where id=1),false) then
   raise exception 'chapter 6 registration not open' using errcode='P0001';
 end if;
 select s.payload into payload from public.giftale_v2_saves s where s.user_id=u;
 if payload is null or payload->>'activeCharacterId' is distinct from p_character_id then
   raise exception 'sync current adventure first' using errcode='P0001';
 end if;
 prog:=payload->'characters'->p_character_id->'progress';
 if pg_catalog.jsonb_typeof(prog) is distinct from 'object'
   or coalesce(prog->'records'->'world-tree','null'::jsonb) in ('null'::jsonb,'false'::jsonb,'0'::jsonb) then
   raise exception 'chapter 5 not cleared' using errcode='42501';
 end if;
 if coalesce(prog->>'level','') !~ '^[0-9]{1,6}$' then
   raise exception 'invalid level' using errcode='22023';
 end if;
 lv:=greatest(1,least(100000,(prog->>'level')::int));
 training:=prog->'territoryChapter6V1';
 finished:=coalesce(training->>'version'='1' and training->>'tutorial'='true'
    and training->>'chapter'='done'
    and training->>'winner'=training->'players'->'trainee'->>'side',false);
 select * into m from giftale_territory_private.memberships where user_id=u and character_id=p_character_id;
 if not found then
   select exists(select 1 from giftale_territory_private.reserves where user_id=u and character_id=p_character_id) into reserved;
   -- Read levels from synced saves for assigned brigades, using the cached level
   -- only if the save has since become unavailable.
   select count(*) filter(where t.side='A'),count(*) filter(where t.side='B'),
     coalesce(sum(t.current_level) filter(where t.side='A'),0),
     coalesce(sum(t.current_level) filter(where t.side='B'),0)
   into a_count,b_count,a_level,b_level
   from (
    select r.side, case when coalesce(s.payload->'characters'->r.character_id->'progress'->>'level','') ~ '^[0-9]{1,6}$'
       then greatest(1,least(100000,(s.payload->'characters'->r.character_id->'progress'->>'level')::int))
       else r.level end as current_level
    from giftale_territory_private.memberships r
    left join public.giftale_v2_saves s on s.user_id=r.user_id
    where r.side is not null
   ) t;
   home:=case when a_count<b_count or (a_count=b_count and a_level<=b_level) then 'A' else 'B' end;
   assigned:=case when reserved then null else home end;
   insert into giftale_territory_private.memberships(user_id,character_id,home_side,side,level,qualified_at)
   values(u,p_character_id,home,assigned,lv,null) returning * into m;
   insert into giftale_territory_private.membership_history(user_id,character_id,new_side,reason)
   values(u,p_character_id,assigned,case when reserved then 'reserve' else 'initial assignment' end);
 else
   -- Qualification is persistent and never grants real campaign access in stage 1.
   update giftale_territory_private.memberships
   set level=lv,qualified_at=case when finished and training->'players'->'trainee'->>'side'=m.home_side
                                then coalesce(qualified_at,now()) else qualified_at end
   where user_id=u and character_id=p_character_id returning * into m;
 end if;
 return pg_catalog.jsonb_build_object('homeSide',m.home_side,'side',m.side,
   'revision',m.revision,'qualified',m.qualified_at is not null,'changedAt',m.changed_at,'campaignOpen',false);
end $$;
revoke all on function giftale_territory_private.join_training(text) from public,anon,authenticated;
grant execute on function giftale_territory_private.join_training(text) to authenticated;
create function public.giftale_territory_stage1_join(p_character_id text)
returns jsonb language sql security invoker set search_path='' as $$
 select giftale_territory_private.join_training(p_character_id)
$$;
revoke all on function public.giftale_territory_stage1_join(text) from public,anon,authenticated;
grant execute on function public.giftale_territory_stage1_join(text) to authenticated;
-- Ops only; no client role can change its side. Phase 1 has no active wars.
-- A later implementation must add campaign/dispatch locks before enabling PvP.
create function giftale_territory_private.change_membership(p_user uuid,p_character text,p_side text,p_reason text)
returns void language plpgsql security invoker set search_path='' as $$
declare m giftale_territory_private.memberships%rowtype;
begin
 if p_side is not null and p_side not in ('A','B') then raise exception 'invalid side';end if;
 if p_reason is null or length(trim(p_reason))<1 then raise exception 'reason required';end if;
 perform pg_catalog.pg_advisory_xact_lock(606,1);
 select * into strict m from giftale_territory_private.memberships where user_id=p_user and character_id=p_character for update;
 if m.side is not distinct from p_side then return;end if;
 update giftale_territory_private.memberships set side=p_side, revision=revision+1, changed_at=now()
 where user_id=p_user and character_id=p_character;
 insert into giftale_territory_private.membership_history(user_id,character_id,old_side,new_side,reason)
 values(p_user,p_character,m.side,p_side,p_reason);
end $$;
revoke all on function giftale_territory_private.change_membership(uuid,text,text,text) from public,anon,authenticated;
commit;
