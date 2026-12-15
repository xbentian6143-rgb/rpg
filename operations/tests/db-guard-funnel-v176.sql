-- Development only. Synthetic users; all writes rolled back.
begin;
insert into auth.users(id) values ('f0000000-0000-4000-8000-000000000001'),('f0000000-0000-4000-8000-000000000002');
insert into public.giftale_play_sessions(user_id,session_id) values ('f0000000-0000-4000-8000-000000000001','f0000000-0000-4000-8000-000000000011');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f0000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"f0000000-0000-4000-8000-000000000011"}',true);
do $$ declare n int; r record; begin
 insert into public.giftale_saves(user_id,revision,payload) values(auth.uid(),1,'{"schemaVersion":1,"activeCharacterId":"x","characters":{"x":{"progress":{}}}}');
 update public.giftale_saves set revision=2,payload=payload||'{"test":true}' where user_id=auth.uid(); get diagnostics n=row_count; if n<>1 then raise exception 'valid update failed'; end if;
 begin update public.giftale_saves set revision=4 where user_id=auth.uid(); raise exception 'jump accepted'; exception when check_violation then null; end;
 begin update public.giftale_saves set revision=3,payload='{}' where user_id=auth.uid(); raise exception 'bad structure accepted'; exception when check_violation then null; end;
 begin insert into public.giftale_saves(user_id,revision,payload) values ('f0000000-0000-4000-8000-000000000002',1,'{}'); raise exception 'other user accepted'; exception when insufficient_privilege then null; end;
 insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version) values(auth.uid(),'x','intro:concept',1,'176-dev');
 insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version) values(auth.uid(),'google','battle:grass-cave',4,'176-dev') on conflict(user_id) do update set source=excluded.source,last_stage=excluded.last_stage,stage_rank=excluded.stage_rank,version=excluded.version;
 update public.giftale_funnel set stage_rank=1,last_stage='home' where user_id=auth.uid();
 select * into r from public.giftale_funnel where user_id=auth.uid();
 if r.stage_rank<>4 or r.source<>'x' or r.last_stage<>'home' then raise exception 'funnel preservation failed';end if;
 begin insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version) values('f0000000-0000-4000-8000-000000000002','direct','home',5,'176-dev');raise exception 'cross user accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"sub":"f0000000-0000-4000-8000-000000000001","role":"authenticated","session_id":"f0000000-0000-4000-8000-000000000012"}',true);
 update public.giftale_saves set revision=3 where user_id=auth.uid(); get diagnostics n=row_count; if n<>0 then raise exception 'stale session accepted'; end if;
 perform set_config('request.jwt.claims','{"sub":"f0000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
 if exists(select 1 from public.giftale_funnel) or exists(select 1 from public.giftale_saves) then raise exception 'cross user read accepted';end if;
end $$;
reset role;
do $$ begin if not exists(select 1 from giftale_ops.save_previous where user_id='f0000000-0000-4000-8000-000000000001' and revision=1 and not(payload?'test')) then raise exception 'backup not retained'; end if;end $$;
select true as all_db_assertions_passed;
rollback;
