begin;
do $test$
declare a record; b record; x text:=repeat('A',43); y text:=repeat('B',43); result jsonb;
begin
 select ps.user_id owner,t.user_id login,t.id sid into a from public.giftale_v2_play_sessions ps join auth.sessions t on t.id=ps.session_id join public.giftale_v2_saves s on s.user_id=ps.user_id where giftale_v2.resolve_login(t.user_id)=ps.user_id and (s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->>'tutorialCompleteV2'='true' or jsonb_typeof(s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->'records'->'grass-cave')='object') and not exists(select 1 from giftale_v2.arcane_reward_receipts r where r.owner_id=ps.user_id) order by ps.user_id limit 1;
 select ps.user_id owner,t.user_id login,t.id sid into b from public.giftale_v2_play_sessions ps join auth.sessions t on t.id=ps.session_id join public.giftale_v2_saves s on s.user_id=ps.user_id where giftale_v2.resolve_login(t.user_id)=ps.user_id and ps.user_id<>a.owner and (s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->>'tutorialCompleteV2'='true' or jsonb_typeof(s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->'records'->'grass-cave')='object') and not exists(select 1 from giftale_v2.arcane_reward_receipts r where r.owner_id=ps.user_id) order by ps.user_id limit 1;
 if a.owner is null or b.owner is null then raise exception 'fixtures unavailable'; end if;
 result:=public.giftale_v2_arcane_reward_action(a.login,a.sid,a.owner,null);
 if result->>'owned' is distinct from 'false' then raise exception 'initial status'; end if;
 result:=public.giftale_v2_arcane_reward_action(a.login,a.sid,a.owner,x);
 if result->>'result' is distinct from 'redeemed' then raise exception 'first claim: %',result; end if;
 result:=public.giftale_v2_arcane_reward_action(a.login,a.sid,a.owner,x);
 if result->>'result' is distinct from 'already_redeemed_here' then raise exception 'idempotency'; end if;
 result:=public.giftale_v2_arcane_reward_action(b.login,b.sid,b.owner,x);
 if result->>'result' is distinct from 'already_redeemed_elsewhere' then raise exception 'reuse'; end if;
 result:=public.giftale_v2_arcane_reward_action(a.login,a.sid,a.owner,y);
 if result->>'result' is distinct from 'already_owned' then raise exception 'owned'; end if;
 result:=public.giftale_v2_arcane_reward_action(b.login,b.sid,b.owner,y);
 if result->>'result' is distinct from 'redeemed' then raise exception 'unconsumed proof unavailable'; end if;
 begin
  perform public.giftale_v2_arcane_reward_action(a.login,a.sid,b.owner,null);
  raise exception 'unexpected authorization';
 exception when others then if sqlerrm is distinct from 'owner_changed' then raise; end if; end;
end
$test$;
rollback;
select count(*) as receipts_after_rollback from giftale_v2.arcane_reward_receipts;
