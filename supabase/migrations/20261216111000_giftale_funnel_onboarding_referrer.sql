-- Preserve first-touch attribution and merge bounded onboarding milestones.
-- Old rows/old clients retain their original source and may have unknown host.
alter table public.giftale_funnel
 add column referrer_host text check (
  referrer_host is null or (
   length(referrer_host) between 3 and 253
   and referrer_host ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$'
  )
 ),
 add column stages_seen text[] not null default '{}'::text[] check (
   cardinality(stages_seen) <= 17 and array_position(stages_seen,null) is null
   and stages_seen <@ array['title','concept','character_start','gender_confirm','draw','reveal','tutorial_start','tutorial_move','tutorial_skip_move','tutorial_spell','tutorial_aim','tutorial_cast','tutorial_complete','home','exploration','dungeon_attempt','dungeon_clear']::text[]
 );
grant insert(referrer_host,stages_seen),update(referrer_host,stages_seen) on public.giftale_funnel to authenticated;
create or replace function giftale_ops.funnel_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
  new.first_seen=old.first_seen;
  new.source=old.source;
  new.referrer_host=old.referrer_host;
  new.stage_rank=greatest(old.stage_rank,new.stage_rank);
  new.stages_seen=array(select distinct s from unnest(old.stages_seen||new.stages_seen) as t(s) order by s);
 else
  new.stages_seen=array(select distinct s from unnest(new.stages_seen) as t(s) order by s);
 end if;
 new.last_seen=clock_timestamp();
 return new;
end $$;
revoke all on function giftale_ops.funnel_stamp() from public,anon,authenticated;
