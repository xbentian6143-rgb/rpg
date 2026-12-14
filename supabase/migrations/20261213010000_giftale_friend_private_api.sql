create schema if not exists giftale_social;
revoke all on schema giftale_social from public,anon,authenticated;
grant usage on schema giftale_social to authenticated;
create table giftale_social.profiles(uid uuid primary key references auth.users(id) on delete cascade,code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),deck jsonb,appearance jsonb);
create table giftale_social.links(a uuid references auth.users(id) on delete cascade,b uuid references auth.users(id) on delete cascade,sender uuid not null,accepted boolean not null default false,created_at timestamptz default now(),primary key(a,b),check(a<b and sender in(a,b)));
create table giftale_social.runs(id uuid not null,borrower uuid references auth.users(id) on delete cascade,lender uuid references auth.users(id) on delete cascade,dungeon text not null,outcome text check(outcome in('clears','retreats','defeats')),created_at timestamptz default now(),primary key(id,lender));
alter table giftale_social.profiles enable row level security;
alter table giftale_social.links enable row level security;
alter table giftale_social.runs enable row level security;
create function giftale_social.progress(who uuid) returns jsonb language sql stable set search_path='' as $$select payload->'characters'->(payload->>'activeCharacterId')->'progress' from public.giftale_saves where user_id=who$$;
create function giftale_social.snapshot(who uuid) returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('name',coalesce(nullif(p->>'avatarName',''),'魔法使い'),'level',p->'level','hp',p->'hp','mp',p->'mp','power',p->'power','defense',p->'defense','g',p->'g','appearance',coalesce(f.appearance,p->'avatarAppearance'),'learningDeck',f.deck,'learning',jsonb_build_object('spells',coalesce((select jsonb_agg(s) from jsonb_array_elements(p->'learning'->'spells') s where f.deck ? (s->>'id')),'[]'::jsonb),'talents',coalesce((select jsonb_object_agg(k,v) from jsonb_each(p->'learning'->'talents') t(k,v) where exists(select 1 from jsonb_array_elements(p->'learning'->'spells') s where f.deck ? (s->>'id') and s->>'core'=k)),'{}'::jsonb),'tuning',coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(p->'learning'->'tuning','{}')) t(k,v) where f.deck ? k),'{}'::jsonb)),'uses',coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(p->'uses','{}')) t(k,v) where exists(select 1 from jsonb_array_elements(p->'learning'->'spells') s where f.deck ? (s->>'id') and s->>'core'=k)),'{}'::jsonb),'spellUses',coalesce((select jsonb_object_agg(k,v) from jsonb_each(coalesce(p->'spellUses','{}')) t(k,v) where f.deck ? k),'{}'::jsonb)) from giftale_social.profiles f cross join lateral (select giftale_social.progress(who) p) x where f.uid=who and f.deck is not null and p is not null
$$;
create function giftale_social.api(op text,arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); other uuid; pr jsonb; d jsonb; rid uuid; n int; res jsonb; dungeon text; 
begin
if me is null or not exists(select 1 from auth.identities where user_id=me and provider in ('google','apple')) then raise exception '連携済みアカウントが必要です'; end if;
insert into giftale_social.profiles(uid) values(me) on conflict(uid) do nothing;
if op='list' then
return jsonb_build_object('code',(select code from giftale_social.profiles where uid=me),'deck',(select deck from giftale_social.profiles where uid=me),'appearance',(select appearance from giftale_social.profiles where uid=me),'links',coalesce((select jsonb_agg(jsonb_build_object('uid',f.uid,'code',f.code,'name',coalesce(giftale_social.progress(f.uid)->>'avatarName','魔法使い'),'level',giftale_social.progress(f.uid)->'level','accepted',l.accepted,'incoming',l.sender<>me,'ready',f.deck is not null)) from giftale_social.links l join giftale_social.profiles f on f.uid=case when l.a=me then l.b else l.a end where me in(l.a,l.b)),'[]'::jsonb),'lent',(select count(*) from giftale_social.runs where lender=me),'cleared',(select count(*) from giftale_social.runs where lender=me and outcome='clears'));
elsif op='request' then
select uid into other from giftale_social.profiles where code=upper(trim(arg->>'code'));
if other is null or other=me then raise exception 'フレンドIDが無効です'; end if;
perform pg_advisory_xact_lock(771802);
if (select count(*) from giftale_social.links where me in(a,b))>=50 or (select count(*) from giftale_social.links where other in(a,b))>=50 then raise exception 'フレンド枠がいっぱいです'; end if;
insert into giftale_social.links(a,b,sender) values(least(me,other),greatest(me,other),me) on conflict do nothing;
elsif op in ('accept','remove') then
other:=(arg->>'uid')::uuid;
perform pg_advisory_xact_lock(771802);
if op='accept' then update giftale_social.links set accepted=true where a=least(me,other) and b=greatest(me,other) and sender=other and not accepted;if not found then raise exception '申請がありません';end if;
else delete from giftale_social.links where a=least(me,other) and b=greatest(me,other);end if;
elsif op='publish' then
pr:=giftale_social.progress(me);d:=arg->'deck';
if pr is null or jsonb_typeof(d) is distinct from 'array' or jsonb_array_length(d) not between 1 and 6 then raise exception '装備魔法が無効です';end if;
if (select count(distinct x) from jsonb_array_elements_text(d) x)<>jsonb_array_length(d) or exists(select 1 from jsonb_array_elements_text(d) x where not exists(select 1 from jsonb_array_elements(pr->'learning'->'spells') s where s->>'id'=x)) then raise exception '未習得魔法です';end if;
if jsonb_typeof(arg->'appearance') is distinct from 'object' or octet_length((arg->'appearance')::text)>2000 then raise exception '外見が無効です';end if;
update giftale_social.profiles set deck=d,appearance=arg->'appearance' where uid=me;
elsif op='borrow' then
d:=arg->'uids'; dungeon:=arg->>'dungeon';rid:=(arg->>'run')::uuid;
if jsonb_typeof(d) is distinct from 'array' or jsonb_array_length(d) not between 1 and 3 or (select count(distinct x) from jsonb_array_elements_text(d) x)<>jsonb_array_length(d) or dungeon is null or length(dungeon)>80 then raise exception '編成が無効です';end if;
res:='[]'::jsonb;
for other in select x::uuid from jsonb_array_elements_text(d) x loop
if not exists(select 1 from giftale_social.links where a=least(me,other) and b=greatest(me,other) and accepted) then raise exception 'フレンドではありません';end if;
pr:=giftale_social.snapshot(other);if pr is null or jsonb_array_length(pr->'learning'->'spells')=0 then raise exception '貸出設定がありません';end if;
insert into giftale_social.runs(id,borrower,lender,dungeon) values(rid,me,other,dungeon) on conflict do nothing;
res:=res||jsonb_build_array(jsonb_build_object('uid',other,'character',pr));
end loop;return res;
elsif op='finish' then
if coalesce(arg->>'outcome','') not in ('clears','retreats','defeats') then raise exception '結果が無効です';end if;
update giftale_social.runs set outcome=arg->>'outcome' where id=(arg->>'run')::uuid and borrower=me and outcome is null;
else raise exception '不明な操作';end if;
return jsonb_build_object('ok',true);
end$$;
revoke all on all functions in schema giftale_social from public,anon,authenticated;
grant execute on function giftale_social.api(text,jsonb) to authenticated;
create function public.giftale_friend(op text,arg jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select giftale_social.api(op,arg)$$;
revoke all on function public.giftale_friend(text,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_friend(text,jsonb) to authenticated;