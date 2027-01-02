-- Read-only offline roster, isolated from existing save, billing and territory writes.
create schema giftale_territory_roster_private;
revoke all on schema giftale_territory_roster_private from public,anon,authenticated;
grant usage on schema giftale_territory_roster_private to service_role;
create function giftale_territory_roster_private.roster() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(q.entry order by q.actor),'[]'::jsonb)
 from (
  select encode(sha256(convert_to(m.user_id::text||':'||m.character_id,'UTF8')),'hex') actor,
  jsonb_build_object(
   'actor',encode(sha256(convert_to(m.user_id::text||':'||m.character_id,'UTF8')),'hex'),
   'side',m.side,
   'payload',jsonb_build_object('edition','giftale-v2','activeCharacterId',m.character_id,
    'characters',jsonb_build_object(m.character_id,jsonb_build_object('progress',s.payload->'characters'->m.character_id->'progress')),
    'settings',jsonb_build_object('world',s.payload->'settings'->>'world'))
  ) entry
  from giftale_territory_private.memberships m
  join public.giftale_v2_saves s on s.user_id=m.user_id
  where current_setting('role',true)='service_role'
    and m.qualified_at is not null and m.side in ('A','B')
    and s.payload->>'edition'='giftale-v2'
    and s.payload->>'activeCharacterId'=m.character_id
    and jsonb_typeof(s.payload->'characters'->m.character_id->'progress')='object'
  order by m.user_id,m.character_id limit 501
 ) q
$$;
revoke all on function giftale_territory_roster_private.roster() from public,anon,authenticated;
grant execute on function giftale_territory_roster_private.roster() to service_role;
create function public.giftale_territory_campaign_v2_roster() returns jsonb
language sql stable security invoker set search_path='' as $$
 select giftale_territory_roster_private.roster()
$$;
revoke all on function public.giftale_territory_campaign_v2_roster() from public,anon,authenticated;
grant execute on function public.giftale_territory_campaign_v2_roster() to service_role;

-- Only uninitialized test/draft campaigns may be cancelled; no state can be lost.
alter table public.giftale_territory_campaign_v2 drop constraint giftale_territory_campaign_v2_phase_check;
alter table public.giftale_territory_campaign_v2 add constraint giftale_territory_campaign_v2_phase_check check(phase in ('draft','active','finished','cancelled'));
create or replace function public.giftale_territory_campaign_v2_freeze() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.phase='cancelled' and old.phase in ('draft','active') and old.revision=0 and old.state='{}'::jsonb
 and new.revision=old.revision and new.state=old.state and new.definition=old.definition and new.opens_at=old.opens_at and new.id=old.id then return new; end if;
 if old.phase in ('finished','cancelled') or new.phase='cancelled' or (old.phase='active' and (new.definition is distinct from old.definition or new.opens_at is distinct from old.opens_at or new.id<>old.id or new.phase not in ('active','finished'))) then
   raise exception 'campaign immutable';
 end if;
 if old.phase='active' and new.phase='finished' and coalesce(old.state->>'winner','') not in ('A','B') then raise exception 'campaign not decided';end if;
 if new.phase='finished' and old.phase<>'active' then raise exception 'invalid campaign transition';end if;
 return new;
end $$;
