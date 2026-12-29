-- DEV ONLY: transaction-scoped synthetic accounts; no real user data changes.
begin;
do $test$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();c uuid:=gen_random_uuid(); who uuid;rid uuid:=gen_random_uuid();p jsonb:='{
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
  }'; saved_a jsonb;saved_b jsonb;res jsonb;one jsonb;handle text;arg jsonb;
begin
 foreach who in array array[a,b,c] loop
  insert into auth.users(id,is_anonymous) values(who,false);
  insert into auth.identities(id,user_id,provider_id,identity_data,provider) values(gen_random_uuid(),who,who::text,jsonb_build_object('sub',who::text),'google');
  insert into public.giftale_v2_saves(user_id,revision,payload) values(who,1,jsonb_build_object('edition','giftale-v2','schemaVersion',1,'account',jsonb_build_object('id',who),'activeCharacterId','main','characters',jsonb_build_object('main',jsonb_build_object('id','main','progress',p))));
  insert into giftale_v2.friend_profiles(user_id) values(who) on conflict do nothing;
 end loop;
 insert into giftale_v2.friend_pairs(sender,receiver,accepted) values(a,b,true);
 select payload into saved_a from public.giftale_v2_saves where user_id=a;
 select payload into saved_b from public.giftale_v2_saves where user_id=b;
 set local role authenticated;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'is_anonymous',false)::text,true);
 perform public.giftale_v2_coop('publish','{"visibility":"friends","deck":["learn-1-0","learn-4-6"]}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
 res:=public.giftale_v2_coop('list','{"stage":"tower-party-003"}');
 select x into strict one from jsonb_array_elements(res->'guests') x where x->>'kind'='friend' and x->'character' is not null;
 if one::text ~ '(seed|request.jwt|companions|learn-1-1|account|bondKey)' then raise exception 'private data exposed';end if;
 handle:=one->>'uid';arg:=jsonb_build_object('stage','tower-party-003','run',rid,'guests',jsonb_build_array(handle));
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'is_anonymous',false)::text,true);
 begin perform public.giftale_v2_coop('borrow',arg);raise exception 'cross owner accepted';exception when raise_exception then if sqlerrm<>'candidate_expired_1' then raise;end if;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'is_anonymous',false)::text,true);
 res:=public.giftale_v2_coop('borrow',arg);
 if res is distinct from public.giftale_v2_coop('borrow',arg) or res#>>'{guests,0,bondKey}' is null then raise exception 'borrow retry mismatch';end if;
 perform public.giftale_v2_coop('finish',jsonb_build_object('run',rid,'outcome','clears'));
 perform public.giftale_v2_coop('finish',jsonb_build_object('run',rid,'outcome','clears'));
 reset role;
 if saved_a is distinct from (select payload from public.giftale_v2_saves where user_id=a) or saved_b is distinct from (select payload from public.giftale_v2_saves where user_id=b) or (select count(*) from giftale_v2.coop_runs where borrower=a and run_id=rid and outcome='clears')<>1 then raise exception 'save or run integrity failed';end if;
end $test$;
select 'isolated DEV co-op publish/list/borrow/retry/finish/foreign-owner and original save preservation OK (rolled back)' as result;
rollback;
