-- Independent, idempotent telemetry: no writes to saves, purchases, reads or notices.
create table if not exists giftale_store.notice_popup_events (
  uid uuid not null references auth.users(id) on delete cascade,
  notice_id uuid not null references giftale_store.notices(id) on delete cascade,
  popup_id uuid not null,
  shown_at timestamptz not null default now(),
  response text check (response in ('dismiss','open')),
  responded_at timestamptz,
  primary key (uid, notice_id, popup_id),
  check ((response is null) = (responded_at is null))
);
alter table giftale_store.notice_popup_events enable row level security;
revoke all on giftale_store.notice_popup_events from public, anon, authenticated;

-- Private implementation, like the existing canonical-owner personal notice API.
-- Older development databases may not yet have recipient_id: return unsupported
-- instead of changing how their legacy mailbox works or exposing global notices.
create or replace function giftale_store.popup_telemetry(op text, arg jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := giftale_v2.current_owner();
  ids uuid[];
  pid uuid;
  result jsonb;
begin
  if auth.uid() is null or me is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from information_schema.columns
     where table_schema='giftale_store' and table_name='notices' and column_name='recipient_id'
  ) then return jsonb_build_object('supported',false); end if;

  if op = 'summary' then
    select coalesce(jsonb_agg(n.id order by n.published_at,n.id),'[]'::jsonb)
      into result from giftale_store.notices n
      where n.recipient_id=me and n.active and n.published_at<=now()
        and (n.expires_at is null or n.expires_at>now())
        and not exists(select 1 from giftale_store.reads r where r.uid=me and r.notice_id=n.id and r.read_at is not null);
    return jsonb_build_object('supported',true,'unread',jsonb_array_length(result),'notice_ids',result);
  end if;

  if op is null or op not in ('shown','dismiss','open') then raise exception 'Invalid popup action'; end if;
  if jsonb_typeof(arg->'notice_ids') is distinct from 'array' then raise exception 'Invalid notice IDs'; end if;
  if jsonb_array_length(arg->'notice_ids') not between 1 and 100 then raise exception 'Invalid notice count'; end if;
  pid := (arg->>'popup_id')::uuid;
  if pid is null then raise exception 'Missing popup ID'; end if;
  select array_agg(distinct x::uuid) into ids from jsonb_array_elements_text(arg->'notice_ids') as j(x);

  -- Only a notice owned by the authenticated canonical player can be recorded.
  -- A click implies a display, so lost/out-of-order display requests cannot
  -- create a response with no corresponding impression. A retry is idempotent.
  insert into giftale_store.notice_popup_events as e(uid,notice_id,popup_id,response,responded_at)
    select me,n.id,pid,case when op='shown' then null else op end,
      case when op='shown' then null else now() end
    from giftale_store.notices n
    where n.id=any(ids) and n.recipient_id=me and n.active and n.published_at<=now()
      and (n.expires_at is null or n.expires_at>now())
    on conflict(uid,notice_id,popup_id) do update
       set response=coalesce(e.response,excluded.response),
           responded_at=coalesce(e.responded_at,excluded.responded_at)
       where e.response is null and excluded.response is not null;
  return jsonb_build_object('supported',true,'ok',true);
end;
$$;
revoke all on function giftale_store.popup_telemetry(text,jsonb) from public, anon, authenticated;
grant execute on function giftale_store.popup_telemetry(text,jsonb) to authenticated;
create or replace function public.giftale_notice_popup(op text,arg jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select giftale_store.popup_telemetry(op,arg)
$$;
revoke all on function public.giftale_notice_popup(text,jsonb) from public, anon, authenticated;
grant execute on function public.giftale_notice_popup(text,jsonb) to authenticated;
