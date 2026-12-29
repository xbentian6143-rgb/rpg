-- Nullable allowlisted first-recorded campaign. Old rows intentionally stay unclassified.
alter table public.giftale_v2_funnel
  add column utm_source text,
  add column utm_medium text,
  add column utm_campaign text,
  add constraint v2_x_ad_attribution_allowlisted check ((
    (utm_source is null and utm_medium is null and utm_campaign is null)
    or (utm_source = 'x' and utm_medium = 'cpc' and utm_campaign in ('ad-pay','ad-frontier') and source='x')
  ) is true);

-- Preserve the first recorded acquisition even if an existing account opens
-- a different link later or an old client omits the new columns.
create or replace function giftale_v2.funnel_seen()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='UPDATE' then
    new.first_seen:=old.first_seen;
    new.source:=old.source;
    new.referrer_host:=old.referrer_host;
    new.utm_source:=old.utm_source;
    new.utm_medium:=old.utm_medium;
    new.utm_campaign:=old.utm_campaign;
  else
    new.first_seen:=now();
  end if;
  new.last_seen:=now();
  return new;
end
$$;
revoke all on function giftale_v2.funnel_seen() from public,anon,authenticated;
