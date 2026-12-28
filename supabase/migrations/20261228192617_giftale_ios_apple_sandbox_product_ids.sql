-- Development only. Apple product IDs reject hyphens. Preserve game SKU and all entitlements.
do $$
begin
 if exists(select from giftale_apple_sandbox.accounts)
 or exists(select from giftale_apple_sandbox.transactions)
 or exists(select from giftale_apple_sandbox.intents)
 or exists(select from giftale_apple_sandbox.products where enabled) then
  raise exception 'sandbox_not_empty';
 end if;
 if (select count(*) from giftale_apple_sandbox.products where product_id='games.giftale.app.item.'||sku and sku in ('star-held','set-star','theme-stars','theme-abyss'))<>4 then
  raise exception 'unexpected_catalog';
 end if;
 update giftale_apple_sandbox.products
 set product_id='games.giftale.app.item.'||replace(sku,'-','_')
 where sku in ('star-held','set-star','theme-stars','theme-abyss');
end $$;
