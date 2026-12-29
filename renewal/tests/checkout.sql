-- DEV ONLY: run with the migration between BEGIN and this block; rollback everything.
do $test$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); guest uuid:=gen_random_uuid();
 o jsonb; same jsonb; ord uuid; p jsonb;
 key text:='theme-stars'; event_data jsonb; before_save jsonb;
begin
 if has_function_privilege('anon','public.giftale_v2_checkout(text,uuid,jsonb)','execute')
   or has_function_privilege('authenticated','public.giftale_v2_checkout(text,uuid,jsonb)','execute')
   or has_table_privilege('authenticated','giftale_v2.checkout_orders','select,insert,update')
   or has_table_privilege('anon','giftale_v2.checkout_products','select') then raise exception 'unsafe grants'; end if;
 foreach guest in array array[a,b,guest] loop
   insert into auth.users(id,is_anonymous) values(guest,guest<>a and guest<>b);
   insert into public.giftale_v2_saves(user_id,revision,payload) values(guest,1,
     jsonb_build_object('edition','giftale-v2','schemaVersion',1,'account',jsonb_build_object('id',guest),
       'activeCharacterId','main','characters',jsonb_build_object('main',jsonb_build_object('id','main','progress','{"level":1,"learning":{"seed":101}}'::jsonb))));
 end loop;
 select payload into before_save from public.giftale_v2_saves where user_id=a;
 set local role service_role;
 p:=jsonb_build_object('product',key,'expected_amount',500);
 begin perform public.giftale_v2_checkout('start',guest,p); raise exception 'guest accepted';
 exception when raise_exception then if sqlerrm<>'link_and_save_required' then raise; end if; end;
 begin perform public.giftale_v2_checkout('start',a,p||'{"expected_amount":50}'); raise exception 'amount accepted';
 exception when raise_exception then if sqlerrm<>'invalid_product_or_amount' then raise; end if; end;
 o:=public.giftale_v2_checkout('start',a,p); ord:=(o->>'id')::uuid;
 same:=public.giftale_v2_checkout('start',a,p);
 if same<>o or o->>'status'<>'pending' or o?'owner' then raise exception 'duplicate or leaked'; end if;
 if public.giftale_v2_checkout('get',b,jsonb_build_object('order',ord)) is not null then raise exception 'foreign order'; end if;
 event_data:=jsonb_build_object('order',ord,'session','cs_test_abc123','intent','pi_abc123','amount',500,'currency','jpy','status','paid','event','evt_123');
 o:=public.giftale_v2_checkout('bind',null,event_data);
 if o->>'status'<>'pending' or public.giftale_v2_checkout('summary',a)->'owned'<>'[]'::jsonb then raise exception 'bind granted'; end if;
 begin perform public.giftale_v2_checkout('event',null,event_data||'{"amount":50}'); raise exception 'tampered accepted';
 exception when raise_exception then if sqlerrm<>'session_mismatch' then raise; end if; end;
 begin perform public.giftale_v2_checkout('event',null,event_data||'{"session":"cs_test_other"}'); raise exception 'foreign session accepted';
 exception when raise_exception then if sqlerrm<>'session_mismatch' then raise; end if; end;
 o:=public.giftale_v2_checkout('event',null,event_data);
 if o->>'status'<>'paid' or public.giftale_v2_checkout('summary',a)->'owned'<>jsonb_build_array(key) then raise exception 'paid not granted'; end if;
 if public.giftale_v2_checkout('event',null,event_data)<>o then raise exception 'event retry'; end if;
 if public.giftale_v2_checkout('summary',b)->'owned'<>'[]'::jsonb then raise exception 'foreign ownership'; end if;
 begin perform public.giftale_v2_checkout('start',a,p); raise exception 'already owned accepted';
 exception when raise_exception then if sqlerrm<>'owned_or_review' then raise; end if; end;
 o:=public.giftale_v2_checkout('event',null,event_data||'{"event":"evt_456","status":"failed"}');
 if o->>'status'<>'paid' then raise exception 'late failure'; end if;
 o:=public.giftale_v2_checkout('review',null,event_data||'{"event":"evt_789"}');
 if o->>'status'<>'review' or public.giftale_v2_checkout('summary',a)->'owned'<>'[]'::jsonb then raise exception 'review'; end if;
 o:=public.giftale_v2_checkout('event',null,event_data||'{"event":"evt_999"}');
 if o->>'status'<>'review' then raise exception 'review cleared unexpectedly'; end if;
 reset role;
 if (select payload from public.giftale_v2_saves where user_id=a)<>before_save then raise exception 'save changed'; end if;
end
$test$;
select 'V2 checkout isolation and order transitions OK' as result;
