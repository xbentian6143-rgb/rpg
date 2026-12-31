-- Only on giftale-dev, within a rollback. Uses a temporary synthetic account.
begin;
update giftale_territory_private.stage1_control set registration_open=true where id=1;
do $$
declare
  u uuid := gen_random_uuid(); c text := 'territory-stage1-synthetic';
  p jsonb; answer jsonb; h text; nowrev bigint;
begin
  -- Clone only a minimum valid saved-state shape; no actual account is modified.
  p:=jsonb_build_object('edition','giftale-v2','schemaVersion',1,'activeCharacterId',c,
    'account',jsonb_build_object('id',u),
    'characters',jsonb_build_object(c,jsonb_build_object('id',c,'progress',
       jsonb_build_object('level',35,'learning',jsonb_build_object('seed',606),'records',jsonb_build_object('world-tree',jsonb_build_object('level',35))))));
  insert into auth.users(id,aud,role,created_at,updated_at) values(u,'authenticated','authenticated',now(),now());
  insert into public.giftale_v2_saves(user_id,payload,revision) values(u,p,1);
  perform set_config('request.jwt.claim.sub',u::text,true);
  execute 'set local role authenticated';
  answer:=public.giftale_territory_stage1_join(c);
  if answer->>'qualified'<>'false' then raise exception 'premature qualification';end if;
  h:=answer->>'homeSide';
  execute 'reset role';
  -- The state is synced under the normal save revision; wrong home cannot qualify.
  p:=jsonb_set(p,array['characters',c,'progress','territoryChapter6V1'],
    jsonb_build_object('version',1,'tutorial',true,'chapter','done','winner',case when h='A' then 'B' else 'A' end,
    'players',jsonb_build_object('trainee',jsonb_build_object('side',case when h='A' then 'B' else 'A' end))),true);
  update public.giftale_v2_saves set payload=p,revision=2 where user_id=u;
  execute 'set local role authenticated';
  answer:=public.giftale_territory_stage1_join(c);
  if answer->>'qualified'<>'false' then raise exception 'wrong homeland qualified';end if;
  execute 'reset role';
  p:=jsonb_set(p,array['characters',c,'progress','territoryChapter6V1','winner'],to_jsonb(h));
  p:=jsonb_set(p,array['characters',c,'progress','territoryChapter6V1','players','trainee','side'],to_jsonb(h));
  update public.giftale_v2_saves set payload=p,revision=3 where user_id=u;
  execute 'set local role authenticated';
  answer:=public.giftale_territory_stage1_join(c);
  if answer->>'qualified'<>'true' or answer->>'campaignOpen'<>'false' then raise exception 'qualification or gate incorrect';end if;
  execute 'reset role';
  select revision into nowrev from public.giftale_v2_saves where user_id=u;
  if nowrev<>3 then raise exception 'territory mutated cloud save';end if;
end $$;
select 'PASS: no qualification before completion, wrong side rejected, synced completion qualifies, campaign remains closed, save revision unchanged' as result;
rollback;
