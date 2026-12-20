-- Run only in a transaction ending in ROLLBACK. All fixture UIDs are random.
select set_config('giftaletest.a',gen_random_uuid()::text,true),
       set_config('giftaletest.b',gen_random_uuid()::text,true),
       set_config('giftaletest.session',gen_random_uuid()::text,true);
set local role authenticated;
do $test$
declare
 a uuid:=current_setting('giftaletest.a')::uuid;
 b uuid:=current_setting('giftaletest.b')::uuid;
 sid uuid:=current_setting('giftaletest.session')::uuid;
 uid uuid;
 ja text:=jsonb_build_object('sub',a,'session_id',sid,'is_anonymous',false)::text;
 jb text:=jsonb_build_object('sub',b,'session_id',sid,'is_anonymous',false)::text;
 data jsonb:='{"edition":"giftale-v2","schemaVersion":1,"activeCharacterId":"c","characters":{"c":{"id":"c","progress":{"level":1,"learning":{"seed":42}}}}}';
 profile_a text;
 profile_b text;
 result jsonb;
begin
 foreach uid in array array[a,b] loop
  perform set_config('request.jwt.claims',case when uid=a then ja else jb end,true);
  insert into public.giftale_v2_play_sessions values(uid,sid)
    on conflict(user_id) do update set session_id=excluded.session_id;
  begin
    insert into public.giftale_v2_saves(user_id,revision,payload) values(uid,1,data);
    raise exception 'accepted unbound payload';
  exception when check_violation then null; end;
  insert into public.giftale_v2_saves(user_id,revision,payload) values
    (uid,1,data||jsonb_build_object('account',jsonb_build_object('id',uid)));
  insert into public.giftale_v2_funnel(user_id,version,source,stages_seen,stage_rank,last_stage)
    values(uid,'test','direct','{title}',1,'intro:concept') on conflict(user_id) do update set stage_rank=1;
  if public.giftale_v2_perks() is distinct from '{"claimed":[],"traveler":false,"dawn":false}'::jsonb then
    raise exception 'unexpected perks'; end if;
  if (select count(*) from public.giftale_v2_saves)<>1 or
    (select count(*) from public.giftale_v2_funnel)<>1 then raise exception 'visible foreign account'; end if;
  if uid=a then profile_a:=public.giftale_v2_friend('list')->>'code';
    else profile_b:=public.giftale_v2_friend('list')->>'code'; end if;
 end loop;
 update public.giftale_v2_saves set revision=2 where user_id=a;
 if found then raise exception 'foreign update succeeded'; end if;
 begin
   delete from public.giftale_v2_saves where user_id=b;
   raise exception 'delete permitted';
 exception when insufficient_privilege then null; end;
 update public.giftale_v2_saves set revision=2 where user_id=b and revision=1;
 if not found then raise exception 'owner update failed'; end if;
 update public.giftale_v2_saves set revision=2 where user_id=b and revision=1;
 if found then raise exception 'stale save'; end if;
 begin
   update public.giftale_v2_saves set revision=3,payload=jsonb_set(payload,'{characters,c,progress,learning,seed}','17') where user_id=b;
   raise exception 'replaced character';
 exception when check_violation then null; end;
 begin
   update public.giftale_v2_saves set revision=3,payload=payload-'edition' where user_id=b;
   raise exception 'missing edition accepted';
 exception when check_violation then null; end;
 perform set_config('request.jwt.claims',jsonb_set(jb::jsonb,'{session_id}',to_jsonb(gen_random_uuid()))::text,true);
 begin
  update public.giftale_v2_saves set revision=3 where user_id=b;
  raise exception 'different session permitted';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims',jb,true);
 result:=public.giftale_v2_friend('request',profile_a);
 if (result#>>'{links,0,status}') is distinct from 'outgoing' then raise exception 'request'; end if;
 perform set_config('request.jwt.claims',ja,true);
 result:=public.giftale_v2_friend('accept',profile_b);
 if (result#>>'{links,0,status}') is distinct from 'friend' or result::text like '%'||b||'%' then raise exception 'accept'; end if;
 result:=public.giftale_v2_friend('remove',profile_b);
 if result->'links'<>'[]' then raise exception 'remove'; end if;
 perform set_config('request.jwt.claims',jsonb_set(ja::jsonb,'{is_anonymous}','true')::text,true);
 -- Authenticated anonymous guest sessions can save only their own adventure.
 if (select count(*) from public.giftale_v2_saves)<>1
    or exists(select 1 from public.giftale_v2_saves where user_id<>a)
    or exists(select 1 from public.giftale_v2_play_sessions where user_id<>a)
    or exists(select 1 from public.giftale_v2_funnel where user_id<>a)
    then raise exception 'guest read another account'; end if;
 update public.giftale_v2_saves set revision=revision+1 where user_id=b;
 if found then raise exception 'guest updated other account'; end if;
 update public.giftale_v2_saves set revision=revision+1 where user_id=a;
 if not found then raise exception 'guest save failed'; end if;
 if public.giftale_v2_perks() is distinct from '{"claimed":[],"traveler":false,"dawn":false}'::jsonb then
   raise exception 'guest received beta perks'; end if;
 begin
  perform public.giftale_v2_friend('list');
  raise exception 'anonymous friend permitted';
 exception when raise_exception then if sqlerrm<>'link_required' then raise; end if; end;
end
$test$;
reset role;
do $$
begin
 if not exists(select 1 from giftale_v2.previous_save where user_id=current_setting('giftaletest.b')::uuid and revision=1)
   then raise exception 'rolling backup failed'; end if;
 if has_table_privilege('anon','public.giftale_v2_saves','SELECT') or
    has_table_privilege('authenticated','giftale_v2.previous_save','SELECT') or
    has_function_privilege('anon','public.giftale_v2_perks()','EXECUTE')
   then raise exception 'unwanted grants'; end if;
end
$$;
select 'v2 isolation ok' as test;
