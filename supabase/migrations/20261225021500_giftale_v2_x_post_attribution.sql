-- Extend first-touch X attribution to individually tagged organic posts.
alter table public.giftale_v2_funnel
 add column if not exists utm_content text,
 add column if not exists utm_id text,
 drop constraint if exists v2_x_ad_attribution_allowlisted,
 add constraint v2_x_ad_attribution_allowlisted check ((
   (utm_source is null and utm_medium is null and utm_campaign is null and utm_content is null and utm_id is null)
   or (source='x' and utm_source='x'
     and utm_medium in ('cpc','paid_social','paid-social','paid','social','organic','organic_social','organic-social','referral','link')
     and (utm_campaign is not null or utm_content is not null or utm_id is not null)
     and (utm_campaign is null or utm_campaign ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$')
     and (utm_content is null or utm_content ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$')
     and (utm_id is null or utm_id ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$'))
 ) is true);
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
   new.utm_content:=old.utm_content;
   new.utm_id:=old.utm_id;
 else
   new.first_seen:=now();
 end if;
 new.last_seen:=now();
 return new;
end
$$;
revoke all on function giftale_v2.funnel_seen() from public, anon, authenticated;
