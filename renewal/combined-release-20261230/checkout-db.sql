-- DEV ONLY: begin a transaction and install the reviewed combined checkout function adapted to cs_test_ before this block.
-- The fixture uses only generated synthetic IDs and the final rollback; no Stripe requests are made.
do $test$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();who uuid; o jsonb; id1 uuid; id2 uuid; sample jsonb; old_save jsonb; sid text:='cs_test_'||replace(gen_random_uuid()::text,'-',''); sid2 text:='cs_test_'||replace(gen_random_uuid()::text,'-','');
begin
  foreach who in array array[a,b] loop
    insert into auth.users(id,is_anonymous) values(who,false);
    insert into auth.identities(id,user_id,provider_id,identity_data,provider) values(gen_random_uuid(),who,who::text,jsonb_build_object('sub',who::text),'google');
  end loop;
  if public.giftale_v2_checkout('summary',a,'{}')->>'initializing' is distinct from 'true' then raise exception 'initializing guard failed';end if;
  insert into public.giftale_v2_saves(user_id,revision,payload) values(a,1,jsonb_build_object('edition','giftale-v2','schemaVersion',1,'account',jsonb_build_object('id',a),'activeCharacterId','main','characters',jsonb_build_object('main',jsonb_build_object('id','main','progress','{"level":1,"learning":{"seed":101}}'::jsonb))));
  select payload into old_save from public.giftale_v2_saves where user_id=a;
  o:=public.giftale_v2_checkout('start',a,'{"product":"theme-abyss","expected_amount":500,"quantity":1,"purchase_mode":"full"}');id1:=(o->>'id')::uuid;
  sample:=jsonb_build_object('order',id1,'session',sid,'amount',500,'currency','jpy');
  perform public.giftale_v2_checkout('bind',null,sample);
  if public.giftale_v2_checkout('summary',a,'{}')->'owned' <> '[]'::jsonb then raise exception 'unpaid granted'; end if;
  begin perform public.giftale_v2_checkout('confirm_expired',b,sample);raise exception 'foreign expiry accepted';exception when raise_exception then if sqlerrm<>'session_mismatch' then raise;end if;end;
  o:=public.giftale_v2_checkout('confirm_expired',a,sample);if o->>'status'<>'expired' then raise exception 'expire failed';end if;
  o:=public.giftale_v2_checkout('start',a,'{"product":"theme-stars","expected_amount":500,"quantity":1,"purchase_mode":"full"}');id2:=(o->>'id')::uuid;
  if id1=id2 then raise exception 'pending switch failed';end if;
  sample:=jsonb_build_object('order',id2,'session',sid2,'amount',500,'currency','jpy','intent','pi_'||replace(gen_random_uuid()::text,'-',''),'event','evt_'||replace(gen_random_uuid()::text,'-',''),'status','paid');
  perform public.giftale_v2_checkout('bind',null,sample);
  o:=public.giftale_v2_checkout('event',null,sample);
  if o->>'status'<>'paid' or public.giftale_v2_checkout('summary',a,'{}')->'owned'<>'["theme-stars"]'::jsonb then raise exception 'paid entitlement incorrect';end if;
  if public.giftale_v2_checkout('event',null,sample)<>o then raise exception 'event replay differs';end if;
  if jsonb_array_length(public.giftale_v2_checkout('history',a,'{}'))<>2 then raise exception 'history query incorrect';end if;
  if old_save is distinct from (select payload from public.giftale_v2_saves where user_id=a) then raise exception 'save modified';end if;
end $test$;
select 'combined sandbox-mode checkout SQL, expiry, history, idempotent settlement and save isolation OK (rolled back)' as result;
rollback;
