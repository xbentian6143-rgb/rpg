create or replace function giftale_social.snapshot(who uuid) returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('name',coalesce(nullif(left(btrim(p->>'avatarName'),6),''),'あなた'),'level',p->'level','hp',p->'hp','mp',p->'mp','power',p->'power','defense',p->'defense','g',p->'g','appearance',coalesce(f.appearance,p->'avatarAppearance'),'learningDeck',f.deck,'learning',jsonb_build_object('spells',coalesce((select jsonb_agg(s) from jsonb_array_elements(p->'learning'->'spells') s where f.deck ? (s->>'id')),'[]'::jsonb),'talents',coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'learning'->'talents') t(k,v) where exists(select 1 from jsonb_array_elements(p->'learning'->'spells') s where f.deck ? (s->>'id') and s->>'core'=k)),'{}'::jsonb),'tuning',coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(p->'learning'->'tuning','{}')) t(k,v) where f.deck ? k),'{}'::jsonb)),'uses',coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(p->'uses','{}')) t(k,v) where exists(select 1 from jsonb_array_elements(p->'learning'->'spells') s where f.deck ? (s->>'id') and s->>'core'=k)),'{}'::jsonb),'spellUses',coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(p->'spellUses','{}')) t(k,v) where f.deck ? k),'{}'::jsonb)) from giftale_social.profiles f cross join lateral (select giftale_social.progress(who) p) x where f.uid=who and f.deck is not null and p is not null
$$;

create or replace function giftale_social.api(op text,arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other uuid; pr jsonb; d jsonb; rid uuid; n int; res jsonb; v_dungeon text; 
begin
if me is null or not exists(select 1 from auth.identities where user_id=me and provider in ('google','apple')) then raise exception '連携済みアカウントが必要です'; end if;
insert into giftale_social.profiles(uid) values(me) on conflict(uid) do nothing;
if op='list' then
return jsonb_build_object('code',(select code from giftale_social.profiles where uid=me),'deck',(select deck from giftale_social.profiles where uid=me),'appearance',(select appearance from giftale_social.profiles where uid=me),'links',coalesce((select jsonb_agg(jsonb_build_object('uid',f.uid,'code',f.code,'name',coalesce(nullif(left(btrim(giftale_social.progress(f.uid)->>'avatarName'),6),''),'あなた'),'level',giftale_social.progress(f.uid)->'level','accepted',l.accepted,'incoming',l.sender<>me,'ready',f.deck is not null)) from giftale_social.links l join giftale_social.profiles f on f.uid=case when l.a=me then l.b else l.a end where me in(l.a,l.b)),'[]'::jsonb),'lent',(select count(*) from giftale_social.runs where lender=me),'cleared',(select count(*) from giftale_social.runs where lender=me and outcome='clears'),'borrowed',(select count(distinct id) from giftale_social.runs where borrower=me),'borrowedCleared',(select count(distinct id) from giftale_social.runs where borrower=me and outcome='clears'));
elsif op='search' then
select uid into other from giftale_social.profiles where code=upper(trim(arg->>'code'));
if other is null or other=me then raise exception 'フレンドIDが見つかりません（自分のIDは検索できません）';end if;
pr:=giftale_social.progress(other);
if pr is null then raise exception '相手のキャラクターがまだ作成されていません';end if;
select case when accepted then 'accepted' when sender=me then 'sent' else 'incoming' end into v_dungeon from giftale_social.links where a=least(me,other) and b=greatest(me,other);
return jsonb_build_object('code',upper(trim(arg->>'code')),'name',coalesce(nullif(left(btrim(pr->>'avatarName'),6),''),'あなた'),'level',pr->'level','appearance',case when jsonb_typeof(pr->'avatarAppearance')='object' then pr->'avatarAppearance' else null end,'status',coalesce(v_dungeon,'none'));
elsif op='request' then
select uid into other from giftale_social.profiles where code=upper(trim(arg->>'code'));
if other is null or other=me then raise exception 'フレンドIDが無効です'; end if;
perform pg_advisory_xact_lock(771802);
if exists(select 1 from giftale_social.links where a=least(me,other) and b=greatest(me,other)) then return jsonb_build_object('ok',true);end if;
if (select count(*) from giftale_social.links where me in(a,b) and accepted)>=50 or (select count(*) from giftale_social.links where other in(a,b) and accepted)>=50 then raise exception 'フレンド枠がいっぱいです';end if;
if (select count(*) from giftale_social.links where sender=me and not accepted)>=50 then raise exception '送信済みの申請が多すぎます';end if;
if (select count(*) from giftale_social.links where other in(a,b) and sender<>other and not accepted)>=50 then raise exception '相手の申請枠がいっぱいです';end if;
insert into giftale_social.links(a,b,sender) values(least(me,other),greatest(me,other),me) on conflict do nothing;
elsif op in ('accept','remove') then
other:=(arg->>'uid')::uuid;
perform pg_advisory_xact_lock(771802);
if op='accept' then
if (select count(*) from giftale_social.links where me in(a,b) and accepted)>=50 or (select count(*) from giftale_social.links where other in(a,b) and accepted)>=50 then raise exception 'フレンド枠がいっぱいです';end if;
update giftale_social.links set accepted=true where a=least(me,other) and b=greatest(me,other) and sender=other and not accepted;if not found then raise exception '申請がありません';end if;insert into giftale_social.friend_history(a,b) values(least(me,other),greatest(me,other)) on conflict do nothing;
else delete from giftale_social.links where a=least(me,other) and b=greatest(me,other);end if;
elsif op='publish' then
pr:=giftale_social.progress(me);d:=arg->'deck';
if pr is null or jsonb_typeof(d) is distinct from 'array' or jsonb_array_length(d) not between 1 and 6 then raise exception '装備魔法が無効です';end if;
if (select count(distinct x) from jsonb_array_elements_text(d) x)<>jsonb_array_length(d) or exists(select 1 from jsonb_array_elements_text(d) x where not exists(select 1 from jsonb_array_elements(pr->'learning'->'spells') s where s->>'id'=x and s->>'core' not in ('space','@effectbuff'))) then raise exception '未習得魔法です';end if;
if jsonb_typeof(arg->'appearance') is distinct from 'object' or octet_length((arg->'appearance')::text)>2000 then raise exception '外見が無効です';end if;
update giftale_social.profiles set deck=d,appearance=arg->'appearance' where uid=me;
elsif op='detail' then
other:=(arg->>'uid')::uuid;
if not exists(select 1 from giftale_social.links where a=least(me,other) and b=greatest(me,other) and accepted) then raise exception 'フレンドではありません';end if;
pr:=giftale_social.snapshot(other);if pr is null then raise exception '貸出設定がありません';end if;return pr;
elsif op='borrow' then
d:=arg->'uids'; v_dungeon:=arg->>'dungeon';rid:=(arg->>'run')::uuid;
if jsonb_typeof(d) is distinct from 'array' or jsonb_array_length(d) not between 1 and 3 or (select count(distinct x) from jsonb_array_elements_text(d) x)<>jsonb_array_length(d) or v_dungeon is null or length(v_dungeon)>80 then raise exception '編成が無効です';end if;
if not exists(select 1 from public.giftale_master m where m.id='dungeons' and (m.payload->'dungeonIds') ? v_dungeon) then raise exception 'ダンジョンが無効です';end if;
select ordinality into n from public.giftale_master m cross join lateral jsonb_array_elements_text(m.payload->'dungeonIds') with ordinality j(x,ordinality) where m.id='dungeons' and j.x=v_dungeon;
if n<4 or jsonb_array_length(d)>least(3,((n-1)/3)) then raise exception '召喚人数が無効です';end if;
perform pg_advisory_xact_lock(hashtext(rid::text));
if exists(select 1 from giftale_social.runs r where r.id=rid) and ((select count(*) from giftale_social.runs r where r.id=rid)<>jsonb_array_length(d) or exists(select 1 from giftale_social.runs r where r.id=rid and (r.borrower<>me or r.dungeon<>v_dungeon or r.outcome is not null or not (d ? r.lender::text)))) then raise exception '探索IDが使用済みです';end if;
res:='[]'::jsonb;
for other in select x::uuid from jsonb_array_elements_text(d) x loop
if not exists(select 1 from giftale_social.links where a=least(me,other) and b=greatest(me,other) and accepted) then raise exception 'フレンドではありません';end if;
pr:=giftale_social.snapshot(other);if pr is null or jsonb_array_length(pr->'learning'->'spells')=0 then raise exception '貸出設定がありません';end if;
insert into giftale_social.runs(id,borrower,lender,dungeon) values(rid,me,other,v_dungeon) on conflict do nothing;
res:=res||jsonb_build_array(jsonb_build_object('uid',other,'character',pr));
end loop;return res;
elsif op='finish' then
if coalesce(arg->>'outcome','') not in ('clears','retreats','defeats') then raise exception '結果が無効です';end if;
update giftale_social.runs set outcome=arg->>'outcome' where id=(arg->>'run')::uuid and borrower=me and outcome is null;
else raise exception '不明な操作';end if;
return jsonb_build_object('ok',true);
end$$;
