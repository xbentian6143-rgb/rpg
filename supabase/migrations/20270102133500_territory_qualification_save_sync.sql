-- Persist Chapter 6 qualification when the authoritative v2 save is committed.
-- Uses the same completion and home-side checks as join_training; does not assign,
-- transfer or restore a brigade, modify the save, or open a campaign.
create or replace function giftale_territory_private.completed_training_home(p_progress jsonb)
returns text
language sql
immutable
strict
set search_path to ''
as $$
 select case when pg_catalog.jsonb_typeof(p_progress) = 'object'
  and coalesce(p_progress->'records'->'world-tree','null'::jsonb) not in ('null'::jsonb,'false'::jsonb,'0'::jsonb)
  and coalesce(p_progress->>'level','') ~ '^[0-9]{1,6}$'
  and p_progress->'territoryChapter6V1'->>'version'='1'
  and p_progress->'territoryChapter6V1'->>'tutorial'='true'
  and p_progress->'territoryChapter6V1'->>'chapter'='done'
  and p_progress->'territoryChapter6V1'->'players'->'trainee'->>'side' in ('A','B')
  and p_progress->'territoryChapter6V1'->>'winner'=p_progress->'territoryChapter6V1'->'players'->'trainee'->>'side'
 then p_progress->'territoryChapter6V1'->'players'->'trainee'->>'side' end
$$;
revoke all on function giftale_territory_private.completed_training_home(jsonb) from public, anon, authenticated;

create or replace function giftale_territory_private.sync_qualification_from_save()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
 cid text := new.payload->>'activeCharacterId';
 home text;
begin
 home := giftale_territory_private.completed_training_home(new.payload->'characters'->cid->'progress');
 if home is null then return new; end if;
 if not coalesce((select registration_open from giftale_territory_private.stage1_control where id=1),false) then
   return new;
 end if;
 update giftale_territory_private.memberships m
 set qualified_at=now()
 where m.user_id=new.user_id and m.character_id=cid and m.home_side=home
   and m.qualified_at is null;
 return new;
end
$$;
revoke all on function giftale_territory_private.sync_qualification_from_save() from public, anon, authenticated;

create trigger giftale_territory_qualification_after_save
after insert or update of payload on public.giftale_v2_saves
for each row
when ((new.payload->'characters'->(new.payload->>'activeCharacterId')->'progress'->'territoryChapter6V1'->>'chapter') = 'done')
execute function giftale_territory_private.sync_qualification_from_save();

-- Also reconcile already persisted, eligible completions that missed the RPC.
update giftale_territory_private.memberships m
set qualified_at=now()
from public.giftale_v2_saves s
where m.user_id=s.user_id and m.character_id=s.payload->>'activeCharacterId'
 and m.qualified_at is null
 and m.home_side=giftale_territory_private.completed_training_home(s.payload->'characters'->m.character_id->'progress')
 and coalesce((select registration_open from giftale_territory_private.stage1_control where id=1),false);
