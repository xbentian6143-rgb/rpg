-- Run ONLY in a transaction in giftale-dev. Roll back all fixtures.
-- Run against either the provisional schema or applied schema (not production).
insert into auth.users(id,is_anonymous) values
 ('a0000000-0000-4000-8000-000000000001',true),
 ('a0000000-0000-4000-8000-000000000002',true);
insert into giftale_apple_sandbox.accounts(owner,token,enabled) values
 ('a0000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001',true),
 ('a0000000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-000000000002',true);
update giftale_apple_sandbox.products set enabled=true;
-- Explicit check of role grants, no real user access.
do $$begin
 if has_function_privilege('anon','public.giftale_ios_apple_sandbox(text,uuid,jsonb)','EXECUTE')
 or has_function_privilege('authenticated','public.giftale_ios_apple_sandbox(text,uuid,jsonb)','EXECUTE') then
  raise exception 'public rpc privilege';
 end if;
 if has_schema_privilege('authenticated','giftale_apple_sandbox','USAGE') then raise exception 'private schema exposed'; end if;
end$$;
set local role service_role;
do $$
declare
 u uuid:='a0000000-0000-4000-8000-000000000001';
 v uuid:='a0000000-0000-4000-8000-000000000002';
 token text:='b0000000-0000-4000-8000-000000000001';
 other_token text:='b0000000-0000-4000-8000-000000000002';
 base jsonb; t jsonb; res jsonb; intent jsonb; rejected boolean;
begin
 base:=jsonb_build_object('appAccountToken',token,'purchaseDate',now(),'purchasedAt',now()-interval '1 minute','signedAt',now(),'expiresAt',null,'revokedAt',null);
 if public.giftale_ios_apple_sandbox('account',u,'{}')->>'appAccountToken'<>token then raise exception 'wrong account'; end if;
 intent:=public.giftale_ios_apple_sandbox('prepare',u,'{"sku":"star-held","quantity":2}');
 t:=base||jsonb_build_object('transactionId','990001','originalTransactionId','990001','productId','games.giftale.app.item.star-held','kind','consumable','quantity',2,'intentId',intent->>'id');
 res:=public.giftale_ios_apple_sandbox('confirm',u,t);if res->>'status'<>'committed' then raise exception 'first confirmation';end if;
 res:=public.giftale_ios_apple_sandbox('confirm',u,t);if res->>'status'<>'already_committed' then raise exception 'duplicate confirmation';end if;
 res:=public.giftale_ios_apple_sandbox('summary',u,'{}');if (res#>>'{counts,star-held}')::int<>2 then raise exception 'duplicate grant';end if;
 rejected:=false;begin perform public.giftale_ios_apple_sandbox('confirm',v,t||jsonb_build_object('appAccountToken',other_token,'intentId',null));exception when others then rejected:=true;end;
 if not rejected then raise exception 'cross account replay';end if;
 rejected:=false;begin perform public.giftale_ios_apple_sandbox('confirm',u,t||jsonb_build_object('quantity',3));exception when others then rejected:=true;end;
 if not rejected then raise exception 'quantity mismatch';end if;
 -- Refund tombstone; even an old valid signed transaction cannot grant again.
 res:=public.giftale_ios_apple_sandbox('notify',null,t||jsonb_build_object('revokedAt',now()));if res->>'status'<>'revoked' then raise exception 'refund';end if;
 res:=public.giftale_ios_apple_sandbox('confirm',u,t);if res->>'status'<>'revoked' then raise exception 'refund replay';end if;
 if (public.giftale_ios_apple_sandbox('summary',u,'{}')->'counts') ? 'star-held' then raise exception 'refunded item';end if;
 -- Refund-first notification.
 t:=base||jsonb_build_object('transactionId','990002','originalTransactionId','990002','productId','games.giftale.app.item.theme-abyss','kind','nonConsumable','quantity',1);
 perform public.giftale_ios_apple_sandbox('notify',null,t||jsonb_build_object('revokedAt',now()));
 res:=public.giftale_ios_apple_sandbox('confirm',u,t);if res->>'status'<>'revoked' then raise exception 'refund first';end if;
 t:=t||jsonb_build_object('transactionId','990003','originalTransactionId','990003');
 perform public.giftale_ios_apple_sandbox('confirm',u,t);
 if not (public.giftale_ios_apple_sandbox('summary',u,'{}')->'owned') ? 'theme-abyss' then raise exception 'theme not granted';end if;
 rejected:=false;begin perform public.giftale_ios_apple_sandbox('prepare',u,'{"sku":"theme-abyss","quantity":1}');exception when others then rejected:=true;end;
 if not rejected then raise exception 'duplicate permanent purchase';end if;
 -- Initial pass, duplicate notification, renewal and ticket redemption.
 t:=base||jsonb_build_object('transactionId','990004','originalTransactionId','990004','productId','games.giftale.app.pass.monthly','kind','subscription','quantity',1,'expiresAt',now()+interval '1 month');
 perform public.giftale_ios_apple_sandbox('confirm',u,t);
 perform public.giftale_ios_apple_sandbox('notify',null,t);
 res:=public.giftale_ios_apple_sandbox('summary',u,'{}');if (res#>>'{membership,tickets}')::int<>1 then raise exception 'initial pass ticket';end if;
 rejected:=false;begin perform public.giftale_ios_apple_sandbox('prepare',u,'{"sku":"pass-monthly","quantity":1}');exception when others then rejected:=true;end;
 if not rejected then raise exception 'active pass duplicate';end if;
 t:=t||jsonb_build_object('transactionId','990005','expiresAt',now()+interval '2 months');
 perform public.giftale_ios_apple_sandbox('notify',null,t);
 res:=public.giftale_ios_apple_sandbox('summary',u,'{}');if (res#>>'{membership,tickets}')::int<>2 then raise exception 'renewal ticket';end if;
 res:=public.giftale_ios_apple_sandbox('redeem',u,'{"sku":"set-star","requestId":"f0000000-0000-4000-8000-000000000001"}');if res->>'status'<>'committed' then raise exception 'redemption';end if;
 res:=public.giftale_ios_apple_sandbox('redeem',u,'{"sku":"set-star","requestId":"f0000000-0000-4000-8000-000000000001"}');if res->>'status'<>'already_committed' then raise exception 'redemption idempotency';end if;
 res:=public.giftale_ios_apple_sandbox('summary',u,'{}');
 if (res#>>'{membership,tickets}')::int<>1 or (res#>>'{counts,star-held}')::int<>1 then raise exception 'redemption balance';end if;
 res:=public.giftale_ios_apple_sandbox('summary',v,'{}');
 if res->'owned'<>'[]'::jsonb then raise exception 'other account grant';end if;
end$$;
reset role;
