-- DEV ONLY. Execute the whole transaction as postgres. To rehearse without
-- applying the migration insert its contents after BEGIN.
begin;
set local lock_timeout = '3s';
do $test$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
  sa uuid:=gen_random_uuid(); sb uuid:=gen_random_uuid(); sc uuid:=gen_random_uuid();
  guest text:=jsonb_build_object('sub',a,'session_id',sa,'is_anonymous',true)::text;
  linked text:=jsonb_build_object('sub',b,'session_id',sb,'is_anonymous',false)::text;
  today date:=(clock_timestamp() at time zone 'Asia/Tokyo')::date;
  start_state jsonb:='{"active":true,"claimed":[],"days":1,"first":false,"second":false,"x":false,"mugen":false}';
  response jsonb; earned jsonb; reward text; target text; client text;
  seed_save jsonb:=jsonb_build_object('edition','giftale-v2','schemaVersion',1,
    'account',jsonb_build_object('id',a),'activeCharacterId','main',
    'characters','{"main":{"id":"main","progress":{"level":1,"learning":{"seed":123},"records":{"grass-cave":{"count":1}}}},
                   "inactive":{"progress":{"records":{"sky-tower":{"count":1}}}}}'::jsonb);
begin
  foreach target in array array['giftale_v2.star_campaign','giftale_v2.star_campaign_settings'] loop
    if not (select relrowsecurity from pg_class where oid=target::regclass) then raise exception 'RLS disabled'; end if;
    foreach client in array array['anon','authenticated','service_role'] loop
      if has_table_privilege(client,target,'select,insert,update,delete,truncate,references,trigger')
        then raise exception 'direct access by % to %',client,target; end if;
    end loop;
  end loop;
  foreach target in array array['public.giftale_v2_star_campaign(text,text)','giftale_v2.star_campaign_action(text,text)'] loop
    if has_function_privilege('anon',target,'execute') or not has_function_privilege('authenticated',target,'execute')
      then raise exception 'RPC grants %',target; end if;
  end loop;
  if (select prosecdef from pg_proc where oid='public.giftale_v2_star_campaign(text,text)'::regprocedure)
    then raise exception 'definer in exposed schema'; end if;

  update giftale_v2.star_campaign_settings set active=true where singleton;
  insert into auth.users(id,is_anonymous) values(a,true),(b,false),(c,true);
  set local role authenticated;
  perform set_config('request.jwt.claims',guest,true);
  begin
    perform public.giftale_v2_star_campaign();
    raise exception 'no V2 session';
  exception when raise_exception then if sqlerrm<>'session_required' then raise; end if; end;
  reset role;
  insert into public.giftale_v2_play_sessions(user_id,session_id) values(a,sa),(b,sb),(c,sc);
  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',sb)::text,true);
  begin
    perform public.giftale_v2_star_campaign('x');
    raise exception 'another session';
  exception when raise_exception then if sqlerrm<>'session_required' then raise; end if; end;
  perform set_config('request.jwt.claims',guest,true);
  if public.giftale_v2_star_campaign() is distinct from start_state
    or public.giftale_v2_star_campaign('status') is distinct from start_state
    then raise exception 'guest before first save or same-day retry'; end if;
  foreach reward in array array['hat','outfit','footwear','cape','held','aura'] loop
    begin
      perform public.giftale_v2_star_campaign('claim',reward);
      raise exception 'unearned %',reward;
    exception when raise_exception then if sqlerrm<>'not_eligible' then raise; end if; end;
  end loop;
  foreach reward in array array['lower','beta-dawn-pioneer','tutorial-original-traveler',null] loop
    begin
      perform public.giftale_v2_star_campaign('claim',reward);
      raise exception 'unlisted %',reward;
    exception when raise_exception then if sqlerrm<>'invalid_item' then raise; end if; end;
  end loop;
  begin
    perform public.giftale_v2_star_campaign('reset');
    raise exception 'unknown operation';
  exception when raise_exception then if sqlerrm<>'invalid_operation' then raise; end if; end;
  if public.giftale_v2_star_campaign('x') is distinct from (start_state||'{"x":true}'::jsonb)
    then raise exception 'X visit granted an item'; end if;
  response:=public.giftale_v2_star_campaign('claim','hat');
  if response is distinct from (start_state||'{"x":true,"claimed":["hat"]}'::jsonb)
     or public.giftale_v2_star_campaign('claim','hat') is distinct from response
    then raise exception 'hat or duplicate claim'; end if;
  if public.giftale_v2_star_campaign('mugen') is distinct from (response||'{"mugen":true}'::jsonb)
    then raise exception 'Mugen visit granted an item'; end if;
  perform public.giftale_v2_star_campaign('claim','footwear');
  reset role;
  insert into public.giftale_v2_saves(user_id,revision,payload) values(a,1,seed_save);
  update giftale_v2.star_campaign set last_day=today-4 where user_id=a;
  set local role authenticated;
  response:=public.giftale_v2_star_campaign('claim','held');
  if response is distinct from '{"active":true,"days":2,"x":true,"mugen":true,"first":true,"second":false,"claimed":["hat","footwear","held"]}'::jsonb
     then raise exception 'first stage or skipped days'; end if;
  foreach reward in array array['outfit','cape'] loop
    begin
      perform public.giftale_v2_star_campaign('claim',reward);
      raise exception 'inactive hero or too few days';
    exception when raise_exception then if sqlerrm<>'not_eligible' then raise; end if; end;
  end loop;
  reset role;
  update giftale_v2.star_campaign set last_day=today-1 where user_id=a;
  update public.giftale_v2_saves set revision=2,payload=jsonb_set(payload,
    '{characters,main,progress,records,sky-tower}','{"count":1}') where user_id=a;
  set local role authenticated;
  perform public.giftale_v2_star_campaign('claim','outfit');
  begin
    perform public.giftale_v2_star_campaign('claim','aura');
    raise exception 'premature completion';
  exception when raise_exception then if sqlerrm<>'not_eligible' then raise; end if; end;
  perform public.giftale_v2_star_campaign('claim','cape');
  earned:=public.giftale_v2_star_campaign('claim','aura');
  if earned is distinct from '{"active":true,"days":3,"x":true,"mugen":true,"first":true,"second":true,
     "claimed":["hat","footwear","held","outfit","cape","aura"]}'::jsonb then raise exception 'complete set'; end if;
  perform set_config('request.jwt.claims',linked,true);
  if public.giftale_v2_star_campaign() is distinct from start_state then raise exception 'account isolation'; end if;
  reset role;
  update giftale_v2.star_campaign set days=6,last_day=today-1 where user_id=b;
  set local role authenticated;
  if public.giftale_v2_star_campaign('claim','cape') is distinct from (start_state||'{"days":7,"claimed":["cape"]}'::jsonb)
    then raise exception 'day seven alternate path'; end if;
  reset role;
  update public.giftale_v2_play_sessions set session_id=gen_random_uuid() where user_id=a returning session_id into sa;
  update public.giftale_v2_saves set revision=3,
    payload=jsonb_set(payload,'{characters,main,progress,records}','{}') where user_id=a;
  update giftale_v2.star_campaign_settings set active=false where singleton;
  update giftale_v2.star_campaign set last_day=today-1 where user_id in (a,b);
  set local role authenticated;
  begin
    perform public.giftale_v2_star_campaign('claim','outfit');
    raise exception 'new claim after closure';
  exception when raise_exception then if sqlerrm<>'campaign_closed' then raise; end if; end;
  begin
    perform public.giftale_v2_star_campaign('mugen');
    raise exception 'visit after closure';
  exception when raise_exception then if sqlerrm<>'campaign_closed' then raise; end if; end;
  perform set_config('request.jwt.claims',guest,true);
  begin
    perform public.giftale_v2_star_campaign();
    raise exception 'stale session';
  exception when raise_exception then if sqlerrm<>'session_required' then raise; end if; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',sa,'is_anonymous',false)::text,true);
  response:=public.giftale_v2_star_campaign();
  if response is distinct from (earned||'{"active":false,"first":false,"second":false}'::jsonb)
    or public.giftale_v2_star_campaign('claim','aura') is distinct from response
    then raise exception 'closure changed ownership or days'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'session_id',sc,'is_anonymous',true)::text,true);
  if public.giftale_v2_star_campaign() is distinct from (start_state||'{"active":false,"days":0}'::jsonb)
    then raise exception 'new account after closure'; end if;
  reset role;
  if exists(select from giftale_v2.star_campaign where user_id=c)
    then raise exception 'inactive account persisted'; end if;
end
$test$;
select 'Giftale V2 star campaign rollback tests OK' as result;
rollback;
