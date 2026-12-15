create schema if not exists giftale_ops;
revoke all on schema giftale_ops from public, anon, authenticated;
create table giftale_ops.save_previous (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null,
 payload jsonb not null,
 captured_at timestamptz not null default now()
);
alter table giftale_ops.save_previous enable row level security;
revoke all on giftale_ops.save_previous from public, anon, authenticated;
create function giftale_ops.guard_save() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null then
  if new.user_id is distinct from auth.uid() then raise exception 'save owner mismatch' using errcode='42501'; end if;
  if tg_op='INSERT' then
   if new.revision<>1 then raise exception 'invalid initial revision' using errcode='23514'; end if;
  else
   if new.user_id is distinct from old.user_id or new.revision<>old.revision+1 then raise exception 'invalid save revision' using errcode='23514'; end if;
  end if;
  if (new.payload->>'schemaVersion') is distinct from '1'
    or jsonb_typeof(new.payload->'characters') is distinct from 'object'
    or jsonb_typeof(new.payload->'characters'->(new.payload->>'activeCharacterId')->'progress') is distinct from 'object'
  then raise exception 'invalid save structure' using errcode='23514'; end if;
 end if;
 if tg_op='UPDATE' and old.payload is distinct from new.payload then
  insert into giftale_ops.save_previous(user_id,revision,payload,captured_at)
  values(old.user_id,old.revision,old.payload,clock_timestamp())
  on conflict(user_id) do update set revision=excluded.revision,payload=excluded.payload,captured_at=excluded.captured_at;
 end if;
 new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function giftale_ops.guard_save() from public, anon, authenticated;
create trigger giftale_save_guard before insert or update on public.giftale_saves
for each row execute function giftale_ops.guard_save();