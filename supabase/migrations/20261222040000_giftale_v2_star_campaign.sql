-- Release rewards belong to a V2 account, independently of the first save,
-- later save restores, and all beta claims. The switch also gates day counts.
-- To close: update giftale_v2.star_campaign_settings set active=false where singleton;
create table giftale_v2.star_campaign_settings (
  singleton boolean primary key default true check (singleton),
  active boolean not null
);
insert into giftale_v2.star_campaign_settings(active) values (true);

create table giftale_v2.star_campaign (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_day date,
  days integer not null default 0 check (days >= 0),
  x_visited boolean not null default false,
  mugen_visited boolean not null default false,
  claimed text[] not null default '{}' check (
    claimed <@ array['hat','outfit','footwear','cape','held','aura'] and cardinality(claimed)<=6
  )
);
alter table giftale_v2.star_campaign_settings enable row level security;
alter table giftale_v2.star_campaign enable row level security;
revoke all on giftale_v2.star_campaign_settings, giftale_v2.star_campaign
  from public, anon, authenticated, service_role;

create function giftale_v2.star_campaign_action(p_op text, p_item text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
  me uuid := auth.uid();
  enabled boolean;
  state giftale_v2.star_campaign%rowtype;
  today date;
  records jsonb;
  first_clear boolean;
  second_clear boolean;
  changed boolean := false;
begin
  if p_op is null or p_op not in ('status','x','mugen','claim')
     or (p_op <> 'claim' and p_item is not null) then raise exception 'invalid_operation'; end if;
  if p_op='claim' and (p_item is null or p_item not in ('hat','outfit','footwear','cape','held','aura'))
    then raise exception 'invalid_item'; end if;

  -- Signed-in guests and linked players both use authenticated JWTs. Serialize
  -- with V2 session replacement and campaign closure for the entire RPC.
  perform 1 from public.giftale_v2_play_sessions s
    where s.user_id=me and s.session_id::text=auth.jwt()->>'session_id' for share;
  if not found then raise exception 'session_required'; end if;
  select active into enabled from giftale_v2.star_campaign_settings where singleton for share;
  enabled := coalesce(enabled,false);
  if enabled then
    insert into giftale_v2.star_campaign(user_id) values(me) on conflict(user_id) do nothing;
  end if;
  select * into state from giftale_v2.star_campaign where user_id=me for update;
  if not found then
    state.days:=0;
    state.x_visited:=false;
    state.mugen_visited:=false;
    state.claimed:='{}';
  end if;

  -- As in co-op, a cleared stage has a record object on the active character.
  -- The first status call may precede creation of the cloud save.
  select s.payload->'characters'->(s.payload->>'activeCharacterId')#>'{progress,records}'
    into records from public.giftale_v2_saves s where s.user_id=me;
  first_clear := coalesce(jsonb_typeof(records->'grass-cave')='object',false);
  second_clear := coalesce(jsonb_typeof(records->'sky-tower')='object',false);

  if enabled then
    -- Read the day after locking this account, including across JST midnight.
    today := (clock_timestamp() at time zone 'Asia/Tokyo')::date;
    if state.last_day is null or state.last_day < today then
      state.last_day := today;
      state.days := state.days+1;
      changed := true;
    end if;
    -- These flags record a link visit only. No follow or review is required.
    if p_op='x' and not state.x_visited then
      state.x_visited:=true;
      changed:=true;
    elsif p_op='mugen' and not state.mugen_visited then
      state.mugen_visited:=true;
      changed:=true;
    end if;
  elsif p_op not in ('status','claim') then
    raise exception 'campaign_closed';
  end if;

  -- An already earned reward remains readable even after closure or restore.
  if p_op='claim' and not (p_item=any(state.claimed)) then
    if not enabled then raise exception 'campaign_closed'; end if;
    if not (case p_item
      when 'hat' then state.x_visited
      when 'outfit' then state.days>=3
      when 'footwear' then state.mugen_visited
      when 'cape' then state.days>=7 or second_clear
      when 'held' then first_clear
      when 'aura' then state.claimed @> array['hat','outfit','footwear','cape','held']
      else false end) then raise exception 'not_eligible'; end if;
    state.claimed:=array_append(state.claimed,p_item);
    changed:=true;
  end if;
  if changed then
    update giftale_v2.star_campaign set last_day=state.last_day, days=state.days,
      x_visited=state.x_visited, mugen_visited=state.mugen_visited, claimed=state.claimed
      where user_id=me;
  end if;
  return jsonb_build_object('claimed',state.claimed,'x',state.x_visited,'mugen',state.mugen_visited,
    'days',state.days,'first',first_clear,'second',second_clear,'active',enabled);
end
$fn$;

create function public.giftale_v2_star_campaign(op text default 'status',item text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select giftale_v2.star_campaign_action($1,$2)
$$;
revoke all on function giftale_v2.star_campaign_action(text,text), public.giftale_v2_star_campaign(text,text)
  from public, anon, authenticated, service_role;
grant execute on function giftale_v2.star_campaign_action(text,text), public.giftale_v2_star_campaign(text,text)
  to authenticated;
