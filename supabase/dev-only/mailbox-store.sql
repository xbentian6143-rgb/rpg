-- DEVELOPMENT ONLY: test purchases and sample announcements. Remove buy_test and seed notices before production deployment.
create schema if not exists giftale_store;
revoke all on schema giftale_store from public,anon,authenticated;
grant usage on schema giftale_store to authenticated;
create table giftale_store.products(id text primary key,kind text not null check(kind in ('outfit','theme')),asset text not null,name text not null,description text not null,price_yen integer not null check(price_yen>=0),for_sale boolean not null default true,unique(kind,asset));
create table giftale_store.notices(id uuid primary key default gen_random_uuid(),title text not null check(char_length(title) between 1 and 100),body text not null check(char_length(body) between 1 and 4000),category text not null default 'info' check(category in ('info','dungeon','event','costume')),gift_id text references giftale_store.products(id),published_at timestamptz not null default now(),expires_at timestamptz,active boolean not null default true);
create table giftale_store.reads(uid uuid references auth.users(id) on delete cascade,notice_id uuid references giftale_store.notices(id) on delete cascade,read_at timestamptz not null default now(),claimed_at timestamptz,primary key(uid,notice_id));
create table giftale_store.ownership(uid uuid references auth.users(id) on delete cascade,product_id text references giftale_store.products(id),source text not null check(source in ('test_purchase','gift','paid')),created_at timestamptz default now(),primary key(uid,product_id));
alter table giftale_store.products enable row level security;
alter table giftale_store.notices enable row level security;
alter table giftale_store.reads enable row level security;
alter table giftale_store.ownership enable row level security;
insert into giftale_store.products values
('outfit-star','outfit','6','星詠みのローブ','夜空を思わせる藍色と金色の衣装。',300,false),
('outfit-rose','outfit','7','薔薇の魔道士服','深紅と淡い金色の魔道士服。',300,true),
('outfit-moon','outfit','8','月影の旅装','銀色の装飾をあしらった旅装。',300,true),
('theme-aurora','theme','aurora','極光の夜','夜空とオーロラをイメージした世界テーマ。',500,true);
create function giftale_store.api(op text,arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); linked boolean; n giftale_store.notices%rowtype; prod giftale_store.products%rowtype; nid uuid;
begin
if me is null then raise exception '認証が必要です';end if;
linked:=exists(select 1 from auth.identities where user_id=me and provider in ('google','apple'));
if op='summary' then
return jsonb_build_object('linked',linked,'friends',case when linked then (select count(*) from giftale_social.links where me in(a,b) and sender<>me and not accepted) else 0 end,'unread',(select count(*) from giftale_store.notices n0 where n0.active and n0.published_at<=now() and (n0.expires_at is null or n0.expires_at>now()) and not exists(select 1 from giftale_store.reads r where r.uid=me and r.notice_id=n0.id)),'unclaimed',(select count(*) from giftale_store.notices n0 where n0.active and n0.gift_id is not null and n0.published_at<=now() and (n0.expires_at is null or n0.expires_at>now()) and not exists(select 1 from giftale_store.reads r where r.uid=me and r.notice_id=n0.id and r.claimed_at is not null)),'owned',coalesce((select jsonb_agg(product_id) from giftale_store.ownership where uid=me),'[]'::jsonb));
elsif op='inbox' then
return coalesce((select jsonb_agg(jsonb_build_object('id',n0.id,'title',n0.title,'body',n0.body,'category',n0.category,'published_at',n0.published_at,'expires_at',n0.expires_at,'read',r.read_at is not null,'claimed',r.claimed_at is not null,'gift',p.name,'gift_id',p.id) order by n0.published_at desc,n0.id) from giftale_store.notices n0 left join giftale_store.reads r on r.notice_id=n0.id and r.uid=me left join giftale_store.products p on p.id=n0.gift_id where n0.active and n0.published_at<=now() and (n0.expires_at is null or n0.expires_at>now())),'[]'::jsonb);
elsif op='catalog' then
return coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('owned',o.uid is not null) order by p.kind,p.price_yen,p.id) from giftale_store.products p left join giftale_store.ownership o on o.product_id=p.id and o.uid=me where p.for_sale or o.uid is not null),'[]'::jsonb);
elsif op in ('read','claim') then
nid:=(arg->>'id')::uuid;
select * into n from giftale_store.notices where id=nid and active and published_at<=now() and (expires_at is null or expires_at>now());
if not found then raise exception 'お知らせがありません';end if;
if op='claim' then
if not linked then raise exception 'プレゼントの受取にはGoogle連携が必要です';end if;
if n.gift_id is null then raise exception 'プレゼントがありません';end if;
insert into giftale_store.ownership(uid,product_id,source) values(me,n.gift_id,'gift') on conflict do nothing;
insert into giftale_store.reads(uid,notice_id,claimed_at) values(me,nid,now()) on conflict(uid,notice_id) do update set claimed_at=coalesce(giftale_store.reads.claimed_at,excluded.claimed_at);
else insert into giftale_store.reads(uid,notice_id) values(me,nid) on conflict do nothing;end if;
elsif op='buy_test' then
if not linked then raise exception '購入にはGoogle連携が必要です';end if;
select * into prod from giftale_store.products where id=arg->>'id' and for_sale;
if not found then raise exception '販売中の商品ではありません';end if;
insert into giftale_store.ownership(uid,product_id,source) values(me,prod.id,'test_purchase') on conflict do nothing;
else raise exception '不明な操作';end if;
return jsonb_build_object('ok',true);
end$$;
revoke all on all functions in schema giftale_store from public,anon,authenticated;
grant execute on function giftale_store.api(text,jsonb) to authenticated;
create function public.giftale_store(op text,arg jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path='' as $$select giftale_store.api(op,arg)$$;
revoke all on function public.giftale_store(text,jsonb) from public,anon,authenticated;
grant execute on function public.giftale_store(text,jsonb) to authenticated;
insert into giftale_store.notices(title,body,category,gift_id) values('【開発テスト】お知らせ機能が登場！','お知らせとプレゼント受取機能の動作確認用です。\n星詠みのローブを受け取って、着せ替え画面で装備してみてください。','costume','outfit-star'),('【開発テスト】ショップをオープンしました','衣装・世界テーマを購入できるテストショップです。現在は決済なしで試せます。実際のお金はかかりません。','info',null);