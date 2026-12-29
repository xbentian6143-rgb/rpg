-- Public snapshots are refreshed no more frequently than every ten minutes.
-- The 15-second timer merely advances a bounded batch or returns immediately.
alter table giftale_guild_private.rank_refresh_v2 add column ready_to_publish boolean not null default false;
create or replace function giftale_guild_private.refresh_rank_v2(max_rows int default 100,budget_ms int default 2000) returns jsonb
language plpgsql security definer set search_path='' as $$
declare st giftale_guild_private.rank_refresh_v2; r record; payload jsonb; s jsonb; k text; n int:=0; changed int:=0;
 started timestamptz:=clock_timestamp(); latest_revision bigint; latest_updated_at timestamptz; last_uid uuid; completed boolean:=false; published boolean:=false; result_n bigint;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('giftale-guild-rank-refresh-v2',0)) then return jsonb_build_object('busy',true); end if;
 max_rows:=least(500,greatest(1,max_rows));budget_ms:=least(5000,greatest(50,budget_ms));
 select * into strict st from giftale_guild_private.rank_refresh_v2 where singleton for update;
 -- At most one published snapshot per ten minutes. The first successful
 -- full pass is published immediately. Prepare the next pass in advance.
 if st.ready_to_publish then
  if st.last_published_at is not null and st.last_published_at>now()-interval '10 minutes' then
   return jsonb_build_object('waiting',true,'next_publish_at',st.last_published_at+interval '10 minutes');
  end if;
  result_n:=giftale_guild_private.publish_rank_v2();
  update giftale_guild_private.rank_refresh_v2 set ready_to_publish=false,last_step_at=clock_timestamp(),last_step_rows=0,last_step_changed=0,cycle_started_at=clock_timestamp() where singleton;
  return jsonb_build_object('published',true,'total',result_n);
 end if;
 if st.cursor_user is null and st.last_published_at is not null and st.last_published_at>now()-interval '5 minutes' then
  return jsonb_build_object('waiting',true,'next_scan_at',st.last_published_at+interval '5 minutes');
 end if;
 last_uid:=st.cursor_user;
 -- Separate null and continuation branches so the PK range scan remains indexable.
 for r in
  select x.user_id,x.revision,x.updated_at,x.changed from (
   (select s.user_id,s.revision,s.updated_at,(p.user_id is null or p.revision<>s.revision or p.source_updated_at<>s.updated_at) changed
    from public.giftale_v2_saves s left join giftale_guild_private.rank_projection_v2 p on p.user_id=s.user_id
    where st.cursor_user is null order by s.user_id limit max_rows)
   union all
   (select s.user_id,s.revision,s.updated_at,(p.user_id is null or p.revision<>s.revision or p.source_updated_at<>s.updated_at) changed
    from public.giftale_v2_saves s left join giftale_guild_private.rank_projection_v2 p on p.user_id=s.user_id
    where st.cursor_user is not null and s.user_id>st.cursor_user order by s.user_id limit max_rows)
  ) x order by x.user_id
 loop
  if r.changed then
   -- Read the latest payload, revision and timestamp together. Never
   -- label an older payload with a newer revision or skip a concurrent saver.
   select v.payload,v.revision,v.updated_at into payload,latest_revision,latest_updated_at from public.giftale_v2_saves v where v.user_id=r.user_id;
   if found then
    k:=payload->>'activeCharacterId';
    s:=case when payload->>'edition'='giftale-v2' then giftale_guild_private.project_rank_v2(payload->'characters'->k->'progress') else null end;
    insert into giftale_guild_private.rank_projection_v2(user_id,revision,source_updated_at,character_id,summary,points)
    values(r.user_id,latest_revision,latest_updated_at,k,s,coalesce((s->>'points')::bigint,0))
    on conflict(user_id) do update set revision=excluded.revision,source_updated_at=excluded.source_updated_at,character_id=excluded.character_id,summary=excluded.summary,points=excluded.points;
    changed:=changed+1;
   end if;
  end if;
  n:=n+1;last_uid:=r.user_id;
  exit when clock_timestamp()-started>budget_ms*interval '1 millisecond';
 end loop;
 -- Existence check uses PK, not the payload; publish after reaching the end.
 if last_uid is null or not exists(select 1 from public.giftale_v2_saves where user_id>last_uid) then
  completed:=true;last_uid:=null;
  if st.last_published_at is null or st.last_published_at<=now()-interval '10 minutes' then
   result_n:=giftale_guild_private.publish_rank_v2();published:=true;
  end if;
 end if;
 update giftale_guild_private.rank_refresh_v2 set cursor_user=last_uid,ready_to_publish=completed and not published,last_step_at=clock_timestamp(),last_step_rows=n,last_step_changed=changed,
 cycle_scanned=case when completed then 0 else cycle_scanned+n end,cycle_started_at=case when completed then clock_timestamp() else cycle_started_at end
 where singleton;
 return jsonb_build_object('scanned',n,'changed',changed,'scan_completed',completed,'published',published,'total',result_n,'elapsed_ms',extract(epoch from clock_timestamp()-started)*1000);
end $$;
