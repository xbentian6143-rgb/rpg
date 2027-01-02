-- Development pilot only; move to a CLI-generated reviewed migration after
-- verifying actual GameKit certificates, broker sign-in and deletion behavior.
begin;
create table public.giftale_ios_gc_bindings (
  subject text primary key check(subject ~ '^[a-f0-9]{64}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.giftale_ios_gc_proofs (
  proof_hash text primary key check(proof_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.giftale_ios_gc_bindings enable row level security;
alter table public.giftale_ios_gc_proofs enable row level security;
revoke all on public.giftale_ios_gc_bindings,public.giftale_ios_gc_proofs from public,anon,authenticated;
grant select,insert on public.giftale_ios_gc_bindings,public.giftale_ios_gc_proofs to service_role;
-- Keep the existing canonical owner/transfer mechanism unchanged. Game Center
-- must fail closed if the linked Auth login has later been rebound or revoked.
create function giftale_v2.ios_gc_resolve_owner(login uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select giftale_v2.resolve_login(login) $$;
revoke all on function giftale_v2.ios_gc_resolve_owner(uuid) from public,anon,authenticated;
grant execute on function giftale_v2.ios_gc_resolve_owner(uuid) to service_role;
create function public.giftale_ios_gc_owner(login uuid)
returns uuid language sql stable security invoker set search_path = ''
as $$ select giftale_v2.ios_gc_resolve_owner(login) $$;
revoke all on function public.giftale_ios_gc_owner(uuid) from public,anon,authenticated;
grant execute on function public.giftale_ios_gc_owner(uuid) to service_role;
commit;
