create or replace function giftale_ops.guard_character_binding() returns trigger language plpgsql security definer set search_path='' as $$
declare expected_seed text; actual_seed text; old_seed text; new_progress jsonb; old_progress jsonb;
begin
 if auth.uid() is null then return new; end if;
 new_progress:=new.payload->'characters'->(new.payload->>'activeCharacterId')->'progress';
 if tg_op='UPDATE' then old_progress:=old.payload->'characters'->(old.payload->>'activeCharacterId')->'progress'; end if;
 select d.payload->'progress'->'learning'->>'seed' into expected_seed from public.giftale_initial_draws d where d.user_id=new.user_id;
 actual_seed:=new_progress->'learning'->>'seed';
 if expected_seed is not null and (coalesce(new_progress->>'giftaleIntro','') not in ('concept','gender','') or coalesce(old_progress->>'giftaleIntro','') not in ('concept','gender','') or new_progress->>'serverDrawVersion' is not null or old_progress->>'serverDrawVersion' is not null) and not exists(select 1 from jsonb_each(new.payload->'characters') c where c.value->'progress'->'learning'->>'seed'=expected_seed) then
 raise exception 'save character does not match account draw' using errcode='23514';
 end if;
 if tg_op='UPDATE' then
 old_seed:=old_progress->'learning'->>'seed';
 if coalesce(old_progress->>'giftaleIntro','') in ('reveal','done') and old.payload->>'activeCharacterId'=new.payload->>'activeCharacterId' and old_seed is distinct from actual_seed then raise exception 'save character seed changed' using errcode='23514'; end if;
 end if;
 if tg_op='INSERT' or old.payload->>'activeCharacterId' is distinct from new.payload->>'activeCharacterId' then
 if exists(select 1 from public.giftale_saves s where s.user_id<>new.user_id and s.payload->'characters' ? (new.payload->>'activeCharacterId')) then raise exception 'save character belongs to another account' using errcode='23514'; end if;
 end if;
 return new;
end $$;
revoke all on function giftale_ops.guard_character_binding() from public,anon,authenticated;
