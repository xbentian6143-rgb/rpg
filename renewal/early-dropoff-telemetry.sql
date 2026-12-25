-- Applied to production Supabase 2026-12-25; additive, no existing records changed.
alter table public.giftale_v2_funnel add column if not exists detail_stage text, add column if not exists detail_stages_seen text[] not null default '{}';
alter table public.giftale_v2_funnel add constraint giftale_funnel_detail_stage_shape check (detail_stage is null or detail_stage ~ '^[a-zA-Z0-9:_-]{1,100}$'), add constraint giftale_funnel_detail_seen_size check (cardinality(detail_stages_seen)<=128 and octet_length(detail_stages_seen::text)<=8192);
create or replace function giftale_v2.funnel_detail_seen() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' then
    new.detail_stages_seen:=array(select distinct s from unnest(old.detail_stages_seen || new.detail_stages_seen) s where s ~ '^[a-zA-Z0-9:_-]{1,100}$' order by s limit 128);
  else
    new.detail_stages_seen:=array(select distinct s from unnest(new.detail_stages_seen) s where s ~ '^[a-zA-Z0-9:_-]{1,100}$' order by s limit 128);
  end if;
  return new;
end $$;
create trigger giftale_v2_funnel_detail_seen before insert or update on public.giftale_v2_funnel for each row execute function giftale_v2.funnel_detail_seen();
