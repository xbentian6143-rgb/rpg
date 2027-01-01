-- Ranking-only change. Keep the last published snapshot until a complete rescan.
-- No writes to saves, billing, cooperation, or sparring ledgers.
do $migration$
declare
 definition text;
 old_predicate text := $old$k=any(array['raid-fire','raid-water','raid-wind','raid-earth','raid-thunder']) as raid$old$;
 new_predicate text := $new$k ~ '^raid-(fire|water|wind|earth|thunder)(-lv[23])?$' as raid$new$;
begin
 perform pg_advisory_xact_lock(hashtextextended('giftale-guild-rank-refresh-v2',0));
 select pg_get_functiondef('giftale_guild_private.project_rank_v2(jsonb)'::regprocedure) into strict definition;
 if strpos(definition,new_predicate)>0 then return; end if;
 if strpos(definition,old_predicate)=0 or length(definition)-length(replace(definition,old_predicate,''))<>length(old_predicate) then
  raise exception 'Ranking projection baseline changed; review before applying raid expansion';
 end if;
 execute replace(definition,old_predicate,new_predicate);
 -- Force a rescan of unchanged saves as well. Only disposable ranking
 -- projection metadata is invalidated; the published snapshot remains readable.
 update giftale_guild_private.rank_projection_v2 set source_updated_at='-infinity'::timestamptz;
 update giftale_guild_private.rank_refresh_v2 set cursor_user=null, ready_to_publish=false, cycle_scanned=0, cycle_started_at=clock_timestamp() where singleton;
end
$migration$;
