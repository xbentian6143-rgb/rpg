-- Independent territory campaign ledger; no changes to existing adventure,
-- checkout, sparring, coop, or QA tables. Opening requires explicit operator action.
create table if not exists public.giftale_territory_live_campaign (
 id int primary key check(id=1), enabled boolean not null default false,
 opens_at timestamptz not null default '2027-01-01 18:00:00+09',
 revision bigint not null default 0 check(revision>=0), state jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now(),
 check(jsonb_typeof(state)='object')
);
alter table public.giftale_territory_live_campaign enable row level security;
revoke all on public.giftale_territory_live_campaign from public,anon,authenticated,service_role;
grant select on public.giftale_territory_live_campaign to service_role;
insert into public.giftale_territory_live_campaign(id) values(1) on conflict do nothing;
-- Verified Auth session + active play session and synced character reused from
-- the existing sparring contract; no writes or client-supplied identity/stats.
create or replace function giftale_territory_private.live_context(login uuid,sid uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c jsonb; m giftale_territory_private.memberships%rowtype; gate public.giftale_territory_live_campaign%rowtype; actor text;
begin
 c:=giftale_spar_live.context(login,sid);
 select * into m from giftale_territory_private.memberships where user_id=(c->>'owner')::uuid and character_id=c->>'character';
 if not found then return jsonb_build_object('eligible',false,'reason','training');end if;
 if m.qualified_at is null or m.side is null then return jsonb_build_object('eligible',false,'reason',case when m.qualified_at is null then 'training' else 'reserve' end);end if;
 select * into strict gate from public.giftale_territory_live_campaign where id=1;
 actor:=encode(sha256(convert_to(m.user_id::text||':'||m.character_id,'UTF8')),'hex');
 return jsonb_build_object('eligible',true,'actor',actor,'side',m.side,'membership_revision',m.revision,'opened',gate.enabled and now()>=gate.opens_at,'opens_at',gate.opens_at,'payload',c->'payload');
end $$;
revoke all on function giftale_territory_private.live_context(uuid,uuid) from public,anon,authenticated;
create or replace function public.giftale_territory_live_context(login uuid,sid uuid)
returns jsonb language sql stable security definer set search_path='' as $$select giftale_territory_private.live_context(login,sid)$$;
revoke all on function public.giftale_territory_live_context(uuid,uuid) from public,anon,authenticated;
grant execute on function public.giftale_territory_live_context(uuid,uuid) to service_role;
-- The write path rechecks session, active character, qualification,
-- membership side/revision, gate and expected campaign revision atomically.
create or replace function public.giftale_territory_live_commit(login uuid,sid uuid,actor text,side text,membership_revision bigint,expected_revision bigint,next_state jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare c jsonb; n integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(606,1);
 c:=giftale_territory_private.live_context(login,sid);
 if not coalesce((c->>'eligible')::boolean,false) or not coalesce((c->>'opened')::boolean,false)
 or c->>'actor' is distinct from actor or c->>'side' is distinct from side
 or (c->>'membership_revision')::bigint is distinct from membership_revision then
 raise exception 'territory authorization changed' using errcode='42501';end if;
 if jsonb_typeof(next_state) is distinct from 'object' or octet_length(next_state::text)>12000000 then raise exception 'invalid state';end if;
 update public.giftale_territory_live_campaign c0 set revision=c0.revision+1,state=next_state,updated_at=now()
 where c0.id=1 and c0.enabled and now()>=c0.opens_at and c0.revision=expected_revision;
 get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.giftale_territory_live_commit(uuid,uuid,text,text,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_territory_live_commit(uuid,uuid,text,text,bigint,bigint,jsonb) to service_role;
