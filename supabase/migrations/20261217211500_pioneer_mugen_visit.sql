-- Record a voluntary visit to the public Mugen listing; no review verification or reward for reviews.
ALTER TABLE giftale_campaign.pioneer ADD COLUMN IF NOT EXISTS mugen_visited_at timestamptz;
CREATE OR REPLACE FUNCTION public.giftale_pioneer(op text, arg jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid := auth.uid();
 rowdata giftale_campaign.pioneer%rowtype;
 payload jsonb;
 prog jsonb;
 days int := 0;
 chapter1 boolean := false;
 referrals int := 0;
 referrer uuid;
 reward text;
 ok boolean;
 q int;
 lim int;
 ans jsonb;
begin
 if uid is null then raise exception 'authentication required'; end if;
 if op not in ('status','register','x_visit','mugen_visit','survey','claim') then raise exception 'invalid operation'; end if;
 select s.payload into payload from public.giftale_saves s where s.user_id=uid;
 prog := payload->'characters'->(payload->>'activeCharacterId')->'progress';
 if op='register' and payload is null and arg->>'code' ~ '^[0-9a-fA-F-]{36}$' then
  select user_id into referrer from giftale_campaign.pioneer where code::text=lower(arg->>'code') and user_id<>uid;
 end if;
 insert into giftale_campaign.pioneer(user_id,referred_by) values(uid,referrer) on conflict(user_id) do nothing;
 select * into rowdata from giftale_campaign.pioneer where user_id=uid for update;
 if op='register' and referrer is not null and rowdata.referred_by is null and payload is null then
  update giftale_campaign.pioneer set referred_by=referrer where user_id=uid;
 end if;
 select count(*) into days from (
  select key from jsonb_each(case when jsonb_typeof(payload->'playStats'->'days')='object' then payload->'playStats'->'days' else '{}'::jsonb end) where value='true'::jsonb and key ~ '^\d{4}-\d{2}-\d{2}$'
  union
  select key from jsonb_each(case when jsonb_typeof(payload->'playStats'->'visitDaysV1')='object' then payload->'playStats'->'visitDaysV1' else '{}'::jsonb end) where value='true'::jsonb and key ~ '^\d{4}-\d{2}-\d{2}$'
 ) d;
 chapter1 := coalesce(prog->'records'->'flame-ruins' not in ('null'::jsonb,'false'::jsonb,'0'::jsonb),false);
 select count(*) into referrals from giftale_campaign.pioneer r join public.giftale_saves s on s.user_id=r.user_id where r.referred_by=uid
 and s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->>'giftaleIntro'='done'
 and coalesce(s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->'records'->'grass-cave' not in ('null'::jsonb,'false'::jsonb,'0'::jsonb),false)
 and (s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->'tutorialCompleteV2'='true'::jsonb
 or s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->'spellWorkshopV1'->'tuned'='true'::jsonb);
 if op='x_visit' then
  update giftale_campaign.pioneer set x_visited_at=coalesce(x_visited_at,now()) where user_id=uid;
 elsif op='mugen_visit' then
  update giftale_campaign.pioneer set mugen_visited_at=coalesce(mugen_visited_at,now()) where user_id=uid;
 elsif op='survey' and rowdata.survey_at is null then
  if jsonb_typeof(arg->'answers') is distinct from 'array' or jsonb_array_length(arg->'answers')<>5 then raise exception 'five answers required'; end if;
  for q in 0..4 loop
   ans:=arg->'answers'->q; lim:=case when q in (0,4) then 5 else 7 end;
   if jsonb_typeof(ans) is distinct from 'array' then raise exception 'invalid answer'; end if;
   if jsonb_array_length(ans)<1 or jsonb_array_length(ans)>lim or (q in (0,4) and jsonb_array_length(ans)<>1) then raise exception 'invalid answer count'; end if;
   if exists(select 1 from jsonb_array_elements(ans) a where jsonb_typeof(a)<>'number' or a::text !~ '^[0-6]$') then raise exception 'invalid answer value'; end if;
   if exists(select 1 from jsonb_array_elements(ans) a where a::text::int>=lim) or (select count(distinct a) from jsonb_array_elements(ans) a)<>jsonb_array_length(ans) then raise exception 'invalid answer value'; end if;
  end loop;
  if length(coalesce(arg->>'memo',''))>500 then raise exception 'memo too long'; end if;
  update giftale_campaign.pioneer set survey=jsonb_build_object('version',1,'answers',arg->'answers','memo',coalesce(arg->>'memo','')),survey_at=now() where user_id=uid;
 elsif op='claim' then
  reward:=arg->>'reward';
  ok:=case reward when 'hat' then rowdata.x_visited_at is not null when 'outfit' then days>=3 when 'lower' then rowdata.mugen_visited_at is not null or 'lower'=any(rowdata.claimed) when 'cape' then days>=7 or referrals>=1 when 'held' then rowdata.survey_at is not null when 'aura' then rowdata.claimed @> array['hat','outfit','lower','cape','held'] else false end;
  if not coalesce(ok,false) then raise exception 'reward not eligible'; end if;
  if not reward=any(rowdata.claimed) then update giftale_campaign.pioneer set claimed=array_append(claimed,reward) where user_id=uid; end if;
 end if;
 select * into rowdata from giftale_campaign.pioneer where user_id=uid;
 return jsonb_build_object('code',rowdata.code,'xVisited',rowdata.x_visited_at is not null,'mugenVisited',rowdata.mugen_visited_at is not null,'surveyDone',rowdata.survey_at is not null,'claimed',rowdata.claimed,'days',days,'chapter1',chapter1,'referrals',referrals);
end $function$;

REVOKE ALL ON FUNCTION public.giftale_pioneer(text,jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.giftale_pioneer(text,jsonb) TO authenticated;
