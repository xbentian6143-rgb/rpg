-- Independent checkout diagnostics; no save, entitlement, order, or Stripe writes.
create table if not exists giftale_v2.checkout_telemetry (
  owner uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null,
  event text not null check (event in ('confirm_shown','confirm_click','confirm_cancel','prepare_start','prepare_error','session_ready','redirect_requested','no_redirect')),
  kind text not null check (kind in ('shop','pass','resume')),
  product text check (product ~ '^[a-zA-Z0-9_-]{1,96}$'),
  quantity integer check (quantity between 1 and 2000),
  mode text check (mode ~ '^[a-zA-Z0-9_-]{1,96}$'),
  reason text check (reason in ('cancel_button','dismiss','external_close','dialog_busy','dialog_open_error','account_changed','checkout_unavailable','shop_closed','shop_owner_changed','summary_not_ready','google_not_linked','sale_closed','product_unavailable','price_changed','membership_changed','dialog_closed','busy','network','timeout','invalid_url','pending_order','auth_required','service_unavailable','request_failed','unexpected','already_paid','no_url','invalid_quantity','invalid_mode','invalid_amount','already_owned','beta_disabled')),
  stage text check (stage in ('dialog','guard','api','redirect','unexpected')),
  order_id uuid,
  client_at timestamptz not null,
  received_at timestamptz not null default now(),
  primary key (owner, attempt_id, event)
);
alter table giftale_v2.checkout_telemetry enable row level security;
revoke all on giftale_v2.checkout_telemetry from public, anon, authenticated;
create index if not exists checkout_telemetry_received_idx on giftale_v2.checkout_telemetry(received_at desc);
-- Canonical owner is resolved server-side, not accepted from the client.
create or replace function giftale_v2.record_checkout_telemetry(arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid := giftale_v2.current_owner(); happened timestamptz;
begin
 if auth.uid() is null or me is null then raise exception 'Authentication required'; end if;
 if arg is null or jsonb_typeof(arg) <> 'object' or length(arg::text)>2048 then raise exception 'Invalid checkout telemetry'; end if;
 happened := (arg->>'client_at')::timestamptz;
 if happened is null or happened < now()-interval '8 days' or happened > now()+interval '1 day' then
   happened := now(); -- an incorrect device clock must not block subsequent events
 end if;
 insert into giftale_v2.checkout_telemetry(owner,attempt_id,event,kind,product,quantity,mode,reason,stage,order_id,client_at)
 values(me,(arg->>'attempt_id')::uuid,arg->>'event',arg->>'kind',arg->>'product',(arg->>'quantity')::integer,arg->>'mode',arg->>'reason',arg->>'stage',(arg->>'order_id')::uuid,happened)
 on conflict(owner,attempt_id,event) do nothing;
 return jsonb_build_object('ok',true);
end;
$$;
revoke all on function giftale_v2.record_checkout_telemetry(jsonb) from public, anon, authenticated;
grant execute on function giftale_v2.record_checkout_telemetry(jsonb) to authenticated;
create or replace function public.giftale_checkout_telemetry(arg jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select giftale_v2.record_checkout_telemetry(arg)
$$;
revoke all on function public.giftale_checkout_telemetry(jsonb) from public, anon, authenticated;
grant execute on function public.giftale_checkout_telemetry(jsonb) to authenticated;
