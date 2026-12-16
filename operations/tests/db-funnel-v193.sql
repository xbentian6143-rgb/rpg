-- Development only: writes are synthetic and rolled back.
begin;
insert into auth.users(id) values ('f1930000-0000-4000-8000-000000000001'),('f1930000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f1930000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare r record; begin
 insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version,referrer_host,stages_seen)
 values(auth.uid(),'other','intro:concept',1,'193-dev','indie.gamewith.jp',array['title','concept']);
 insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version,referrer_host,stages_seen)
 values(auth.uid(),'direct','battle',4,'193-dev',null,array['tutorial_move','tutorial_cast','concept'])
 on conflict(user_id) do update set source=excluded.source,referrer_host=excluded.referrer_host,last_stage=excluded.last_stage,stage_rank=excluded.stage_rank,version=excluded.version,stages_seen=excluded.stages_seen;
 update public.giftale_funnel set stages_seen=array['home'],stage_rank=0,referrer_host='note.com' where user_id=auth.uid();
 select * into r from public.giftale_funnel where user_id=auth.uid();
 if r.source<>'other' or r.referrer_host<>'indie.gamewith.jp' or r.stage_rank<>4 or r.stages_seen<>array['concept','home','title','tutorial_cast','tutorial_move'] then raise exception 'first attribution or stage merge failed';end if;
 begin update public.giftale_funnel set stages_seen=array['secret'] where user_id=auth.uid();raise exception 'invalid stage accepted';exception when check_violation then null;end;
 begin insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version,referrer_host) values('f1930000-0000-4000-8000-000000000002','other','home',5,'193-dev','example.com');raise exception 'cross user accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"sub":"f1930000-0000-4000-8000-000000000002","role":"authenticated"}',true);
 if exists(select 1 from public.giftale_funnel) then raise exception 'cross user read accepted';end if;
 begin insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version,referrer_host) values(auth.uid(),'other','home',5,'193-dev','example.com/private?token=secret');raise exception 'full URL accepted';exception when check_violation then null;end;
 -- Old client can still insert without new columns; later visits do not invent first-touch host.
 insert into public.giftale_funnel(user_id,source,last_stage,stage_rank,version) values(auth.uid(),'other','home',5,'192-dev');
 update public.giftale_funnel set referrer_host='note.com',stages_seen=array['home'] where user_id=auth.uid();
 if exists(select 1 from public.giftale_funnel where referrer_host is not null) then raise exception 'unknown first host overwritten';end if;
end $$;
reset role;
select true as funnel_v193_checks_passed;
rollback;
