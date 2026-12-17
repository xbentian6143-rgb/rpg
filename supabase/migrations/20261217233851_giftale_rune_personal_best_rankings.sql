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
 'my_best',coalesce((select jsonb_build_object(
   'power',case when p.power is not null then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players q where q.power>p.power),'score',p.power,'spell',p.power_spell) end,
   'efficiency',case when p.efficiency is not null then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players q where q.efficiency>p.efficiency),'score',p.efficiency,'spell',p.efficiency_spell) end,
   'area_efficiency',case when p.area_efficiency is not null then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players q where q.area_efficiency>p.area_efficiency),'score',p.area_efficiency,'spell',p.area_efficiency_spell) end,
   'discovery',case when cardinality(p.attributes)>0 then jsonb_build_object('rank',1+(select count(*) from public.giftale_rune_players q where cardinality(q.attributes)>cardinality(p.attributes)),'score',cardinality(p.attributes)) end
 ) from public.giftale_rune_players p where p.id=p_id),'{}'::jsonb),
 'attributes',coalesce((select to_jsonb(attributes) from public.giftale_rune_players where id=p_id),'[]'::jsonb)
); $function$;
revoke all on function public.giftale_rune_leaderboard(text) from public, anon, authenticated;
grant execute on function public.giftale_rune_leaderboard(text) to service_role;
