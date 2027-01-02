-- LOCAL SYNTHETIC DATABASE ONLY. Not a migration and not production deployable.
-- Prove the new grant ledger can be independent of Stripe orders, saves and
-- memberships. All products disabled initially. In production this function
-- must be called only by the server JWS verifier; it does not verify signatures.
create schema giftale_ios_launch_rehearsal;
revoke all on schema giftale_ios_launch_rehearsal from public,anon,authenticated;
grant usage on schema giftale_ios_launch_rehearsal to service_role;
create table giftale_ios_launch_rehearsal.accounts (
 owner uuid primary key,
 token uuid not null unique default gen_random_uuid()
);
create table giftale_ios_launch_rehearsal.products (
 sku text primary key,
 product_id text not null unique,
 kind text not null check(kind in ('consumable','nonConsumable')),
 enabled boolean not null default false
);
insert into giftale_ios_launch_rehearsal.products(sku,product_id,kind) values
 ('star-held','games.giftale.app.item.star_held','consumable'),
 ('set-star','games.giftale.app.item.set_star','consumable'),
 ('theme-abyss','games.giftale.app.item.theme_abyss','nonConsumable'),
 ('theme-stars','games.giftale.app.item.theme_stars','nonConsumable');
create table giftale_ios_launch_rehearsal.grants (
 environment text not null check(environment='Production'),
 original_id text not null,
 transaction_id text not null,
 owner uuid not null references giftale_ios_launch_rehearsal.accounts(owner),
 sku text not null references giftale_ios_launch_rehearsal.products(sku),
 parts jsonb not null check(jsonb_typeof(parts)='object'),
 revoked boolean not null default false,
 primary key(environment,original_id),
 unique(environment,transaction_id)
);
create table giftale_ios_launch_rehearsal.receipts (
 environment text not null check(environment='Production'),
 transaction_id text not null,
 original_id text not null,
 primary key(environment,transaction_id),
 foreign key(environment,original_id) references giftale_ios_launch_rehearsal.grants(environment,original_id)
);
alter table giftale_ios_launch_rehearsal.receipts enable row level security;
alter table giftale_ios_launch_rehearsal.accounts enable row level security;
alter table giftale_ios_launch_rehearsal.products enable row level security;
alter table giftale_ios_launch_rehearsal.grants enable row level security;
revoke all on all tables in schema giftale_ios_launch_rehearsal from public,anon,authenticated;
grant select,insert,update on all tables in schema giftale_ios_launch_rehearsal to service_role;

-- Resolve the canonical save owner from real, verified raw login ID, not a
-- body-supplied owner. Reject superseded login credentials (reverse binding).
create function giftale_ios_launch_rehearsal.owner_for(login uuid)
returns uuid language plpgsql stable security invoker set search_path='' as $$
declare canonical uuid;
begin
 if not exists(select 1 from auth.users u join auth.identities i on i.user_id=u.id
   where u.id=login and not u.is_anonymous and i.provider in ('apple','google')) then
   raise exception 'protected_identity_required';
 end if;
 canonical:=giftale_v2.resolve_login(login);
 if canonical is null or not exists(select 1 from public.giftale_v2_saves s where s.user_id=canonical)
   or exists(select 1 from giftale_v2.login_binding b where b.owner_id=canonical and b.login_id<>login) then
   raise exception 'canonical_owner_unavailable';
 end if;
 return canonical;
end $$;
create function giftale_ios_launch_rehearsal.account(login uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare canonical uuid; account_token uuid;
begin
 canonical:=giftale_ios_launch_rehearsal.owner_for(login);
 insert into giftale_ios_launch_rehearsal.accounts(owner) values(canonical) on conflict(owner) do nothing;
 select a.token into account_token from giftale_ios_launch_rehearsal.accounts a where a.owner=canonical;
 return jsonb_build_object('id',canonical,'appAccountToken',account_token);
end $$;

-- Inputs represent already signature-verified Apple payload, never raw client
-- claims. Only one-time Production grants, one unit, no sandbox/review writes.
-- Original ID unique to avoid duplicated non-consumable restore. Replays never
-- clear a refund. New grants use server catalogue, not a client-supplied list.
create function giftale_ios_launch_rehearsal.confirm_fixture(login uuid, verified jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare canonical uuid; account_token uuid; sku_row giftale_ios_launch_rehearsal.products%rowtype;
 catalogue giftale_v2.checkout_products%rowtype;
 old_grant giftale_ios_launch_rehearsal.grants%rowtype; grant_parts jsonb; original text; transaction text;
begin
 if verified->>'environment' is distinct from 'Production'
    or verified->>'bundleId' is distinct from 'games.giftale.app'
    or verified->>'inAppOwnershipType' is distinct from 'PURCHASED'
    or verified->>'quantity' is distinct from '1' or jsonb_typeof(verified->'quantity') is distinct from 'number'
    or coalesce(verified->>'originalTransactionId','') !~ '^[0-9]{1,30}$'
    or coalesce(verified->>'transactionId','') !~ '^[0-9]{1,30}$'
    or jsonb_typeof(verified->'revoked') is distinct from 'boolean' then raise exception 'invalid_verified_transaction'; end if;
 canonical:=giftale_ios_launch_rehearsal.owner_for(login);
 select a.token into account_token from giftale_ios_launch_rehearsal.accounts a where a.owner=canonical;
 if account_token is null or account_token::text is distinct from lower(verified->>'appAccountToken') then raise exception 'token_mismatch'; end if;
 select * into sku_row from giftale_ios_launch_rehearsal.products p where p.product_id=verified->>'productId';
 if not found or sku_row.kind is distinct from verified->>'kind' then raise exception 'unknown_apple_product'; end if;
 original:=verified->>'originalTransactionId'; transaction:=verified->>'transactionId';
 -- Same owner lock sequence as current Web checkout preparation and ticket
 -- redemption, plus uniqueness across all owners. Not a full provider-wide
 -- purchase reservation; review concurrent theme purchases before enabling.
 perform pg_advisory_xact_lock(hashtextextended(canonical::text,2137));
 perform pg_advisory_xact_lock(hashtextextended(canonical::text,65438));
 select * into old_grant from giftale_ios_launch_rehearsal.grants g where g.environment='Production' and g.original_id=original for update;
 if found then
   if old_grant.owner<>canonical or old_grant.sku<>sku_row.sku then raise exception 'original_owner_mismatch'; end if;
   insert into giftale_ios_launch_rehearsal.receipts(environment,transaction_id,original_id)
     values('Production',transaction,original) on conflict(environment,transaction_id) do nothing;
   if not exists(select 1 from giftale_ios_launch_rehearsal.receipts r where r.environment='Production' and r.transaction_id=transaction and r.original_id=original) then raise exception 'transaction_reused'; end if;
   if (verified->>'revoked')::boolean and not old_grant.revoked then
     update giftale_ios_launch_rehearsal.grants set revoked=true where environment='Production' and original_id=original;
   end if;
   return jsonb_build_object('status','already_committed','accountId',canonical,'transactionId',transaction,'productId',sku_row.product_id,'quantity',1);
 end if;
 if not sku_row.enabled then raise exception 'product_disabled'; end if;
 select * into catalogue from giftale_v2.checkout_products p where p.id=sku_row.sku and p.enabled;
 if not found then raise exception 'catalogue_unavailable'; end if;
 if sku_row.kind='nonConsumable' then
   if catalogue.kind<>'theme' then raise exception 'kind_mismatch'; end if;
   grant_parts:='{}';
 else
   if catalogue.kind not in ('part','bundle') then raise exception 'kind_mismatch'; end if;
   select jsonb_object_agg(p.key,1) into grant_parts from jsonb_each_text(catalogue.wardrobe_parts) p;
   if grant_parts is null or grant_parts='{}' then raise exception 'empty_grant'; end if;
 end if;
 insert into giftale_ios_launch_rehearsal.grants(environment,original_id,transaction_id,owner,sku,parts,revoked)
 values('Production',original,transaction,canonical,sku_row.sku,grant_parts,(verified->>'revoked')::boolean);
 insert into giftale_ios_launch_rehearsal.receipts(environment,transaction_id,original_id)
 values('Production',transaction,original);
 return jsonb_build_object('status','committed','accountId',canonical,'transactionId',transaction,'productId',sku_row.product_id,'quantity',1);
end $$;
-- Only the new verified ledger projection, not combined Web counts. A shared
-- production projection must union it into paid_stock BEFORE developer_stock
-- max and include themes in all purchase/redemption eligibility checks.
create function giftale_ios_launch_rehearsal.delta_for(login uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare canonical uuid;
begin
 canonical:=giftale_ios_launch_rehearsal.owner_for(login);
 return jsonb_build_object(
  'counts',coalesce((select jsonb_object_agg(k,n) from (
    select p.key k,sum(p.value::bigint) n from giftale_ios_launch_rehearsal.grants g
    cross join lateral jsonb_each_text(g.parts) p where g.owner=canonical and not g.revoked group by p.key) x),'{}'),
  'themes',coalesce((select jsonb_agg(distinct g.sku) from giftale_ios_launch_rehearsal.grants g
    join giftale_ios_launch_rehearsal.products p on p.sku=g.sku where g.owner=canonical and not g.revoked and p.kind='nonConsumable'),'[]'));
end $$;

revoke all on all functions in schema giftale_ios_launch_rehearsal from public,anon,authenticated;
grant execute on all functions in schema giftale_ios_launch_rehearsal to service_role;
