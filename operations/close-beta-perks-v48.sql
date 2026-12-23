-- FINAL CUTOVER ONLY. Run this whole file once, after beta cloud sync and
-- before opening V2. For a rehearsal use test-beta-perks-cutoff.mjs instead.
begin;
set transaction isolation level read committed;
set local lock_timeout = '5s';
set local row_security = off;
set local search_path = '';

do $preflight$
begin
  if to_regprocedure('giftale_v2.perks()') is null
     or to_regprocedure('public.giftale_v2_perks()') is null then
    raise exception 'Install the V2 perks bridge before closing beta';
  end if;
  -- CREATE OR REPLACE preserves ownership. The definer must be able to
  -- read the new owner-only table after the transaction has committed.
  if (select pg_get_userbyid(proowner) from pg_proc
      where oid = 'giftale_v2.perks()'::regprocedure) <> current_user then
    raise exception 'Run as the owner of the existing V2 perks function';
  end if;
end
$preflight$;

-- No IF NOT EXISTS, upsert or refresh. A repeat attempt must abort the
-- transaction even if the original cutoff contained zero qualifying users.
create table giftale_v2.beta_perks_at_close (
  user_id uuid primary key references auth.users(id) on delete cascade,
  claimed text[] not null,
  traveler boolean not null,
  dawn boolean not null,
  glow boolean not null
);
alter table giftale_v2.beta_perks_at_close enable row level security;
revoke all on giftale_v2.beta_perks_at_close from public, anon, authenticated, service_role;

-- Both sources share one statement snapshot. Include anonymous UIDs now.
-- Only claims already committed when this statement starts can transfer.
with saves as (
  select s.user_id,
         s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress' as progress
  from public.giftale_saves s
), flags as (
  select user_id,
         (progress->'titleUnlocked' @> '["tutorial-original-traveler"]'::jsonb) is true as traveler,
         (progress->'titleUnlocked' @> '["beta-dawn-pioneer"]'::jsonb) is true as has_title,
         (progress#>'{dawnRewardV1,earned}' = 'true'::jsonb) is true as glow
  from saves
), clothes as (
  select p.user_id, array_agg(distinct v order by v) as claimed
  from giftale_campaign.pioneer p cross join lateral unnest(p.claimed) as reward(v)
  where v in ('hat','outfit','lower','cape','held','aura')
  group by p.user_id
)
insert into giftale_v2.beta_perks_at_close(user_id, claimed, traveler, dawn, glow)
select user_id, coalesce(claimed, '{}'::text[]), coalesce(traveler, false),
       coalesce(has_title or glow, false), coalesce(glow, false)
from flags full join clothes using (user_id)
where traveler or has_title or glow or claimed is not null;

-- Preserve the original invoker RPC and linked-account requirement.
-- Legacy title migration derives the dawn title from earned. A title alone
-- never proves ownership of the separate protagonist-only aura (ID 100).
create or replace function giftale_v2.perks()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  me uuid := giftale_v2.current_owner();
  result jsonb;
begin
  if me is not null and auth.jwt()->>'is_anonymous' = 'false' then
    select jsonb_build_object('claimed', b.claimed, 'traveler', b.traveler,
                              'dawn', b.dawn, 'glow', b.glow)
      into result from giftale_v2.beta_perks_at_close b where b.user_id = me;
  end if;
  return coalesce(result, '{"claimed":[],"traveler":false,"dawn":false,"glow":false}'::jsonb);
end
$$;
revoke all on function giftale_v2.perks() from public, anon, authenticated;
grant execute on function giftale_v2.perks() to authenticated;
commit;
