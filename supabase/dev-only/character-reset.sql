-- DEVELOPMENT PROJECT ONLY. Never apply to production.
create function giftale_social.dev_reset(expected_revision bigint) returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); rev bigint; sid uuid; 
begin
if me is null or expected_revision is null then raise exception '認証が必要です';end if;
select session_id into sid from public.giftale_play_sessions where user_id=me for update;
if sid is null or sid::text is distinct from auth.jwt()->>'session_id' then raise exception '現在のプレイセッションではありません';end if;
select revision into rev from public.giftale_saves where user_id=me for update;
if coalesce(rev,0)<>expected_revision then raise exception 'セーブの更新を検出しました。再読み込みしてください';end if;
delete from public.giftale_saves where user_id=me;
delete from public.giftale_initial_draws where user_id=me;
update giftale_social.profiles set deck=null,appearance=null where uid=me;
return true;
end$$;
revoke all on function giftale_social.dev_reset(bigint) from public,anon,authenticated;
grant execute on function giftale_social.dev_reset(bigint) to authenticated;
create function public.giftale_dev_reset(expected_revision bigint) returns boolean language sql security invoker set search_path='' as $$select giftale_social.dev_reset(expected_revision)$$;
revoke all on function public.giftale_dev_reset(bigint) from public,anon,authenticated;
grant execute on function public.giftale_dev_reset(bigint) to authenticated;