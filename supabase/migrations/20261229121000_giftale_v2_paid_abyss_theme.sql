-- Add Abyss using the same amount, enabled state and kind as the existing paid theme.
-- Refuse unexpected catalog state; do not modify other products or ownership.
do $$
begin
 if not exists (select 1 from giftale_v2.checkout_products where id='theme-stars' and amount=500 and enabled and kind='theme' and wardrobe_parts='{}'::jsonb) then
  raise exception 'Unexpected paid theme baseline';
 end if;
 insert into giftale_v2.checkout_products(id,name,amount,enabled,kind,wardrobe_parts)
 select 'theme-abyss','深淵',amount,enabled,kind,wardrobe_parts
 from giftale_v2.checkout_products where id='theme-stars'
 on conflict(id) do nothing;
 if not exists (select 1 from giftale_v2.checkout_products where id='theme-abyss' and name='深淵' and amount=500 and enabled and kind='theme' and wardrobe_parts='{}'::jsonb) then
  raise exception 'Unexpected Abyss catalog entry';
 end if;
end $$;
