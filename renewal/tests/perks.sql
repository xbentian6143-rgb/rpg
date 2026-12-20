-- In a transaction ending in rollback, test the actual mapping on two synthetic beta histories.
-- Do not insert into campaign, beta, v2 or auth tables.
create temporary table v2_test_history(user_id uuid, payload jsonb);
create temporary table v2_test_clothes(user_id uuid, claimed text[]);
do $test$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
 body text:=pg_get_functiondef('giftale_v2.perks()'::regprocedure);
 result jsonb;
begin
 body:=replace(body,'giftale_v2.perks()', 'pg_temp.check_v2_bridge()');
 if position('pg_temp.check_v2_bridge()' in body)=0 then raise exception 'test copy not created'; end if;
 body:=replace(replace(body,'public.giftale_saves','pg_temp.v2_test_history'),
   'giftale_campaign.pioneer','pg_temp.v2_test_clothes');
 execute body;
 insert into pg_temp.v2_test_history values
   (a,'{"activeCharacterId":"a","characters":{"a":{"progress":{"level":99,"titleUnlocked":["tutorial-original-traveler","another-title"]}}}}'),
   (b,'{"activeCharacterId":"b","characters":{"b":{"progress":{"dawnRewardV1":{"earned":true}}}}}');
 insert into pg_temp.v2_test_clothes values(a,'{cape,cape,hat,unrecognized}'),(b,'{aura}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
 result:=pg_temp.check_v2_bridge();
 if result is distinct from '{"claimed":["cape","hat"],"traveler":true,"dawn":false}'::jsonb then raise exception 'owner a'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);
 result:=pg_temp.check_v2_bridge();
 if result is distinct from '{"claimed":["aura"],"traveler":false,"dawn":true}'::jsonb then raise exception 'owner b'; end if;
 update pg_temp.v2_test_history set payload='{"activeCharacterId":"new","characters":{"new":{"progress":{"titleUnlocked":["beta-dawn-pioneer"]}},"old":{"progress":{"titleUnlocked":["tutorial-original-traveler"]}}}}' where user_id=b;
 update pg_temp.v2_test_clothes set claimed='{outfit,held,aura,hat,lower,cape,unknown}' where user_id=b;
 if pg_temp.check_v2_bridge() is distinct from '{"claimed":["aura","cape","hat","held","lower","outfit"],"traveler":false,"dawn":true}'::jsonb then raise exception 'active character, full set'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b)::text,true);
 if pg_temp.check_v2_bridge() is distinct from '{"claimed":[],"traveler":false,"dawn":false}'::jsonb then raise exception 'missing authentication flag'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',true)::text,true);
 if pg_temp.check_v2_bridge() is distinct from '{"claimed":[],"traveler":false,"dawn":false}'::jsonb then raise exception 'guest'; end if;
end
$test$;
select 'beta perks mapping ok' as test;
