-- Maximum full-area MP efficiency. Existing best candidates are preserved; older discarded casts cannot be reconstructed.
alter table public.giftale_rune_players
 add column if not exists area_efficiency numeric(12,6) check(area_efficiency>0 and area_efficiency<=49000),
 add column if not exists area_efficiency_spell jsonb;
create index if not exists giftale_rune_area_efficiency_rank on public.giftale_rune_players(area_efficiency desc nulls last) where area_efficiency is not null;
with candidates as (
 select p.id, v.spell, round((v.spell->>'damage')::numeric*(v.spell->>'tiles')::numeric/nullif((v.spell->>'mp')::numeric,0),6) score
 from public.giftale_rune_players p cross join lateral (values(p.power_spell),(p.mp_spell),(p.efficiency_spell)) v(spell)
 where v.spell is not null and (v.spell->>'mp')::numeric>0 and (v.spell->>'tiles')::integer between 1 and 49
), best as (select distinct on(id) id,spell,score from candidates order by id,score desc)
update public.giftale_rune_players p set area_efficiency=b.score,area_efficiency_spell=b.spell from best b where p.id=b.id and (p.area_efficiency is null or b.score>p.area_efficiency);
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
  ranks := jsonb_build_object(
    'power',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and power>pow),'best',pow=curr.power,'new',new_power,'score',pow),
    'area_efficiency',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and area_efficiency>area_eff),'best',area_eff=curr.area_efficiency,'new',new_area_eff,'score',area_eff),
    'efficiency',jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players where id<>p_id and efficiency>eff),'best',eff=curr.efficiency,'new',new_eff,'score',eff),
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
 'power',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by power desc) rank, substr(id,1,6) player, power score,power_spell spell,id=p_id mine from public.giftale_rune_players where power is not null order by power desc,id limit 10)x),'[]'::jsonb),
 'area_efficiency',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by area_efficiency desc) rank,substr(id,1,6) player,area_efficiency score,area_efficiency_spell spell,id=p_id mine from public.giftale_rune_players where area_efficiency is not null order by area_efficiency desc,id limit 10)x),'[]'::jsonb),
 'efficiency',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by efficiency desc) rank,substr(id,1,6) player,efficiency score,efficiency_spell spell,id=p_id mine from public.giftale_rune_players where efficiency is not null order by efficiency desc,id limit 10)x),'[]'::jsonb),
 'discovery',coalesce((select jsonb_agg(to_jsonb(x) order by x.rank,x.player) from (select rank() over(order by cardinality(attributes) desc) rank,substr(id,1,6) player,cardinality(attributes) score,id=p_id mine from public.giftale_rune_players where cardinality(attributes)>0 order by cardinality(attributes) desc,id limit 10)x),'[]'::jsonb),
 'attributes',coalesce((select to_jsonb(attributes) from public.giftale_rune_players where id=p_id),'[]'::jsonb)
); $function$;
revoke all on function public.giftale_rune_leaderboard(text) from public, anon, authenticated;
grant execute on function public.giftale_rune_leaderboard(text) to service_role;
