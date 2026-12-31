-- Development only. Every membership and audit change is rolled back.
begin;
update giftale_territory_private.stage1_control set registration_open=true where id=1;
do $$
declare 
 actors jsonb; row1 jsonb; row2 jsonb; again jsonb; changed jsonb; rec record;
begin
 if exists(select 1 from giftale_territory_private.memberships) then
  raise exception 'requires an empty isolated dev ledger';
 end if;
 select jsonb_agg(jsonb_build_object('u',user_id,'c',character_id,'login',login_id)) into actors
 from (
 select s.user_id,s.payload->>'activeCharacterId' as character_id, coalesce((select b.login_id from giftale_v2.login_binding b where b.owner_id=s.user_id limit 1),s.user_id) as login_id
 from public.giftale_v2_saves s where s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->'records' ? 'world-tree'
 order by s.user_id limit 3
 ) q;
 if jsonb_array_length(actors)<3 then raise exception 'not enough test saves';end if;
 -- A reserve receives a fixed homeland but does not join the faction counts.
 insert into giftale_territory_private.reserves(user_id,character_id)
 values ((actors->2->>'u')::uuid, actors->2->>'c');
 perform set_config('request.jwt.claim.sub',actors->0->>'login',true);
 execute 'set local role authenticated';
 row1:=public.giftale_territory_stage1_join(actors->0->>'c');
 again:=public.giftale_territory_stage1_join(actors->0->>'c');
 if row1 is distinct from again or row1->>'side'<>'A' or row1->>'campaignOpen'<>'false' then
  raise exception 'assignment or retry failed';
 end if;
 begin
  perform public.giftale_territory_stage1_join('invalid-other-character');
  raise exception 'wrong character accepted';
 exception when sqlstate 'P0001' then null;
 end;
 if has_table_privilege(current_user,'giftale_territory_private.memberships','SELECT')
 or has_table_privilege(current_user,'giftale_territory_private.memberships','UPDATE')
 or has_function_privilege(current_user,'giftale_territory_private.change_membership(uuid,text,text,text)','EXECUTE') then
  raise exception 'private ledger accessible';
 end if;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',actors->1->>'login',true);
 execute 'set local role authenticated';
 row2:=public.giftale_territory_stage1_join(actors->1->>'c');
 if row2->>'side'<>'B' then raise exception 'assignment balance failed';end if;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',actors->2->>'login',true);
 execute 'set local role authenticated';
 row2:=public.giftale_territory_stage1_join(actors->2->>'c');
 if row2->>'side' is not null or row2->>'homeSide' not in ('A','B') then raise exception 'reserve assignment failed';end if;
 execute 'reset role';
 perform giftale_territory_private.change_membership((actors->2->>'u')::uuid,actors->2->>'c','B','verification');
 execute 'set local role authenticated';
 changed:=public.giftale_territory_stage1_join(actors->2->>'c');
 if changed->>'side'<>'B' or changed->>'homeSide'<>row2->>'homeSide' or changed->>'revision'<>'2' then
  raise exception 'administrative transfer failed';
 end if;
 execute 'reset role';
 if has_function_privilege('anon','public.giftale_territory_stage1_join(text)','EXECUTE') then raise exception 'anon is authorized';end if;
end $$;
select 'PASS assignment, idempotency, assigned balance, reserve, transfer, isolation, campaign closed' as result;
rollback;
