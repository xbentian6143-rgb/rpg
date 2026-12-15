create table public.giftale_funnel (
 user_id uuid primary key references auth.users(id) on delete cascade,
 source text not null check(source in ('direct','x','google','other_search','social','other','campaign')),
 last_stage text not null check(length(last_stage) between 1 and 100 and last_stage ~ '^[a-zA-Z0-9:_-]+$'),
 stage_rank smallint not null check(stage_rank between 0 and 5),
 version text not null check(version ~ '^[0-9]{1,6}(-dev)?$'),
 first_seen timestamptz not null default now(),
 last_seen timestamptz not null default now()
);
alter table public.giftale_funnel enable row level security;
revoke all on public.giftale_funnel from public,anon,authenticated;
grant select on public.giftale_funnel to authenticated;
grant insert(user_id,source,last_stage,stage_rank,version), update(user_id,source,last_stage,stage_rank,version) on public.giftale_funnel to authenticated;
create policy funnel_read on public.giftale_funnel for select to authenticated using ((select auth.uid())=user_id);
create policy funnel_insert on public.giftale_funnel for insert to authenticated with check ((select auth.uid())=user_id);
create policy funnel_update on public.giftale_funnel for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create function giftale_ops.funnel_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
  new.first_seen=old.first_seen; new.source=old.source;
  new.stage_rank=greatest(old.stage_rank,new.stage_rank);
 end if;
 new.last_seen=clock_timestamp();
 return new;
end $$;
revoke all on function giftale_ops.funnel_stamp() from public,anon,authenticated;
create trigger giftale_funnel_stamp before insert or update on public.giftale_funnel for each row execute function giftale_ops.funnel_stamp();