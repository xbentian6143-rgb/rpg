create or replace function giftale_v2.notice_ticket_api(op text, notice_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $nt$
declare me uuid; n giftale_v2.notice_ticket%rowtype;
begin
 if auth.uid() is null then raise exception 'authentication_required'; end if;
 me:=giftale_v2.current_owner();
 if me is null then raise exception 'authentication_required'; end if;
 if op='list' then
   return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'body',t.body,'category','event','published_at',t.published_at,'read',t.read_at is not null,'claimed',t.claimed_at is not null,'gift','衣装シリーズ交換チケット ×1','gift_id','notice-ticket','reward_kind','series_ticket') order by t.published_at desc,t.id) from giftale_v2.notice_ticket t where t.owner=me and t.published_at<=now() and ((t.active and (t.expires_at is null or t.expires_at>now())) or t.claimed_at is not null)),'[]'::jsonb);
 elsif op='summary' then
   return jsonb_build_object('unread',(select count(*) from giftale_v2.notice_ticket t where t.owner=me and t.active and t.published_at<=now() and (t.expires_at is null or t.expires_at>now()) and t.read_at is null),
     'unclaimed',(select count(*) from giftale_v2.notice_ticket t where t.owner=me and t.active and t.published_at<=now() and (t.expires_at is null or t.expires_at>now()) and t.claimed_at is null),
     'attention',(select count(*) from giftale_v2.notice_ticket t where t.owner=me and t.active and t.published_at<=now() and (t.expires_at is null or t.expires_at>now()) and (t.read_at is null or t.claimed_at is null)));
 elsif op in ('read','claim') then
   perform pg_advisory_xact_lock(hashtextextended(me::text,65438));
   select * into n from giftale_v2.notice_ticket t where t.id=notice_id and t.owner=me and t.published_at<=now() and ((t.active and (t.expires_at is null or t.expires_at>now())) or t.claimed_at is not null) for update;
   if not found then raise exception 'notice_not_found'; end if;
   if op='claim' then
     update giftale_v2.notice_ticket t set claimed_at=coalesce(t.claimed_at,now()), read_at=coalesce(t.read_at,now()) where t.id=n.id returning * into n;
   else
     update giftale_v2.notice_ticket t set read_at=coalesce(t.read_at,now()) where t.id=n.id returning * into n;
   end if;
   return jsonb_build_object('ok',true,'claimed',n.claimed_at is not null,'claimed_at',n.claimed_at);
 end if;
 raise exception 'invalid_operation';
end $nt$;
