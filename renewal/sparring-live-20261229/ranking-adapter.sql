-- After asynchronous ranking migration. Resolve an opaque ranked target using
-- the indexed published table, retaining the earlier cache during first scan.
create or replace function public.giftale_spar_live_target(login uuid,sid uuid,target_key text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ctx jsonb:=giftale_spar_live.context(login,sid); s public.giftale_v2_saves; u uuid;
begin
 select user_id into u from giftale_guild_private.rank_published_v2 where rival_key=target_key;
 if u is null and not exists(select 1 from giftale_guild_private.rank_refresh_v2 where singleton and last_published_at is not null) then
  select (x->>'uid')::uuid into u from giftale_guild_private.cache c cross join lateral jsonb_array_elements(c.rows) x
  where c.singleton and giftale_guild_private.rival_key_v2((x->>'uid')::uuid)=target_key limit 1;
 end if;
 if u is null or u=(ctx->>'owner')::uuid then raise exception 'target unavailable'; end if;
 select * into strict s from public.giftale_v2_saves where user_id=u;
 return jsonb_build_object('owner',u,'character',s.payload->>'activeCharacterId','revision',s.revision,'payload',s.payload,'theme',giftale_spar_live.theme(u,s.payload));
end $$;
-- Keep publicly exposed entrypoint invoker; authorization and private table
-- access are checked in the non-exposed schema, just like the original RPC.
create function giftale_guild_private.ranking_sparring_v2() returns jsonb
language sql stable security definer set search_path='' as $$
 select giftale_guild_private.read_rank_v2(giftale_v2.current_owner(),true)
$$;
revoke all on function giftale_guild_private.ranking_sparring_v2() from public,anon,authenticated;
grant execute on function giftale_guild_private.ranking_sparring_v2() to authenticated;
create or replace function public.giftale_spar_live_ranking() returns jsonb
language sql stable security invoker set search_path='' as $$
 select giftale_guild_private.ranking_sparring_v2()
$$;
revoke all on function public.giftale_spar_live_ranking() from public,anon;
grant execute on function public.giftale_spar_live_ranking() to authenticated;
