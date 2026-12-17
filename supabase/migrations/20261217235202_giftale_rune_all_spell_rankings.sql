-- Each distinct resultant spell per visitor is ranked globally, including their own prior spells.
-- Historical non-best casts were not stored; backfill retained candidates only.
create table if not exists public.giftale_rune_spells (
  player_id text not null references public.giftale_rune_players(id) on delete cascade,
  spell jsonb not null,
  power integer generated always as ((spell->>'damage')::integer) stored not null,
  efficiency numeric(12,6) generated always as (round((spell->>'damage')::numeric/nullif((spell->>'mp')::numeric,0),6)) stored not null,
  area_efficiency numeric(12,6) generated always as (round((spell->>'damage')::numeric*(spell->>'tiles')::numeric/nullif((spell->>'mp')::numeric,0),6)) stored not null,
  created_at timestamptz not null default now(),
  primary key(player_id,spell),
  check(power between 1 and 1000 and (spell->>'mp')::integer between 1 and 1000 and (spell->>'tiles')::integer between 1 and 49)
);
alter table public.giftale_rune_spells enable row level security;
revoke all on public.giftale_rune_spells from public, anon, authenticated;
grant select,insert on public.giftale_rune_spells to service_role;
create index if not exists giftale_rune_spells_power_rank on public.giftale_rune_spells(power desc);
create index if not exists giftale_rune_spells_efficiency_rank on public.giftale_rune_spells(efficiency desc);
create index if not exists giftale_rune_spells_area_rank on public.giftale_rune_spells(area_efficiency desc);
insert into public.giftale_rune_spells(player_id,spell)
select p.id,jsonb_set(v.spell,'{name}',to_jsonb(regexp_replace(v.spell->>'name','[[:space:]]+[0-9]+$','')))
from public.giftale_rune_players p cross join lateral (values(p.power_spell),(p.mp_spell),(p.efficiency_spell),(p.area_efficiency_spell)) v(spell)
where v.spell is not null and v.spell->>'name' is not null and (v.spell->>'mp')::integer between 1 and 1000 and (v.spell->>'damage')::integer between 1 and 1000 and (v.spell->>'tiles')::integer between 1 and 49
on conflict do nothing;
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
  tiles integer := (p_spell->>'tiles')::integer;
  eff numeric(12,6);
  area_eff numeric(12,6);
  new_power boolean; new_area_eff boolean; new_eff boolean; new_attr boolean;
  ranks jsonb;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{64}$' or pow is null or cost is null or pow not between 1 and 1000 or cost not between 1 and 1000 or tiles is null or tiles not between 1 and 49 or attr is null or attr not in ('fire','water','wind','earth','thunder','blast','ice','lava','plant','light','dark','poison','crystal','magnet','sound','gravity','time','life','void') then
    raise exception 'invalid result';
  end if;
  eff := round(pow::numeric/cost,6);
  area_eff := round(pow::numeric*tiles/cost,6);
  insert into public.giftale_rune_players(id) values (p_id) on conflict do nothing;
  select * into old from public.giftale_rune_players where id=p_id for update;
  if old.window_start > now()-interval '1 hour' and old.window_casts >= 180 then
    return jsonb_build_object('error','rate_limit');
  end if;
  new_power := old.power is null or pow>old.power;
  new_area_eff := old.area_efficiency is null or area_eff>old.area_efficiency;
  new_eff := old.efficiency is null or eff>old.efficiency;
  new_attr := not (attr=any(old.attributes));
  update public.giftale_rune_players set
    power=case when new_power then pow else old.power end,
    power_spell=case when new_power then p_spell else old.power_spell end,
    area_efficiency=case when new_area_eff then area_eff else old.area_efficiency end,
    area_efficiency_spell=case when new_area_eff then p_spell else old.area_efficiency_spell end,
    efficiency=case when new_eff then eff else old.efficiency end,
    efficiency_spell=case when new_eff then p_spell else old.efficiency_spell end,
    attributes=case when new_attr then array_append(old.attributes,attr) else old.attributes end,
    window_start=case when old.window_start<=now()-interval '1 hour' then now() else old.window_start end,
    window_casts=case when old.window_start<=now()-interval '1 hour' then 1 else old.window_casts+1 end,
    updated_at=now()
  where id=p_id returning * into curr;
  insert into public.giftale_rune_spells(player_id,spell) values(p_id,p_spell) on conflict do nothing;
  ranks := jsonb_build_object(
    'power',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_spells where power>pow),'best',pow=curr.power,'new',new_power,'score',pow),
    'area_efficiency',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_spells where area_efficiency>area_eff),'best',area_eff=curr.area_efficiency,'new',new_area_eff,'score',area_eff),
    'efficiency',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_spells where efficiency>eff),'best',eff=curr.efficiency,'new',new_eff,'score',eff),
    'discovery',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and cardinality(attributes)>cardinality(curr.attributes)),'best',true,'new',new_attr,'score',cardinality(curr.attributes))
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
 'power',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by power desc) rank,substr(player_id,1,6) player,power score,spell,player_id=p_id mine from public.giftale_rune_spells order by power desc,player_id,spell limit 10)x),'[]'::jsonb),
 'area_efficiency',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by area_efficiency desc) rank,substr(player_id,1,6) player,area_efficiency score,spell,player_id=p_id mine from public.giftale_rune_spells order by area_efficiency desc,player_id,spell limit 10)x),'[]'::jsonb),
 'efficiency',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by efficiency desc) rank,substr(player_id,1,6) player,efficiency score,spell,player_id=p_id mine from public.giftale_rune_spells order by efficiency desc,player_id,spell limit 10)x),'[]'::jsonb),
 'discovery',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by cardinality(attributes) desc) rank,substr(id,1,6) player,cardinality(attributes) score,id=p_id mine from public.giftale_rune_players where cardinality(attributes)>0 order by cardinality(attributes) desc,id limit 10)x),'[]'::jsonb),
 'my_best',coalesce((select jsonb_build_object(
   'power',case when p.power is not null then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_spells q where q.power>p.power),'score',p.power,'spell',p.power_spell) end,
   'efficiency',case when p.efficiency is not null then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_spells q where q.efficiency>p.efficiency),'score',p.efficiency,'spell',p.efficiency_spell) end,
   'area_efficiency',case when p.area_efficiency is not null then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_spells q where q.area_efficiency>p.area_efficiency),'score',p.area_efficiency,'spell',p.area_efficiency_spell) end,
   'discovery',case when cardinality(p.attributes)>0 then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players q where cardinality(q.attributes)>cardinality(p.attributes)),'score',cardinality(p.attributes)) end
 ) from public.giftale_rune_players p where p.id=p_id),'{}'::jsonb),
 'attributes',coalesce((select to_jsonb(attributes) from public.giftale_rune_players where id=p_id),'[]'::jsonb)
); $function$;
revoke all on function public.giftale_rune_leaderboard(text) from public, anon, authenticated;
grant execute on function public.giftale_rune_leaderboard(text) to service_role;
