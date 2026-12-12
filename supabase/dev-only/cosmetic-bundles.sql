-- Development only, depends on mailbox-store.sql
alter table giftale_store.products drop constraint products_kind_check;
alter table giftale_store.products add constraint products_kind_check check(kind in ('outfit','theme','legColor','shoeColor','hat','cape','accessory','held','bundle'));
create table giftale_store.bundle_parts(bundle_id text references giftale_store.products(id),part_id text references giftale_store.products(id),primary key(bundle_id,part_id),check(bundle_id<>part_id));
alter table giftale_store.bundle_parts enable row level security;
insert into giftale_store.products(id,kind,asset,name,description,price_yen) values ('set-sage','bundle','sage','白銀の賢者セット','5点のコーディネート',450),
('sage-outfit','outfit','9','白銀の法衣','白銀の賢者シリーズ',100),
('sage-legColor','legColor','#cbd2df','白銀の下衣','白銀の賢者シリーズ',100),
('sage-shoeColor','shoeColor','#8593b0','白銀の靴','白銀の賢者シリーズ',100),
('sage-hat','hat','4','白銀の魔道帽','白銀の賢者シリーズ',100),
('sage-held','held','8','月晶の杖','白銀の賢者シリーズ',100),
('set-knight','bundle','knight','紅蓮の騎士セット','5点のコーディネート',450),
('knight-outfit','outfit','10','紅蓮の鎧','紅蓮の騎士シリーズ',100),
('knight-legColor','legColor','#5b2934','紅蓮の下衣','紅蓮の騎士シリーズ',100),
('knight-shoeColor','shoeColor','#6d3542','紅蓮の靴','紅蓮の騎士シリーズ',100),
('knight-cape','cape','3','紅蓮のマント','紅蓮の騎士シリーズ',100),
('knight-held','held','9','紅蓮の剣','紅蓮の騎士シリーズ',100),
('set-forest','bundle','forest','森の精霊使いセット','5点のコーディネート',450),
('forest-outfit','outfit','11','精霊の旅装','森の精霊使いシリーズ',100),
('forest-legColor','legColor','#456d48','精霊の下衣','森の精霊使いシリーズ',100),
('forest-shoeColor','shoeColor','#755a39','精霊の靴','森の精霊使いシリーズ',100),
('forest-hat','hat','5','精霊の帽子','森の精霊使いシリーズ',100),
('forest-accessory','accessory','3','翡翠の耳飾り','森の精霊使いシリーズ',100);
insert into giftale_store.bundle_parts values ('set-sage','sage-outfit'),('set-sage','sage-legColor'),('set-sage','sage-shoeColor'),('set-sage','sage-hat'),('set-sage','sage-held'),('set-knight','knight-outfit'),('set-knight','knight-legColor'),('set-knight','knight-shoeColor'),('set-knight','knight-cape'),('set-knight','knight-held'),('set-forest','forest-outfit'),('set-forest','forest-legColor'),('set-forest','forest-shoeColor'),('set-forest','forest-hat'),('set-forest','forest-accessory');
create or replace function giftale_store.api(op text,arg jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); linked boolean; n giftale_store.notices%rowtype; prod giftale_store.products%rowtype; nid uuid;
begin
if me is null then raise exception '認証が必要です';end if;
linked:=exists(select 1 from auth.identities where user_id=me and provider in ('google','apple'));
if op='summary' then
return jsonb_build_object('linked',linked,'friends',case when linked then (select count(*) from giftale_social.links where me in(a,b) and sender<>me and not accepted) else 0 end,'unread',(select count(*) from giftale_store.notices n0 where n0.active and n0.published_at<=now() and (n0.expires_at is null or n0.expires_at>now()) and not exists(select 1 from giftale_store.reads r where r.uid=me and r.notice_id=n0.id)),'unclaimed',(select count(*) from giftale_store.notices n0 where n0.active and n0.gift_id is not null and n0.published_at<=now() and (n0.expires_at is null or n0.expires_at>now()) and not exists(select 1 from giftale_store.reads r where r.uid=me and r.notice_id=n0.id and r.claimed_at is not null)),'owned',coalesce((select jsonb_agg(product_id) from giftale_store.ownership where uid=me),'[]'::jsonb));
elsif op='inbox' then
return coalesce((select jsonb_agg(jsonb_build_object('id',n0.id,'title',n0.title,'body',n0.body,'category',n0.category,'published_at',n0.published_at,'expires_at',n0.expires_at,'read',r.read_at is not null,'claimed',r.claimed_at is not null,'gift',p.name,'gift_id',p.id) order by n0.published_at desc,n0.id) from giftale_store.notices n0 left join giftale_store.reads r on r.notice_id=n0.id and r.uid=me left join giftale_store.products p on p.id=n0.gift_id where n0.active and n0.published_at<=now() and (n0.expires_at is null or n0.expires_at>now())),'[]'::jsonb);
elsif op='catalog' then
return coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('owned',case when p.kind='bundle' then b.missing=0 else o.uid is not null end,'parts',b.parts,'missing',b.missing,'effective_price',case when p.kind='bundle' then ceil(p.price_yen::numeric*b.missing/nullif(b.total,0))::int else p.price_yen end) order by case when p.kind='bundle' then 0 else 1 end,p.kind,p.price_yen,p.id) from giftale_store.products p left join giftale_store.ownership o on o.product_id=p.id and o.uid=me left join lateral (select count(*) total,count(*) filter(where ow.uid is null) missing,coalesce(jsonb_agg(jsonb_build_object('id',pp.id,'kind',pp.kind,'asset',pp.asset,'name',pp.name,'owned',ow.uid is not null) order by pp.kind),'[]'::jsonb) parts from giftale_store.bundle_parts bp join giftale_store.products pp on pp.id=bp.part_id left join giftale_store.ownership ow on ow.product_id=pp.id and ow.uid=me where bp.bundle_id=p.id) b on true where p.for_sale or o.uid is not null),'[]'::jsonb);
elsif op in ('read','claim') then
nid:=(arg->>'id')::uuid;
select * into n from giftale_store.notices where id=nid and active and published_at<=now() and (expires_at is null or expires_at>now());
if not found then raise exception 'お知らせがありません';end if;
if op='claim' then
if not linked then raise exception 'プレゼントの受取にはGoogle連携が必要です';end if;
if n.gift_id is null then raise exception 'プレゼントがありません';end if;
insert into giftale_store.ownership(uid,product_id,source) select me,part_id,'gift' from giftale_store.bundle_parts where bundle_id=n.gift_id on conflict do nothing;
insert into giftale_store.ownership(uid,product_id,source) values(me,n.gift_id,'gift') on conflict do nothing;
insert into giftale_store.reads(uid,notice_id,claimed_at) values(me,nid,now()) on conflict(uid,notice_id) do update set claimed_at=coalesce(giftale_store.reads.claimed_at,excluded.claimed_at);
else insert into giftale_store.reads(uid,notice_id) values(me,nid) on conflict do nothing;end if;
elsif op='buy_test' then
if not linked then raise exception '購入にはGoogle連携が必要です';end if;
select * into prod from giftale_store.products where id=arg->>'id' and for_sale;
if not found then raise exception '販売中の商品ではありません';end if;
perform pg_advisory_xact_lock(hashtext(me::text));
insert into giftale_store.ownership(uid,product_id,source) select me,part_id,'test_purchase' from giftale_store.bundle_parts where bundle_id=prod.id on conflict do nothing;
insert into giftale_store.ownership(uid,product_id,source) values(me,prod.id,'test_purchase') on conflict do nothing;
else raise exception '不明な操作';end if;
return jsonb_build_object('ok',true);
end$$;
