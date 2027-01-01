-- Dedicated, insert-only player channel; no writes to saves, battle state or purchases.
create table public.giftale_territory_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  minute_bucket bigint not null default floor(extract(epoch from now())/60)::bigint,
  character_id text not null check(char_length(character_id) between 1 and 160),
  source text not null check(source in ('waiting','live')),
  kind text not null check(kind in ('bug','idea','balance','other')),
  message text not null check(char_length(message)<=1000),
  image_1 text check(image_1 is null or (octet_length(image_1)<=450000 and left(image_1,4)='/9j/' and image_1 ~ '^[A-Za-z0-9+/]+={0,2}$')),
  image_2 text check(image_2 is null or (octet_length(image_2)<=450000 and left(image_2,4)='/9j/' and image_2 ~ '^[A-Za-z0-9+/]+={0,2}$')),
  check(length(btrim(message))>0 or image_1 is not null or image_2 is not null),
  unique(user_id,minute_bucket)
);
alter table public.giftale_territory_feedback enable row level security;
revoke all on public.giftale_territory_feedback from public,anon,authenticated;
grant insert (character_id,source,kind,message,image_1,image_2) on public.giftale_territory_feedback to authenticated;
grant select on public.giftale_territory_feedback to service_role;
create policy "authenticated users submit own territory feedback"
on public.giftale_territory_feedback for insert to authenticated
with check ((select auth.uid()) is not null and user_id=(select auth.uid()));
comment on table public.giftale_territory_feedback is 'Private territory beta feedback. user_id and timestamps server-assigned. Character ID is contextual client input; verify against account when interpreting. JPEG image bytes base64, max 2. Not readable by players.';
