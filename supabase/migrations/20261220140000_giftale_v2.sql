-- Additive. Never re-use the legacy play session, save, funnel or character draw.
create schema giftale_v2;
revoke all on schema giftale_v2 from public, anon, authenticated;
grant usage on schema giftale_v2 to authenticated;

create table public.giftale_v2_play_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade deferrable initially deferred,
  session_id uuid not null
);
create table public.giftale_v2_saves (
  user_id uuid primary key references auth.users(id) on delete cascade deferrable initially deferred,
  revision bigint not null check (revision>0),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  constraint v2_shape check ((
    payload->>'edition'='giftale-v2' and payload->>'schemaVersion'='1'
    and payload#>>'{account,id}'=user_id::text
    and jsonb_typeof(payload->'characters')='object'
    and length(payload->>'activeCharacterId') between 1 and 128
    and (payload->'characters'->(payload->>'activeCharacterId')->>'id')=payload->>'activeCharacterId'
    and jsonb_typeof(payload->'characters'->(payload->>'activeCharacterId')#>'{progress,learning,seed}')='number'
    and jsonb_typeof(payload->'characters'->(payload->>'activeCharacterId')#>'{progress,level}')='number'
    and octet_length(payload::text)<=2097152
  ) is true)
);
create table giftale_v2.previous_save (
  user_id uuid primary key references public.giftale_v2_saves(user_id) on delete cascade,
  revision bigint not null, payload jsonb not null, replaced_at timestamptz not null
);
create table public.giftale_v2_funnel (
  user_id uuid primary key references auth.users(id) on delete cascade deferrable initially deferred,
  first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  version varchar(64) not null, source varchar(32) not null, referrer_host varchar(253),
  stages_seen text[] not null check (cardinality(stages_seen)<=64 and octet_length(stages_seen::text)<=2048),
  stage_rank smallint not null check (stage_rank between 0 and 10), last_stage varchar(100) not null
);
alter table public.giftale_v2_saves enable row level security;
alter table public.giftale_v2_play_sessions enable row level security;
alter table public.giftale_v2_funnel enable row level security;
alter table giftale_v2.previous_save enable row level security;
revoke all on public.giftale_v2_saves, public.giftale_v2_play_sessions, public.giftale_v2_funnel,
  giftale_v2.previous_save from public, anon, authenticated;
grant select, insert, update on public.giftale_v2_saves, public.giftale_v2_play_sessions,
  public.giftale_v2_funnel to authenticated;

create policy v2_session_self on public.giftale_v2_play_sessions to authenticated
  using ((select auth.uid())=user_id)
  with check ((select auth.uid())=user_id and session_id::text=(select auth.jwt()->>'session_id'));
create policy v2_data_self on public.giftale_v2_saves to authenticated
  using ((select auth.uid())=user_id)
  with check ((select auth.uid())=user_id and exists (
    select 1 from public.giftale_v2_play_sessions s
    where s.user_id=(select auth.uid()) and s.session_id::text=(select auth.jwt()->>'session_id')));
create policy v2_funnel_self on public.giftale_v2_funnel to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create function giftale_v2.guard_save()
returns trigger language plpgsql security definer set search_path='' as $$
declare k text:=new.payload->>'activeCharacterId';
begin
  if tg_op='INSERT' then
    if new.revision<>1 then raise exception 'bad initial revision' using errcode='23514'; end if;
  else
    if new.user_id is distinct from old.user_id or new.revision<>old.revision+1 or
       k is distinct from (old.payload->>'activeCharacterId') or
       (old.payload->'characters'->k#>'{progress,learning,seed}') is distinct from
       (new.payload->'characters'->k#>'{progress,learning,seed}') then
      raise exception 'v2 character or revision changed' using errcode='23514';
    end if;
    insert into giftale_v2.previous_save values(old.user_id,old.revision,old.payload,now())
      on conflict(user_id) do update set revision=excluded.revision,payload=excluded.payload,replaced_at=excluded.replaced_at;
  end if;
  new.updated_at:=now();
  return new;
end
$$;
revoke all on function giftale_v2.guard_save() from public, anon, authenticated;
create trigger giftale_v2_save_guard before insert or update on public.giftale_v2_saves
  for each row execute function giftale_v2.guard_save();

create function giftale_v2.funnel_seen()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='UPDATE' then new.first_seen:=old.first_seen; else new.first_seen:=now(); end if;
  new.last_seen:=now();
  return new;
end
$$;
revoke all on function giftale_v2.funnel_seen() from public, anon, authenticated;
create trigger giftale_v2_funnel_seen before insert or update on public.giftale_v2_funnel
  for each row execute function giftale_v2.funnel_seen();

-- The only read across editions. Do not call the beta campaign RPC (its status action writes).
-- No input UID, no referral data, no profile contents or progress returned.
create function giftale_v2.perks()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  earned text[]:='{}';
  progress jsonb;
begin
  if me is not null and auth.jwt()->>'is_anonymous'='false' then
    select array(select distinct v from giftale_campaign.pioneer p, unnest(p.claimed) v
      where p.user_id=me and v in ('hat','outfit','lower','cape','held','aura') order by v)
      into earned;
    select s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress' into progress
      from public.giftale_saves s where s.user_id=me;
  end if;
  return jsonb_build_object('claimed',earned,
    'traveler',coalesce(progress->'titleUnlocked' @> '["tutorial-original-traveler"]'::jsonb,false),
    'dawn',coalesce(progress->'titleUnlocked' @> '["beta-dawn-pioneer"]'::jsonb,false)
      or coalesce(progress#>'{dawnRewardV1,earned}'='true'::jsonb,false));
end
$$;
revoke all on function giftale_v2.perks() from public, anon, authenticated;
grant execute on function giftale_v2.perks() to authenticated;
create function public.giftale_v2_perks()
returns jsonb language sql stable security invoker set search_path='' as $$
  select giftale_v2.perks()
$$;
revoke all on function public.giftale_v2_perks() from public, anon, authenticated;
grant execute on function public.giftale_v2_perks() to authenticated;
-- V2 only. A profile is created when a linked adventurer opens Friends.
-- Names are shown only to parties to a request. Neither saves nor auth IDs
-- are returned by this RPC. There is no directory or lookup-by-name endpoint.
create table giftale_v2.friend_profiles (
  user_id uuid primary key references public.giftale_v2_saves(user_id) on delete cascade,
  invite text not null unique default upper(left(replace(gen_random_uuid()::text, '-', ''),16))
);
create table giftale_v2.friend_pairs (
  sender uuid references giftale_v2.friend_profiles(user_id) on delete cascade,
  receiver uuid references giftale_v2.friend_profiles(user_id) on delete cascade,
  accepted boolean not null default false,
  primary key (sender, receiver),
  check (sender <> receiver)
);
create unique index giftale_v2_friend_pair on giftale_v2.friend_pairs
  (least(sender, receiver), greatest(sender, receiver));
create index giftale_v2_friend_incoming on giftale_v2.friend_pairs (receiver);
alter table giftale_v2.friend_profiles enable row level security;
alter table giftale_v2.friend_pairs enable row level security;
revoke all on giftale_v2.friend_profiles, giftale_v2.friend_pairs from public, anon, authenticated;

create function giftale_v2.friend_action(p_op text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  peer uuid;
  mine text;
  links jsonb;
begin
  if me is null or coalesce(auth.jwt()->>'is_anonymous','true') <> 'false' then
    raise exception 'link_required';
  end if;
  if not exists (select 1 from public.giftale_v2_saves where user_id=me) then
    raise exception 'save_required';
  end if;
  if p_op='list' then
    insert into giftale_v2.friend_profiles(user_id) values (me) on conflict (user_id) do nothing;
  end if;
  select invite into mine from giftale_v2.friend_profiles where user_id=me;
  if mine is null then raise exception 'list_required'; end if;
  if p_op in ('request','accept','remove') then
    if p_code is null or p_code !~ '^[0-9A-F]{16}$' then raise exception 'invalid_code'; end if;
    select user_id into peer from giftale_v2.friend_profiles where invite=p_code;
    if peer is null or me=peer then raise exception 'invalid_code'; end if;
    -- Serialize changes to either list, including crossed invitations.
    perform 1 from giftale_v2.friend_profiles where user_id in (me,peer) order by user_id for update;
    if p_op='request' then
      if exists (select 1 from giftale_v2.friend_pairs where sender=me or receiver=me offset 49)
        or exists (select 1 from giftale_v2.friend_pairs where sender=peer or receiver=peer offset 49)
        then raise exception 'list_full'; end if;
      insert into giftale_v2.friend_pairs(sender, receiver) values (me, peer) on conflict do nothing;
      if not found then raise exception 'already_requested'; end if;
    elsif p_op='accept' then
      update giftale_v2.friend_pairs set accepted=true where sender=peer and receiver=me and not accepted;
      if not found then raise exception 'request_expired'; end if;
    else
      delete from giftale_v2.friend_pairs where (sender=me and receiver=peer) or (sender=peer and receiver=me);
    end if;
  elsif p_op is distinct from 'list' then raise exception 'invalid_operation';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'code', f.invite,
    'name', coalesce(nullif(left(s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->>'avatarName',20),''),'冒険者'),
    'status', case when e.accepted then 'friend' when e.receiver=me then 'incoming' else 'outgoing' end
  ) order by e.accepted, (e.sender=me), f.invite),'[]'::jsonb)
  into links from giftale_v2.friend_pairs e
  join giftale_v2.friend_profiles f on f.user_id=case when e.sender=me then e.receiver else e.sender end
  join public.giftale_v2_saves s on s.user_id=f.user_id
  where e.sender=me or e.receiver=me;
  return jsonb_build_object('code',mine,'links',links);
end;
$$;
revoke all on function giftale_v2.friend_action(text,text) from public, anon, authenticated;
grant execute on function giftale_v2.friend_action(text,text) to authenticated;

create function public.giftale_v2_friend(op text, code text default '')
returns jsonb language sql security invoker set search_path = '' as $$
  select giftale_v2.friend_action($1, $2)
$$;
revoke all on function public.giftale_v2_friend(text,text) from public, anon, authenticated;
grant execute on function public.giftale_v2_friend(text,text) to authenticated;
