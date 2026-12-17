-- Anonymous laboratory leaderboard. No game account linkage; only the service role can access the table.
create table if not exists public.giftale_rune_players (
 id text primary key check (id ~ '^[0-9a-f]{64}$'),
 attributes text[] not null default '{}',
 power integer check (power between 1 and 1000), power_spell jsonb,
 mp integer check (mp between 1 and 1000), mp_spell jsonb,
 efficiency numeric(12,6) check (efficiency > 0 and efficiency <= 1000), efficiency_spell jsonb,
 window_start timestamptz not null default now(), window_casts integer not null default 0 check(window_casts >= 0), updated_at timestamptz not null default now()
);
alter table public.giftale_rune_players enable row level security;
revoke all on public.giftale_rune_players from public, anon, authenticated;
grant select, insert, update on public.giftale_rune_players to service_role;
create index if not exists giftale_rune_power_rank on public.giftale_rune_players(power desc nulls last) where power is not null;
create index if not exists giftale_rune_mp_rank on public.giftale_rune_players(mp asc nulls last) where mp is not null;
create index if not exists giftale_rune_efficiency_rank on public.giftale_rune_players(efficiency desc nulls last) where efficiency is not null;
create index if not exists giftale_rune_discovery_rank on public.giftale_rune_players((cardinality(attributes)) desc);
CREATE OR REPLACE FUNCTION public.giftale_rune_submit(p_id text, p_spell jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  old public.giftale_rune_players%rowtype;
  curr public.giftale_rune_players%rowtype;
  pow integer := (p_spell->>'damage')::integer;
  cost integer := (p_spell->>'mp')::integer;
  attr text := p_spell->>'core';
  eff numeric(12,6);
  new_power boolean; new_mp boolean; new_eff boolean; new_attr boolean;
  ranks jsonb;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{64}$' or pow is null or cost is null or pow not between 1 and 1000 or cost not between 1 and 1000 or attr is null or attr not in ('fire','water','wind','earth','thunder','blast','ice','lava','plant','light','dark','poison','crystal','magnet','sound','gravity','time','life','void') then
    raise exception 'invalid result';
  end if;
  eff := round(pow::numeric/cost,6);
  insert into public.giftale_rune_players(id) values (p_id) on conflict do nothing;
  select * into old from public.giftale_rune_players where id=p_id for update;
  if old.window_start > now()-interval '1 hour' and old.window_casts >= 180 then
    return jsonb_build_object('error','rate_limit');
  end if;
  new_power := old.power is null or pow>old.power;
  new_mp := old.mp is null or cost<old.mp;
  new_eff := old.efficiency is null or eff>old.efficiency;
  new_attr := not (attr=any(old.attributes));
  update public.giftale_rune_players set
    power=case when new_power then pow else old.power end,
    power_spell=case when new_power then p_spell else old.power_spell end,
    mp=case when new_mp then cost else old.mp end,
    mp_spell=case when new_mp then p_spell else old.mp_spell end,
    efficiency=case when new_eff then eff else old.efficiency end,
    efficiency_spell=case when new_eff then p_spell else old.efficiency_spell end,
    attributes=case when new_attr then array_append(old.attributes,attr) else old.attributes end,
    window_start=case when old.window_start<=now()-interval '1 hour' then now() else old.window_start end,
    window_casts=case when old.window_start<=now()-interval '1 hour' then 1 else old.window_casts+1 end,
    updated_at=now()
  where id=p_id returning * into curr;
  ranks := jsonb_build_object(
    'power',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and power>pow),'best',pow=curr.power,'new',new_power),
    'mp',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and mp<cost),'best',cost=curr.mp,'new',new_mp),
    'efficiency',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and efficiency>eff),'best',eff=curr.efficiency,'new',new_eff),
    'discovery',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and cardinality(attributes)>cardinality(curr.attributes)),'best',true,'new',new_attr)
  );
  return jsonb_build_object('ranks',ranks,'discovered',cardinality(curr.attributes),'attributes',curr.attributes,'newAttribute',new_attr);
end; $function$;
revoke all on function public.giftale_rune_submit(text,jsonb) from public, anon, authenticated;
grant execute on function public.giftale_rune_submit(text,jsonb) to service_role;
CREATE OR REPLACE FUNCTION public.giftale_rune_leaderboard(p_id text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
select jsonb_build_object(
 'power',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by power desc) rank, substr(id,1,6) player, power score,power_spell spell,id=p_id mine from public.giftale_rune_players where power is not null order by power desc,id limit 10)x),'[]'::jsonb),
 'mp',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by mp asc) rank,substr(id,1,6) player,mp score,mp_spell spell,id=p_id mine from public.giftale_rune_players where mp is not null order by mp asc,id limit 10)x),'[]'::jsonb),
 'efficiency',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by efficiency desc) rank,substr(id,1,6) player,efficiency score,efficiency_spell spell,id=p_id mine from public.giftale_rune_players where efficiency is not null order by efficiency desc,id limit 10)x),'[]'::jsonb),
 'discovery',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by cardinality(attributes) desc) rank,substr(id,1,6) player,cardinality(attributes) score,id=p_id mine from public.giftale_rune_players where cardinality(attributes)>0 order by cardinality(attributes) desc,id limit 10)x),'[]'::jsonb),
 'attributes',coalesce((select to_jsonb(attributes) from public.giftale_rune_players where id=p_id),'[]'::jsonb)
); $function$;
revoke all on function public.giftale_rune_leaderboard(text) from public, anon, authenticated;
grant execute on function public.giftale_rune_leaderboard(text) to service_role;
