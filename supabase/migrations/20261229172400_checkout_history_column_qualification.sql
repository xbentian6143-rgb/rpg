-- Qualify the checkout history fields, avoiding ambiguity with PL/pgSQL purchase_mode.
-- Existing order creation, settlement, entitlements, authorization and grants are unchanged.
do $fix$
declare
  src text := pg_get_functiondef('giftale_v2.checkout_action(text,uuid,jsonb)'::regprocedure);
  old_fragment text := 'select id,product_id,product_name,amount,status,created_at,quantity,purchase_mode from giftale_v2.checkout_orders';
  new_fragment text := 'select orders.id,orders.product_id,orders.product_name,orders.amount,orders.status,orders.created_at,orders.quantity,orders.purchase_mode from giftale_v2.checkout_orders orders';
begin
  if position(new_fragment in src)>0 then return; end if;
  if (length(src)-length(replace(src,old_fragment,'')))<>length(old_fragment) then
    raise exception 'checkout_history_baseline_changed';
  end if;
  execute replace(src,old_fragment,new_fragment);
end
$fix$;
