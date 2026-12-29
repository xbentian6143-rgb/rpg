-- DEV ONLY. Run with SQL editor or psql as postgres on a fresh migration.
-- To test a migration without applying it, insert its contents after BEGIN.
begin;
do $test$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
  who uuid; rid uuid:=gen_random_uuid(); instance uuid:=gen_random_uuid(); offer jsonb; response jsonb; entries jsonb;
  tower jsonb:='{"stage":"tower-party-003"}'; hero jsonb; action jsonb;
  check_uid text; other_uid text; before_save jsonb; friend_code text;
  p jsonb:='{
    "level":11,"hp":130,"mp":130,"power":130,"defense":130,"g":[0.1,0.3,0.3,0.3],
    "records":{"sky-tower":{"count":1}},"avatarName":"サンプル","avatarAppearance":{"hair":2,"seed":777},
    "companions":[{"seed":341}],"spellUses":{"learn-1-0":3,"learn-1-1":4},"uses":{"wind":3,"@guard":2},
    "learning":{"seed":202,"version":1,"talentRules":4,"balanceVersion":2,"fixedArtForms":true,
      "attackFormsVersion":2,"active":["wind","dark"],"arts":["@guard"],
      "talents":{"wind":[50,20,95,90],"dark":[60,60,90,50],"@guard":[90,50,80,30]},
      "formTalents":{"wind":{"ranged":{"power":90,"effect":null},"melee":{"power":30,"effect":null}}},
      "artTalents":{"@guard":{"metric":"strength","order":["basic","self"],"forms":{"basic":{"strength":95},"self":{"strength":2}}}},
      "spells":[
        {"id":"learn-1-0","core":"wind","level":1,"form":"basic","reach":"ranged","shape":"point","budget":10,"stats":{"strength":2,"efficiency":2,"range":3,"area":0,"duration":0},"target":"enemy","seed":400},
        {"id":"learn-1-1","core":"wind","level":1,"form":"basic","reach":"melee","shape":"point","budget":10,"stats":{"strength":3,"efficiency":4,"range":0,"area":0,"duration":0},"target":"enemy"},
        {"id":"learn-4-6","core":"@guard","level":4,"form":"basic","artForm":"basic","shape":"point","budget":10,"stats":{"strength":2,"efficiency":2,"range":1,"area":0,"duration":0},"target":"ally"}],
      "tuning":{"learn-1-0":{"shape":"point","delta":{"strength":1,"range":-1}}}
    }
  }';
begin
  if exists(select from giftale_v2.coop_offers) then raise exception 'fresh development DB required'; end if;
  if giftale_v2.coop_stage('{}','tower-party-003') or
     giftale_v2.coop_stage('{"sky-tower":{}}','guild-trial-swarm') or
     giftale_v2.coop_stage('{"sky-tower":{}}','raid-water') or
     not giftale_v2.coop_stage('{"sky-tower":{}}','tower-party-003') or
     giftale_v2.coop_stage('{"sky-tower":{}}','tower-party-010') or
     not giftale_v2.coop_stage('{"sky-tower":{},"tower-party-009":{}}','tower-party-010') or
     not giftale_v2.coop_stage('{"sky-tower":{},"world-tree":{}}','raid-water')
  then raise exception 'stage gate'; end if;
  -- V83 equipment must survive a projection, both new and old representations.
  hero:=giftale_v2.coop_snapshot(jsonb_set(p,'{avatarAppearance}',
    '{"footwear":"#524136","earring":9101,"accessory":1,"seed":777,"extra":"private"}'), '["learn-1-0"]');
  if hero->'appearance' is distinct from '{"footwear":"#524136","earring":9101,"accessory":1}'::jsonb
  then raise exception 'new appearance projection'; end if;
  hero:=giftale_v2.coop_snapshot(jsonb_set(p,'{avatarAppearance}',
    '{"legColor":"#48433e","shoeColor":"#524136","accessory":2}'), '["learn-1-0"]');
  if hero->'appearance' is distinct from '{"legColor":"#48433e","shoeColor":"#524136","accessory":2}'::jsonb
  then raise exception 'legacy appearance projection'; end if;
  -- Space is a supported rare second attribute; no seed or unselected spells are exposed.
  if giftale_v2.coop_snapshot(jsonb_set(p,'{learning,active}','["wind","space"]'), '["learn-1-0"]')#>>'{learning,active,1}' is distinct from 'space'
  then raise exception 'space attribute projection'; end if;
  if has_table_privilege('authenticated','giftale_v2.coop_runs','select') or
     has_function_privilege('anon','public.giftale_v2_coop(text,jsonb)','execute') or
     has_function_privilege('authenticated','giftale_v2.coop_snapshot(jsonb,jsonb)','execute')
  then raise exception 'unexpected grants'; end if;
  foreach who in array array[a,b,c] loop
    insert into auth.users(id,is_anonymous) values(who,false);
    insert into public.giftale_v2_saves(user_id,revision,payload)
      values(who,1,jsonb_build_object('edition','giftale-v2','schemaVersion',1,
        'account',jsonb_build_object('id',who),'activeCharacterId','main',
        'characters',jsonb_build_object('main',jsonb_build_object('id','main','progress',p))));
  end loop;
  select s.payload into before_save from public.giftale_v2_saves s where s.user_id=b;
  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',true)::text,true);
  begin
    perform public.giftale_v2_coop('status');
    raise exception 'anonymous accepted';
  exception when raise_exception then if sqlerrm<>'link_required' then raise; end if; end;
  offer:='{"visibility":"public","deck":["learn-1-0","learn-4-6"]}';
  foreach who in array array[b,c] loop
    perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'is_anonymous',false)::text,true);
    begin
      perform public.giftale_v2_coop('publish','{"visibility":"public","deck":["learn-1-0","learn-1-0"]}');
      raise exception 'published duplicate spell';
    exception when raise_exception then if sqlerrm<>'invalid_deck' then raise; end if; end;
    begin
      perform public.giftale_v2_coop('publish','{"visibility":"public","deck":["learn-1-8"]}');
      raise exception 'published unknown spell';
    exception when raise_exception then if sqlerrm<>'invalid_deck' then raise; end if; end;
    perform public.giftale_v2_coop('publish',offer);
  end loop;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
  foreach check_uid in array array['grass-cave','tower-solo-003','tower-party-006','raid-fire','guild-trial-swarm','guild-trial-reach','guild-trial-endurance'] loop
    begin
      perform public.giftale_v2_coop('list',jsonb_build_object('stage',check_uid));
      raise exception 'stage not locked';
    exception when raise_exception then if sqlerrm<>'stage_locked' then raise; end if; end;
  end loop;
  response:=public.giftale_v2_coop('list',tower);
  entries:=response->'guests';
  hero:=entries->0->'character';
  if jsonb_array_length(entries) is distinct from 2 or response::text ~ '(seed|request.jwt|companions|learn-1-1|invite|account|melee|bondKey)' or
     hero#>>'{learning,formTalents,wind,ranged,power}' is distinct from '90' or
     hero#>>'{learning,artTalents,@guard,forms,basic,strength}' is distinct from '95' or
     hero#>>'{learning,tuning,learn-1-0,delta,strength}' is distinct from '1' or
     hero#>>'{spellUses,learn-1-0}' is distinct from '3' or
     strpos(response::text,b::text)>0 or strpos(response::text,c::text)>0
  then raise exception 'projection failed'; end if;
  check_uid:=entries->0->>'uid'; other_uid:=entries->1->>'uid';
  action:=tower||jsonb_build_object('run',rid,'guests',jsonb_build_array(check_uid,other_uid));
  begin
    perform public.giftale_v2_coop('borrow',action||jsonb_build_object('guests',jsonb_build_array(check_uid,check_uid)));
    raise exception 'accepted duplicate';
  exception when raise_exception then if sqlerrm<>'candidate_expired_2' then raise; end if; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);
  begin
    perform public.giftale_v2_coop('borrow',action);
    raise exception 'borrower not scoped';
  exception when raise_exception then if sqlerrm<>'candidate_expired_1' then raise; end if; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
  response:=public.giftale_v2_coop('borrow',action);
  if response is distinct from public.giftale_v2_coop('borrow',action) or response->'guests' is distinct from entries then raise exception 'retry differs'; end if;
  action:=jsonb_build_object('run',rid,'uid',check_uid,'outcome','clears');
  begin
    perform public.giftale_v2_coop('request_from_run',action);
    raise exception 'premature invitation';
  exception when raise_exception then if sqlerrm<>'invalid_encounter' then raise; end if; end;
  perform public.giftale_v2_coop('finish',action);
  perform public.giftale_v2_coop('finish',action);
  perform public.giftale_v2_coop('request_from_run',action);
  if public.giftale_v2_coop('request_from_run',action)->>'state' is distinct from 'sent' then raise exception 'invitation retry'; end if;
  reset role;
  select receiver into strict who from giftale_v2.friend_pairs where sender=a;
  set local role authenticated;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'is_anonymous',false)::text,true);
  response:=public.giftale_v2_friend('list');
  friend_code:=response->>'code';
  perform public.giftale_v2_friend('accept',response#>>'{links,0,code}');
  perform public.giftale_v2_coop('publish',offer||'{"visibility":"friends"}');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
  entries:=public.giftale_v2_coop('list',tower)->'guests';
  select x->>'uid' into strict check_uid from jsonb_array_elements(entries) x where x->>'kind'='friend';
  if entries::text ~ 'bondKey' then raise exception 'bond key in list'; end if;
  action:=tower||jsonb_build_object('guests',jsonb_build_array(check_uid),'run',instance);
  response:=public.giftale_v2_coop('borrow',action);
  if friend_code is null or response#>>'{guests,0,bondKey}' is distinct from friend_code then raise exception 'missing friend bond'; end if;
  begin
    perform public.giftale_v2_coop('borrow',action||jsonb_build_object('guests',jsonb_build_array(check_uid,check_uid)));
    raise exception 'duplicate handle during retry';
  exception when raise_exception then if sqlerrm<>'run_conflict' then raise; end if; end;
  perform public.giftale_v2_coop('finish',jsonb_build_object('run',instance,'outcome','retreats'));
  begin
    perform public.giftale_v2_coop('finish',jsonb_build_object('run',instance,'outcome','clears'));
    raise exception 'outcome reassigned';
  exception when raise_exception then if sqlerrm<>'invalid_run' then raise; end if; end;
  entries:=public.giftale_v2_coop('list',tower)->'guests';
  select x->>'uid' into strict check_uid from jsonb_array_elements(entries) x where x->>'kind'='friend';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'is_anonymous',false)::text,true);
  perform public.giftale_v2_coop('publish','{"visibility":"off"}');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
  begin
    perform public.giftale_v2_coop('borrow',tower||jsonb_build_object('guests',jsonb_build_array(check_uid),'run',gen_random_uuid()));
    raise exception 'off not respected';
  exception when raise_exception then if sqlerrm<>'candidate_expired_1' then raise; end if; end;
  reset role;
  if before_save is distinct from (select s.payload from public.giftale_v2_saves s where s.user_id=b)
    or exists(select from giftale_v2.previous_save where user_id in (a,b,c))
    or (select count(*) from giftale_v2.coop_runs where run_id=rid and outcome='clears')<>2
  then raise exception 'save or run integrity'; end if;
end
$test$;
select 'Giftale V2 co-op rollback tests OK' as result;
rollback;
