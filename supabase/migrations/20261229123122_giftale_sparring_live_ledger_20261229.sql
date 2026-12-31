-- Production candidate; apply to DEV and verify before any production promotion.
-- The ledger does not UPDATE or DELETE any save/payment/coop tables.
create schema if not exists giftale_spar_live;
revoke all on schema giftale_spar_live from public,anon,authenticated;
create table giftale_spar_live.matches(
 id uuid primary key, actor uuid not null, actor_char text not null, rival uuid not null, rival_char text not null,
 actor_keys jsonb not null, party_a jsonb not null, party_b jsonb not null,
 seed bigint not null check(seed between 0 and 4294967295),
 xp_base integer not null check(xp_base between 0 and 11000),
 created_at timestamptz not null default now(),
 actions jsonb not null default '[]'::jsonb, checkpoint jsonb,
 result text check(result in ('win','loss','surrender')),
 finished_at timestamptz, reward_day date, daily_slot boolean not null default false,
 xp integer not null default 0 check(xp>=0), gp integer not null default 0 check(gp>=0),
 uses jsonb not null default '[]'::jsonb, acknowledged_at timestamptz,
 check(actor<>rival)
);
create index spar_live_actor_char on giftale_spar_live.matches(actor,actor_char,finished_at desc);
create index spar_live_rival_char on giftale_spar_live.matches(rival,rival_char,finished_at desc);
create unique index spar_live_daily_unique on giftale_spar_live.matches(actor,rival,reward_day) where daily_slot;
create index spar_live_daily_actor on giftale_spar_live.matches(actor,reward_day) where daily_slot;
create table giftale_spar_live.visits(id uuid primary key,actor uuid not null,actor_char text not null,rival uuid not null,rival_char text not null,created_at timestamptz not null default now(),check(actor<>rival));
create index spar_live_visit_actor on giftale_spar_live.visits(actor,actor_char,rival);
create index spar_live_visit_rival on giftale_spar_live.visits(rival,rival_char);
alter table giftale_spar_live.matches enable row level security;
alter table giftale_spar_live.visits enable row level security;
revoke all on all tables in schema giftale_spar_live from public,anon,authenticated;
-- Only the API service may invoke service RPCs. It verifies Supabase Auth before
-- passing login/session; each DB mutation rechecks canonical owner and play session.
create function giftale_spar_live.context(login uuid,sid uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner_id uuid:=giftale_v2.resolve_login(login); s public.giftale_v2_saves; k text;
begin
 if login is null or sid is null or owner_id is null or not exists(select 1 from auth.sessions where id=sid and user_id=login) then
  raise exception 'authentication required' using errcode='42501';
 end if;
 if not exists(select 1 from public.giftale_v2_play_sessions where user_id in (owner_id,login) and session_id=sid)
 or exists(select 1 from public.giftale_v2_play_sessions where user_id=owner_id and session_id<>sid) then
  raise exception 'play session changed' using errcode='42501';
 end if;
 select * into strict s from public.giftale_v2_saves where user_id=owner_id;
 k:=s.payload->>'activeCharacterId';
 if s.payload->>'edition'<>'giftale-v2' or k is null or jsonb_typeof(s.payload->'characters'->k->'progress') is distinct from 'object' then
  raise exception 'save unavailable';
 end if;
 return jsonb_build_object('owner',owner_id,'character',k,'revision',s.revision,'payload',s.payload);
end $$;
create function giftale_spar_live.rival_key(u uuid) returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to('giftale-spar-v1:'||u::text,'UTF8')),'hex')
$$;
create function giftale_spar_live.theme(owner_id uuid,payload jsonb) returns text language sql stable security definer set search_path='' as $$
 select case when t='classic' then t
 when t in ('abyss','stars','parchment','sakura','holy','forest','ocean','flame','frost','clockwork','dream','aurora')
 and (exists(select 1 from giftale_v2.checkout_orders o where o.owner=owner_id and o.product_id='theme-'||t and o.status='paid')
      or exists(select 1 from giftale_v2.membership_period p join giftale_v2.membership_checkout c on c.id=p.checkout_id where c.owner=owner_id and not c.blocked and not p.revoked and p.period_start<=now() and p.period_end>now()))
 then t else 'classic' end from (select payload#>>'{settings,world}' t) x
$$;
create function public.giftale_spar_live_context(login uuid,sid uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select giftale_spar_live.context(login,sid)
$$;
-- Target key is derived from the existing ranking cache. Never accept a raw UID,
-- name, or arbitrary client-supplied combat snapshot as the rival identity.
create function public.giftale_spar_live_target(login uuid,sid uuid,target_key text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); s public.giftale_v2_saves; u uuid;
begin
 select (x->>'uid')::uuid into u from giftale_guild_private.cache c cross join lateral jsonb_array_elements(c.rows) x
 where c.singleton and giftale_spar_live.rival_key((x->>'uid')::uuid)=target_key limit 1;
 if u is null or u=(ctx->>'owner')::uuid then raise exception 'target unavailable'; end if;
 select * into strict s from public.giftale_v2_saves where user_id=u;
 return jsonb_build_object('owner',u,'character',s.payload->>'activeCharacterId','revision',s.revision,'payload',s.payload,'theme',giftale_spar_live.theme(u,s.payload));
end $$;
create function public.giftale_spar_live_begin(login uuid,sid uuid,target_key text,match_id uuid,expected_revision bigint,rival_revision bigint,
 actor_snapshot jsonb,rival_snapshot jsonb,actor_keys jsonb,random_seed bigint,base_xp integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); a uuid:=(ctx->>'owner')::uuid; t jsonb; b uuid; m giftale_spar_live.matches;
begin
 perform pg_advisory_xact_lock(hashtextextended('giftale-spar-live:'||a::text,0));
 ctx:=giftale_spar_live.context(login,sid);
 select * into m from giftale_spar_live.matches where id=match_id;
 if found then
  if m.actor<>a or m.actor_char<>ctx->>'character' or giftale_spar_live.rival_key(m.rival)<>target_key then raise exception 'match unavailable'; end if;
  return to_jsonb(m);
 end if;
 t:=public.giftale_spar_live_target(login,sid,target_key); b:=(t->>'owner')::uuid;
 if (ctx->>'revision')::bigint<>expected_revision or (t->>'revision')::bigint<>rival_revision then raise exception 'save revision changed' using errcode='40001'; end if;
 if exists(select 1 from giftale_spar_live.matches where actor=a and result is null and created_at>now()-interval '2 seconds') then raise exception 'match creation limited'; end if;
 insert into giftale_spar_live.matches(id,actor,actor_char,rival,rival_char,actor_keys,party_a,party_b,seed,xp_base)
 values(match_id,a,ctx->>'character',b,t->>'character',actor_keys,actor_snapshot,rival_snapshot,random_seed,base_xp)
 returning * into m;
 return to_jsonb(m);
end $$;
create function public.giftale_spar_live_visit(login uuid,sid uuid,target_key text,visit_id uuid,rival_revision bigint)
returns void language plpgsql security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); t jsonb:=public.giftale_spar_live_target(login,sid,target_key);
begin
 if (t->>'revision')::bigint<>rival_revision then raise exception 'rival changed'; end if;
 insert into giftale_spar_live.visits(id,actor,actor_char,rival,rival_char)
 values(visit_id,(ctx->>'owner')::uuid,ctx->>'character',(t->>'owner')::uuid,t->>'character') on conflict(id) do nothing;
end $$;
create function public.giftale_spar_live_match(login uuid,sid uuid,match_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(m) from giftale_spar_live.context(login,sid) c
 join giftale_spar_live.matches m on m.actor=(c->>'owner')::uuid and m.actor_char=c->>'character' where m.id=match_id
$$;
create function public.giftale_spar_live_commit(login uuid,sid uuid,match_id uuid,expected_count integer,new_actions jsonb,new_checkpoint jsonb,verified_result text,verified_uses jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); a uuid:=(ctx->>'owner')::uuid; m giftale_spar_live.matches;
 d date:=(now() at time zone 'Asia/Tokyo')::date; diff integer; slot boolean; points integer:=0; multiplier numeric:=1; exp_points integer:=0; lvl integer;
begin
 perform pg_advisory_xact_lock(hashtextextended('giftale-spar-live:'||a::text,0));
 ctx:=giftale_spar_live.context(login,sid);
 select * into strict m from giftale_spar_live.matches where id=match_id and actor=a and actor_char=ctx->>'character' for update;
 if m.result is not null then return to_jsonb(m); end if;
 if jsonb_array_length(m.actions)<>expected_count then raise exception 'checkpoint conflict' using errcode='40001'; end if;
 if verified_result is null then
  update giftale_spar_live.matches set actions=new_actions,checkpoint=new_checkpoint where id=match_id returning * into m;
  return to_jsonb(m);
 end if;
 if verified_result not in ('win','loss','surrender') then raise exception 'invalid outcome'; end if;
 lvl:=(m.party_a->>'level')::int; diff:=(m.party_b->>'level')::int-lvl;
 slot:=verified_result<>'surrender' and not exists(select 1 from giftale_spar_live.matches where actor=a and rival=m.rival and reward_day=d and daily_slot)
 and (select count(*) from giftale_spar_live.matches where actor=a and reward_day=d and daily_slot)<3;
 if verified_result<>'surrender' then
  multiplier:=case when diff<=-11 then .25 when diff<=-6 then .5 when diff<=5 then 1 when diff<=10 then 1.25 else 1.5 end;
  exp_points:=round(least(m.xp_base*.15,round(100*power(1.15,greatest(0,lvl-3)))*.1)*multiplier);
  if slot then points:=case when diff<=-11 then case when verified_result='win' then 2 else 0 end when diff<=-6 then case when verified_result='win' then 5 else 0 end when diff<=5 then case when verified_result='win' then 10 else 5 end when diff<=10 then case when verified_result='win' then 15 else 8 end else case when verified_result='win' then 20 else 10 end end; end if;
 end if;
 update giftale_spar_live.matches set actions=new_actions,checkpoint=null,result=verified_result,finished_at=now(),reward_day=d,daily_slot=slot,xp=exp_points,gp=points,uses=case when verified_result='surrender' then '[]'::jsonb else verified_uses end where id=match_id returning * into m;
 return to_jsonb(m);
end $$;
-- ACK only after the normal revision-fenced save contains the receipt marker.
-- If network acknowledgement fails the receipt remains recoverable.
create function public.giftale_spar_live_ack(login uuid,sid uuid,match_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); a uuid:=(ctx->>'owner')::uuid; k text:=ctx->>'character';
begin
 if ctx->'payload'->'characters'->k->'progress'->'sparringLiveV1'->'applied'->match_id::text is distinct from 'true'::jsonb then return false; end if;
 update giftale_spar_live.matches set acknowledged_at=coalesce(acknowledged_at,now()) where id=match_id and actor=a and actor_char=k and result is not null;
 return found;
end $$;
create function public.giftale_spar_live_status(login uuid,sid uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); a uuid:=(ctx->>'owner')::uuid; k text:=ctx->>'character'; d date:=(now() at time zone 'Asia/Tokyo')::date;
begin
 return (with own as (select * from giftale_spar_live.matches where actor=a and actor_char=k and result is not null),
 incoming as (select * from giftale_spar_live.matches where rival=a and rival_char=k and result is not null),
 out_totals as (select party_b->>'guild' name,count(*) filter(where result='win') win,count(*) filter(where result<>'win') loss from own group by 1),
 in_totals as (select party_a->>'guild' name,count(*) filter(where result='win') win,count(*) filter(where result<>'win') loss from incoming group by 1),
 daily as (select rival from giftale_spar_live.matches where actor=a and reward_day=d and daily_slot)
 select jsonb_build_object('gp',coalesce((select sum(gp) from own),0),'xp',coalesce((select sum(xp) from own),0),
 'matchTotals',coalesce((select jsonb_object_agg(name,jsonb_build_object('win',win,'loss',loss)) from out_totals),'{}'::jsonb),
 'history',coalesce((select jsonb_agg(x order by finished_at desc) from (select finished_at,jsonb_build_object('id',id,'name',party_b->>'guild','result',result,'xp',xp,'gp',gp) x from own order by finished_at desc limit 200) h),'[]'::jsonb),
 'visits',coalesce((select jsonb_object_agg(giftale_spar_live.rival_key(rival),n) from (select rival,count(*) n from giftale_spar_live.visits where actor=a and actor_char=k group by rival) v),'{}'::jsonb),
 'daily',jsonb_build_object('day',d,'opponents',coalesce((select jsonb_agg(giftale_spar_live.rival_key(rival)) from daily),'[]'::jsonb),'count',(select count(*) from daily)),
 'incoming',jsonb_build_object('visitCount',(select count(*) from giftale_spar_live.visits where rival=a and rival_char=k),'matchTotals',coalesce((select jsonb_object_agg(name,jsonb_build_object('win',win,'loss',loss)) from in_totals),'{}'::jsonb),'history',coalesce((select jsonb_agg(x order by finished_at desc) from (select finished_at,jsonb_build_object('name',party_a->>'guild','result',result) x from incoming order by finished_at desc limit 200) h),'[]'::jsonb)),
 'pending',coalesce((select jsonb_agg(id order by finished_at) from own where acknowledged_at is null),'[]'::jsonb),
 'uses','{}'::jsonb,'coreUses','{}'::jsonb));
end $$;
-- Separate new ranking endpoint; existing clients continue to use the original.
-- The original cache remains authoritative for all old points, with new points
-- joined by immutable owner and active character. No raw UUIDs leave the function.
create function public.giftale_spar_live_ranking() returns jsonb
language plpgsql security definer set search_path='' as $$
declare viewer uuid:=giftale_v2.current_owner(); baseline jsonb; result jsonb;
begin
 if auth.uid() is null or viewer is null then raise exception 'authentication required' using errcode='42501'; end if;
 baseline:=giftale_guild_private.ranking();
 select jsonb_build_object('rows',coalesce(jsonb_agg(row order by pos,token) filter(where rn<=50),'[]'::jsonb),'self', (jsonb_agg(row order by rn) filter(where own))->0,
 'total',count(*),'refreshed_at',baseline->'refreshed_at') into result
 from (
 select rank() over(order by points desc) pos,row_number() over(order by points desc,token) rn,token,own,
 (x-'uid')||jsonb_build_object('rivalKey',token,'rank',rank() over(order by points desc),'points',points,'sparringPoints',gp,'isSelf',own) row
 from (
 select x,giftale_spar_live.rival_key(s.user_id) token,s.user_id=viewer own,
 coalesce(g.gp,0) gp,(x->>'points')::bigint+coalesce(g.gp,0) points
 from giftale_guild_private.cache c cross join lateral jsonb_array_elements(c.rows) x
 join public.giftale_v2_saves s on s.user_id=(x->>'uid')::uuid
 left join lateral (select sum(m.gp) gp from giftale_spar_live.matches m where m.actor=s.user_id and m.actor_char=s.payload->>'activeCharacterId' and m.result is not null) g on true
 where c.singleton
 ) q
 ) ranks;
 return result;
end $$;
-- Minimize RPC grants: no user-accessible raw server context/match/target data.
do $$
declare p record;
begin
 for p in select n.nspname,pr.proname,pg_get_function_identity_arguments(pr.oid) args from pg_proc pr join pg_namespace n on n.oid=pr.pronamespace
 where n.nspname='giftale_spar_live' or (n.nspname='public' and pr.proname like 'giftale_spar_live_%') loop
  execute format('revoke all on function %I.%I(%s) from public,anon,authenticated',p.nspname,p.proname,p.args);
  if p.nspname='public' then execute format('grant execute on function %I.%I(%s) to service_role',p.nspname,p.proname,p.args); end if;
 end loop;
end $$;
grant execute on function public.giftale_spar_live_ranking() to authenticated;
