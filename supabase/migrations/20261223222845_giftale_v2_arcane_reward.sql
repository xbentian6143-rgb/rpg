-- Each receipt is permanent and belongs to the immutable adventure owner,
-- not the current Google login. No cascade deletion makes old receipts non-reusable.
create table giftale_v2.arcane_reward_receipts (
  jti text primary key check (jti ~ '^[A-Za-z0-9_-]{43}$'),
  owner_id uuid not null unique,
  received_at timestamptz not null default now()
);
alter table giftale_v2.arcane_reward_receipts enable row level security;
revoke all on giftale_v2.arcane_reward_receipts from public,anon,authenticated,service_role;

-- ONLY the Edge Function can call this, after verifying a user JWT and,
-- on redemption, the Rune ES256 proof. Resolve the immutable adventure again
-- under the same lock as Google account transfer. No direct client writes.
create function giftale_v2.arcane_reward_action(p_login uuid,p_session uuid,p_owner uuid,p_jti text)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare me uuid; existing_owner uuid; progress jsonb;
begin
 if p_login is null or p_session is null or p_owner is null then raise exception 'session_required'; end if;
 -- Prevent a login reassignment between owner verification and redemption.
 if p_jti is not null then perform pg_advisory_xact_lock(714109802); end if;
 me := giftale_v2.resolve_login(p_login);
 if me is null or me is distinct from p_owner then raise exception 'owner_changed'; end if;
 perform 1 from auth.sessions where id=p_session and user_id=p_login for share;
 if not found then raise exception 'session_required'; end if;
 perform 1 from public.giftale_v2_play_sessions where user_id=me and session_id=p_session for share;
 if not found then raise exception 'session_required'; end if;
 if p_jti is null then
   return jsonb_build_object('result','status','owned',exists(select 1 from giftale_v2.arcane_reward_receipts where owner_id=me));
 end if;
 if p_jti !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'invalid_proof'; end if;
 -- On reload or retry, the same claim returns success without changing ownership.
 select owner_id into existing_owner from giftale_v2.arcane_reward_receipts where jti=p_jti;
 if found then return jsonb_build_object('result',case when existing_owner=me then 'already_redeemed_here' else 'already_redeemed_elsewhere' end,'owned',exists(select 1 from giftale_v2.arcane_reward_receipts where owner_id=me)); end if;
 if exists(select 1 from giftale_v2.arcane_reward_receipts where owner_id=me) then return jsonb_build_object('result','already_owned','owned',true); end if;
 select payload->'characters'->(payload->>'activeCharacterId')->'progress'
 into progress from public.giftale_v2_saves where user_id=me for share;
 if not found or not (coalesce(progress->>'tutorialCompleteV2'='true',false) or coalesce(jsonb_typeof(progress->'records'->'grass-cave')='object',false)) then
   return jsonb_build_object('result','adventure_not_ready','owned',false);
 end if;
 -- The receipt is the entitlement itself; no second table or save JSON mutation.
 insert into giftale_v2.arcane_reward_receipts(jti,owner_id) values(p_jti,me) on conflict do nothing;
 if found then return jsonb_build_object('result','redeemed','owned',true); end if;
 select owner_id into existing_owner from giftale_v2.arcane_reward_receipts where jti=p_jti;
 if found then return jsonb_build_object('result',case when existing_owner=me then 'already_redeemed_here' else 'already_redeemed_elsewhere' end,'owned',exists(select 1 from giftale_v2.arcane_reward_receipts where owner_id=me)); end if;
 return jsonb_build_object('result','already_owned','owned',true);
end
$fn$;
revoke all on function giftale_v2.arcane_reward_action(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function giftale_v2.arcane_reward_action(uuid,uuid,uuid,text) to service_role;
create function public.giftale_v2_arcane_reward_action(p_login uuid,p_session uuid,p_owner uuid,p_jti text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select giftale_v2.arcane_reward_action($1,$2,$3,$4)
$$;
revoke all on function public.giftale_v2_arcane_reward_action(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant usage on schema giftale_v2 to service_role;
grant execute on function public.giftale_v2_arcane_reward_action(uuid,uuid,uuid,text) to service_role;
