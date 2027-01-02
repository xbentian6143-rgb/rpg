-- Additive campaign ledger. No changes to existing territory, save or billing tables.
create table public.giftale_territory_campaign_v2 (
 id integer primary key check(id>0),
 definition jsonb not null check(jsonb_typeof(definition)='object' and definition->>'id'=id::text),
 phase text not null default 'draft' check(phase in ('draft','active','finished')),
 opens_at timestamptz not null,
 revision bigint not null default 0 check(revision>=0),
 state jsonb not null default '{}'::jsonb check(jsonb_typeof(state)='object'),
 updated_at timestamptz not null default now()
);
create unique index giftale_territory_campaign_v2_one_active on public.giftale_territory_campaign_v2 ((phase)) where phase='active';
alter table public.giftale_territory_campaign_v2 enable row level security;
revoke all on public.giftale_territory_campaign_v2 from public,anon,authenticated,service_role;
grant select,update(state,revision,updated_at) on public.giftale_territory_campaign_v2 to service_role;

-- Freeze definition and start time once activated; archived state cannot be changed.
create function public.giftale_territory_campaign_v2_freeze() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if old.phase='finished' or (old.phase='active' and (new.definition is distinct from old.definition or new.opens_at is distinct from old.opens_at or new.id<>old.id or new.phase not in ('active','finished'))) then
   raise exception 'campaign immutable';
 end if;
 if old.phase='active' and new.phase='finished' and coalesce(old.state->>'winner','') not in ('A','B') then raise exception 'campaign not decided';end if;
 if new.phase='finished' and old.phase<>'active' then raise exception 'invalid campaign transition';end if;
 return new;
end $$;
revoke all on function public.giftale_territory_campaign_v2_freeze() from public,anon,authenticated;
create trigger giftale_territory_campaign_v2_freeze before update on public.giftale_territory_campaign_v2 for each row execute function public.giftale_territory_campaign_v2_freeze();

-- Only the service role can call this; existing verified auth/session and membership
-- are rechecked atomically. Legacy gate is deliberately not reused as this is a new campaign.
create function public.giftale_territory_campaign_v2_commit(login uuid,sid uuid,actor text,side text,membership_revision bigint,campaign_id integer,expected_revision bigint,next_state jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare c jsonb; n integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(606,2);
 c:=public.giftale_territory_live_context(login,sid);
 if not coalesce((c->>'eligible')::boolean,false) or c->>'actor' is distinct from actor or c->>'side' is distinct from side or (c->>'membership_revision')::bigint is distinct from membership_revision then
  raise exception 'territory authorization changed' using errcode='42501';
 end if;
 if jsonb_typeof(next_state) is distinct from 'object' or octet_length(next_state::text)>12000000 or next_state->>'campaign' is distinct from campaign_id::text then raise exception 'invalid state';end if;
 update public.giftale_territory_campaign_v2 t set state=next_state,revision=t.revision+1,updated_at=now()
 where t.id=campaign_id and t.phase='active' and t.opens_at<=now() and t.revision=expected_revision
 and coalesce(t.state->>'winner','') not in ('A','B')
 and next_state->'definition' = t.definition;
 get diagnostics n=row_count;return n=1;
end $$;
revoke all on function public.giftale_territory_campaign_v2_commit(uuid,uuid,text,text,bigint,integer,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_territory_campaign_v2_commit(uuid,uuid,text,text,bigint,integer,bigint,jsonb) to service_role;
