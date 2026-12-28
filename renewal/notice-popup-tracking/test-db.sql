-- DEV ONLY, execute in a transaction then rollback. Does not touch actual users.
begin;
-- Old dev mailbox schemas have no recipient_id; temporarily supply the production
-- column while running the tests. Rollback also removes the test rows/column.
alter table giftale_store.notices add column if not exists recipient_id uuid;
insert into auth.users(id) values ('872bf04e-0f7c-4412-9304-000000000001'),('872bf04e-0f7c-4412-9304-000000000002');
insert into giftale_store.notices(id,title,body,category,recipient_id,published_at) values
 ('872bf04e-0f7c-4412-9304-000000000011','[test] popup A','test','info','872bf04e-0f7c-4412-9304-000000000001',now()),
 ('872bf04e-0f7c-4412-9304-000000000012','[test] popup B','test','info','872bf04e-0f7c-4412-9304-000000000002',now());
select set_config('request.jwt.claim.sub','872bf04e-0f7c-4412-9304-000000000001',true);
set local role authenticated;
do $$
declare s jsonb;
begin
 s:=public.giftale_notice_popup('summary');
 if s->'notice_ids' <> '["872bf04e-0f7c-4412-9304-000000000011"]'::jsonb then raise exception 'Summary isolation failed: %',s; end if;
 perform public.giftale_notice_popup('shown','{"popup_id":"872bf04e-0f7c-4412-9304-000000000021","notice_ids":["872bf04e-0f7c-4412-9304-000000000011","872bf04e-0f7c-4412-9304-000000000012"]}');
 perform public.giftale_notice_popup('shown','{"popup_id":"872bf04e-0f7c-4412-9304-000000000021","notice_ids":["872bf04e-0f7c-4412-9304-000000000011"]}');
 perform public.giftale_notice_popup('dismiss','{"popup_id":"872bf04e-0f7c-4412-9304-000000000021","notice_ids":["872bf04e-0f7c-4412-9304-000000000011"]}');
 perform public.giftale_notice_popup('open','{"popup_id":"872bf04e-0f7c-4412-9304-000000000022","notice_ids":["872bf04e-0f7c-4412-9304-000000000011"]}');
 if has_table_privilege(current_user,'giftale_store.notice_popup_events','select') or has_table_privilege(current_user,'giftale_store.notice_popup_events','insert') then raise exception 'Direct telemetry access'; end if;
end $$;
reset role;
do $$
begin
 if (select count(*) from giftale_store.notice_popup_events where uid='872bf04e-0f7c-4412-9304-000000000001')<>2 then raise exception 'Dedup or isolation failed';end if;
 if (select count(*) from giftale_store.notice_popup_events where uid='872bf04e-0f7c-4412-9304-000000000001' and response='dismiss')<>1 then raise exception 'Dismiss missing';end if;
 if (select count(*) from giftale_store.notice_popup_events where uid='872bf04e-0f7c-4412-9304-000000000001' and response='open')<>1 then raise exception 'Open missing';end if;
 if exists(select 1 from giftale_store.reads where uid='872bf04e-0f7c-4412-9304-000000000001') then raise exception 'Popup changed read state';end if;
end $$;
rollback;
select 'PASS: per-notice owner isolation, dedup, dismiss/open, no read mutations or direct grants' as result;
