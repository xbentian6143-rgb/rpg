create or replace function giftale_ops.guard_save_account_owner() returns trigger language plpgsql security definer set search_path='' as $$
declare new_owner text; old_owner text; c record; next_progress jsonb;
begin
 if auth.uid() is null then return new; end if;
 new_owner:=new.payload->'account'->>'id';
 if new_owner is not null and new_owner<>new.user_id::text then raise exception 'payload account owner mismatch' using errcode='23514'; end if;
 if tg_op='UPDATE' then
  old_owner:=old.payload->'account'->>'id';
  if old_owner is not null and new_owner is distinct from old_owner then raise exception 'bound account owner changed' using errcode='23514'; end if;
  for c in select key,value from jsonb_each(old.payload->'characters') loop
   if coalesce(c.value->'progress'->>'giftaleIntro','') in ('reveal','done') then
    next_progress:=new.payload->'characters'->c.key->'progress';
    if next_progress is null or next_progress->'learning'->>'seed' is distinct from c.value->'progress'->'learning'->>'seed' then raise exception 'existing adventure replaced' using errcode='23514'; end if;
   end if;
  end loop;
 end if;
 return new;
end $$;
revoke all on function giftale_ops.guard_save_account_owner() from public,anon,authenticated;
create trigger giftale_save_account_owner before insert or update on public.giftale_saves for each row execute function giftale_ops.guard_save_account_owner();
