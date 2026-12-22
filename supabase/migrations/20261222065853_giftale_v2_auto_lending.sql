-- One record per adventurer. Keep the previous hero and outstanding handles intact.
alter table giftale_v2.coop_offers
  add column slot smallint not null default 0 check(slot between 0 and 7),
  drop constraint coop_offers_pkey, add primary key (lender,slot);
create unique index coop_offer_edition on giftale_v2.coop_offers(lender,edition);
-- Internal only, existing RLS and grants on profiles also protect preferences.
-- NULL denotes a player who has not seen the automatic lending notice.
alter table giftale_v2.friend_profiles add column loan_scopes jsonb, add column loan_version uuid;

create function giftale_v2.coop_member_snapshot(p jsonb, deck jsonb, single_core boolean) returns jsonb
language plpgsql immutable set search_path='' as $fn$
declare
  l jsonb:=p->'learning'; active jsonb:=l->'active'; lv int:=(p->>'level')::int;
  spells jsonb:='[]'; talents jsonb:='{}'; forms jsonb:='{}'; arts jsonb:='[]';
  art_talents jsonb:='{}'; tuning jsonb:='{}'; su jsonb:='{}'; u jsonb:='{}';
  sid text; s jsonb; c text; a jsonb; t jsonb; f text; rowdata jsonb; key text;
  patch jsonb; stats jsonb; portrait jsonb; weights jsonb; version int:=coalesce((l->>'talentRules')::int,1);
  shape_keys jsonb:='{"basic":["point"],"emission":["line","fan"],"area":["cross","square","diamond","ring"],"aura":["cross","square","diamond"],"placement":["point","cross","square"]}';
  stat_keys text[]:=array['strength','efficiency','area','range','duration'];
begin
  if (jsonb_typeof(deck)='array' and jsonb_array_length(deck) between 1 and 6
      and jsonb_array_length(deck)=(select count(distinct v) from jsonb_array_elements(deck) v)
      and jsonb_typeof(p->'level')='number' and lv between 1 and 1000 and version between 1 and 4
      and jsonb_array_length(active)=case when single_core then 1 else 2 end and active->>0 in ('fire','wind','water','earth','thunder')
      and (single_core or active->>1 in ('blast','ice','lava','plant','light','dark','poison','crystal','magnet','sound','gravity','time','space','life','void'))
      and jsonb_array_length(l->'spells') between 1 and 2048) is not true
  then raise exception 'invalid_deck'; end if;
  foreach key in array array['hp','mp','power','defense'] loop
    if (jsonb_typeof(p->key)='number' and p->>key ~ '^[0-9]{1,5}$' and (p->>key)::integer between 1 and 99999) is not true then raise exception 'invalid_stats'; end if;
  end loop;
  weights:=p->'g';
  if jsonb_array_length(weights) is distinct from 4 or exists(
    select from jsonb_array_elements(weights) x where jsonb_typeof(x)<>'number' or x::numeric not between 0 and 1
  ) then weights:='[1,1,1,1]'; end if;
  portrait:=giftale_v2.coop_fields(p->'avatarAppearance',array['gender','hairColor','skin','eyes','topColor','legColor','shoeColor','footwear','earring','hair','palette','style','face','eyeShape','brow','mouth','hat','outfit','cape','accessory','held','aura','freckles']);
  for sid in select jsonb_array_elements_text(deck) loop
    if sid is null or sid !~ '^learn-[0-9]{1,4}-[0-9]{1,5}$' then raise exception 'invalid_deck'; end if;
    select x into strict s from jsonb_array_elements(l->'spells') x where x->>'id'=sid;
    c:=s->>'core';
    patch:=l->'tuning'->sid;
    if s ? 'artVariants' then
      f:=coalesce(patch->>'artForm',s->>'artForm');
      s:=(s->'artVariants'->f)||jsonb_build_object('id',sid);
    end if;
    if (c=s->>'core' and (active ? c or c in ('@heal','@mana','@guard','@boost','@weak','@cure','@supply','@regen','@manaregen','@clean','@shield','@wall','@evade','@break','@root','@blind','@block','@push','@pull','@dash','@reflect','@nullify','@seal'))
        and shape_keys->(s->>'form') ? (s->>'shape') and s->>'target' in ('self','enemy','ally','tile')
        and jsonb_typeof(s->'level')='number' and (s->>'level')::int between 1 and lv
        and jsonb_typeof(s->'budget')='number' and (s->>'budget')::int between 1 and 256
        and (not s ? 'reach' or s->>'reach' in ('melee','ranged'))
        and (not s ? 'artForm' or s->>'artForm' in ('self','basic','emission','aura','area','placement'))) is not true
    then raise exception 'invalid_spell'; end if;
    stats:=giftale_v2.coop_fields(s->'stats',stat_keys);
    if not (stats ?& stat_keys) or exists(select from jsonb_each(stats) where jsonb_typeof(value)<>'number' or value::text !~ '^[0-9]{1,2}$') then raise exception 'invalid_stats'; end if;
    spells:=spells||jsonb_build_array(giftale_v2.coop_fields(s,array['id','core','form','shape','target','level','budget','reach','artForm','fixedStrength','fixedArtForm'])||jsonb_build_object('stats',stats));
    if patch is not null then
      stats:=giftale_v2.coop_fields(patch->'delta',stat_keys);
      if (shape_keys->(s->>'form') ? coalesce(patch->>'shape',s->>'shape')) is not true
          or exists(select from jsonb_each(stats) where jsonb_typeof(value)<>'number' or value::text !~ '^-?[0-9]{1,2}$')
      then raise exception 'invalid_tuning'; end if;
      tuning:=tuning||jsonb_build_object(sid,jsonb_build_object('shape',coalesce(patch->>'shape',s->>'shape'),'delta',stats));
    end if;
    su:=su||jsonb_build_object(sid,least(1000000000,greatest(0,(p->'spellUses'->>sid)::integer)));
    u:=u||jsonb_build_object(c,least(1000000000,greatest(0,(p->'uses'->>c)::integer)));
    t:=l->'talents'->c;
    if jsonb_array_length(t) is distinct from 4 or exists(
      select from jsonb_array_elements(t) v where v<>'null'::jsonb and (jsonb_typeof(v)<>'number' or v::numeric not between 0 and 100)
    ) then raise exception 'invalid_talents'; end if;
    talents:=talents||jsonb_build_object(c,t);
    if active ? c and version>=3 then
      f:=case when s->>'form'='basic' then s->>'reach' else s->>'form' end;
      rowdata:=giftale_v2.coop_fields(l->'formTalents'->c->f,array['power','effect']);
      if (jsonb_typeof(rowdata->'power')='number' and (rowdata->>'power')::int between 0 and 100
          and coalesce((rowdata->>'effect')::int,0) between 0 and 100) is not true then raise exception 'invalid_form'; end if;
      forms:=forms||jsonb_build_object(c,coalesce(forms->c,'{}')||jsonb_build_object(f,rowdata));
    elsif not (active ? c) then
      if not (arts ? c) then arts:=arts||jsonb_build_array(c); end if;
      if version=4 and s ? 'artForm' then
        f:=s->>'artForm'; a:=l->'artTalents'->c;
        rowdata:=giftale_v2.coop_fields(a->'forms'->f,array['strength']);
        if not (rowdata ? 'strength') or coalesce((rowdata->>'strength')::int,0) not between 0 and 100 or coalesce(a->>'metric','') not in ('','duration','strength') then raise exception 'invalid_art'; end if;
        art_talents:=art_talents||jsonb_build_object(c,jsonb_build_object(
          'metric',a->>'metric','order',coalesce(art_talents->c->'order','[]')||jsonb_build_array(f),
          'forms',coalesce(art_talents->c->'forms','{}')||jsonb_build_object(f,rowdata)));
      end if;
    end if;
  end loop;
  return giftale_v2.coop_fields(p,array['level','hp','mp','power','defense'])||
    jsonb_build_object('name',coalesce(nullif(left(btrim(p->>'avatarName'),20),''),'冒険者'),'appearance',portrait,'g',weights,
      'learningDeck',deck,'uses',u,'spellUses',su,'learning',
      giftale_v2.coop_fields(l,array['version','magicRevision','balanceVersion','attackFormsVersion','fixedArtForms','renewalOpeningVersion','renewalVersion'])||
      jsonb_build_object('talentRules',version,'processedLevel',lv,'active',active,'renewalPrimary',active->>0,'renewalSecondary',active->>1,
        'arts',arts,'spells',spells,'tuning',tuning,'talents',talents,'formTalents',forms,'artTalents',art_talents));
exception when no_data_found or too_many_rows or data_exception then raise exception 'invalid_deck';
end
$fn$;

revoke all on function giftale_v2.coop_member_snapshot(jsonb,jsonb,boolean) from public,anon,authenticated;
create or replace function giftale_v2.coop_snapshot(p jsonb, deck jsonb) returns jsonb
language sql immutable set search_path='' as $fn$
  select giftale_v2.coop_member_snapshot(p,deck,false)
$fn$;

-- Only the authenticated RPC can call this helper. The roster, player and
-- revision come from the active cloud save, never from a caller-supplied ID.
create function giftale_v2.manage_roster(op text, arg jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $fn$
declare
  me uuid:=auth.uid(); rev bigint; p jsonb; party jsonb; member jsonb; actor jsonb;
  n int; i int; mode text; prefs jsonb; ver uuid; started boolean;
  oldmode text; pref jsonb; rows jsonb:='[]'; snapshot jsonb; deck jsonb;
  built jsonb; tid text; single_core boolean; visible boolean;
begin
  if me is null or not exists(select from auth.identities where user_id=me and provider='google')
    then raise exception 'link_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended('giftale_v2.coop:'||me::text,0));
  select s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress',s.revision
    into p,rev from public.giftale_v2_saves s where s.user_id=me for share;
  if p is null then raise exception 'save_required'; end if;
  if not giftale_v2.coop_stage(p->'records','tower-party-003') then raise exception 'stage_locked'; end if;
  party:=case when jsonb_typeof(p->'companion')='object' then jsonb_build_array(p->'companion') else '[]'::jsonb end
    ||case when jsonb_typeof(p->'extraCompanions')='array' then p->'extraCompanions' else '[]'::jsonb end;
  n:=jsonb_array_length(party);
  if n>7 then raise exception 'invalid_party'; end if;
  select f.loan_scopes,f.loan_version into prefs,ver from giftale_v2.friend_profiles f where f.user_id=me;
  started:=ver is not null;
  if not started then
    select o.visibility into oldmode from giftale_v2.coop_offers o where o.lender=me and o.slot=0;
    prefs:=coalesce(prefs,jsonb_build_object('0',coalesce(oldmode,'public'),'-1',coalesce(oldmode,'public')));
  end if;
  if op in ('roster_save','roster_sync') then
    if not exists(select from public.giftale_v2_play_sessions s where s.user_id=me
      and s.session_id::text=auth.jwt()->>'session_id') then raise exception 'stale_session'; end if;
    if (arg->>'revision') is distinct from rev::text then raise exception 'stale_save'; end if;
    if op='roster_save' then
      if (arg->>'version') is distinct from coalesce(ver::text,'0') then raise exception 'stale_settings'; end if;
      if jsonb_array_length(arg->'scopes') is distinct from n+2 then raise exception 'invalid_visibility'; end if;
      for i in -1..n loop
        select item into pref from jsonb_array_elements(arg->'scopes') item where item->>'slot'=i::text;
        if coalesce(pref->>'visibility','') not in ('off','friends','public') then raise exception 'invalid_visibility'; end if;
        prefs:=prefs||jsonb_build_object(i::text,pref->>'visibility');
      end loop;
      ver:=gen_random_uuid();
      insert into giftale_v2.friend_profiles(user_id,loan_scopes,loan_version) values(me,prefs,ver)
        on conflict(user_id) do update set loan_scopes=excluded.loan_scopes,loan_version=excluded.loan_version;
      started:=true;
    end if;
    -- Background refreshes may neither opt anyone in nor change settings.
    if started then
      delete from giftale_v2.coop_offers o where o.lender=me and o.slot>n;
      for i in 0..n loop
        mode:=coalesce(prefs->>i::text,prefs->>'-1','off');
        snapshot:=null;
        if mode<>'off' then
          select item into actor from jsonb_array_elements(arg->'actors') item where item->>'slot'=i::text;
          deck:=actor->'deck';
          member:=case when i=0 then p else party->(i-1) end;
          -- A malformed old spell must not prevent other actors from being
          -- withdrawn, and must never leave a stale public copy behind.
          begin
            if jsonb_typeof(deck)='array' and jsonb_array_length(deck)>0 then
              if i=0 then
                if deck is distinct from p->'learningDeck' then raise exception 'invalid_deck'; end if;
                snapshot:=giftale_v2.coop_snapshot(p,deck);
              else
                -- Recruits store the seed and equipment in the save. The client
                -- derives their current book. Project and validate just the deck.
                built:=actor->'build';
                single_core:=member->>'journeyRole'='apprentice' and (member->>'secondAwakened') is distinct from 'true';
                if jsonb_typeof(member) is distinct from 'object' or member->'seed' is null
                  or built->'level' is distinct from p->'level' then raise exception 'invalid_member'; end if;
                built:=built||jsonb_build_object('avatarName',member->>'name',
                  'avatarAppearance',coalesce(nullif(member->'appearance','null'::jsonb),built->'avatarAppearance','{}'::jsonb),
                  'uses',member->'uses','spellUses',member->'spellUses');
                snapshot:=giftale_v2.coop_member_snapshot(built,deck,coalesce(single_core,false));
              end if;
              tid:=actor->>'titleId';
              if tid ~ '^[a-zA-Z0-9_-]{1,96}$' and member->'titleUnlocked' ? tid then
                snapshot:=snapshot||jsonb_build_object('titleId',tid);
              end if;
              snapshot:=snapshot||jsonb_build_object('companion',i>0);
              if octet_length(snapshot::text)>32768 then snapshot:=null; end if;
            end if;
          exception when raise_exception or data_exception then snapshot:=null;
          end;
        end if;
        if snapshot is null then
          delete from giftale_v2.coop_offers o where o.lender=me and o.slot=i;
        else
          insert into giftale_v2.coop_offers as o(lender,slot,visibility,hero) values(me,i,mode,snapshot)
          on conflict(lender,slot) do update set visibility=excluded.visibility,hero=excluded.hero,
            edition=excluded.edition,published_at=now()
            where (o.visibility,o.hero) is distinct from (excluded.visibility,excluded.hero);
        end if;
      end loop;
    end if;
  end if;
  for i in 0..n loop
    mode:=coalesce(prefs->>i::text,prefs->>'-1','off');
    visible:=exists(select from giftale_v2.coop_offers o where o.lender=me and o.slot=i);
    rows:=rows||jsonb_build_array(jsonb_build_object('slot',i,'visibility',mode,'published',visible));
  end loop;
  return jsonb_build_object('started',started,'defaultVisibility',prefs->>'-1','version',coalesce(ver::text,'0'),'members',rows);
end
$fn$;
revoke all on function giftale_v2.manage_roster(text,jsonb) from public,anon,authenticated;

create or replace function giftale_v2.coop_action(op text, arg jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare
  me uuid:=auth.uid(); p jsonb; v text:=arg->>'visibility'; stage_key text:=arg->>'stage';
  id_run uuid; h uuid; peer uuid; code text; invited boolean; state text; result text:=arg->>'outcome';
  guests jsonb:='[]'; guest jsonb; handles jsonb:=arg->'guests'; r record;
  match_friend boolean; item_no int:=0;
begin
  if me is null or auth.jwt()->>'is_anonymous' is distinct from 'false'
    or not exists(select from auth.users where id=me and not is_anonymous)
  then raise exception 'link_required'; end if;
  if jsonb_typeof(arg) is distinct from 'object' or octet_length(arg::text)>(case when op in ('roster_sync','roster_save') then 196608 else 4096 end) then raise exception 'invalid_input'; end if;
  if op in ('roster_status','roster_sync','roster_save') then
    return giftale_v2.manage_roster(op,arg);
  end if;
  select s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress' into p
    from public.giftale_v2_saves s where s.user_id=me;
  if p is null then raise exception 'save_required'; end if;
  if op='status' then
    return coalesce((select jsonb_build_object('visibility',o.visibility,'deck',o.hero->'learningDeck','character',o.hero)
                     from giftale_v2.coop_offers o where o.lender=me and o.slot=0),'{"visibility":"off","deck":[]}');
  end if;
  -- Per-borrower serialization also protects retries and prevents split runs.
  perform pg_advisory_xact_lock(hashtextextended('giftale_v2.coop:'||me::text,0));
  if op='publish' and exists(select from giftale_v2.friend_profiles f where f.user_id=me and f.loan_version is not null)
    then raise exception 'stale_settings'; end if;
  if op='publish' and v='off' then
    update giftale_v2.friend_profiles set loan_scopes='{"0":"off","-1":"off"}' where user_id=me;
    delete from giftale_v2.coop_offers where lender=me;
    return '{"visibility":"off","deck":[]}';
  end if;
  if op in ('publish','list','borrow') then
    if not giftale_v2.coop_stage(p->'records',case when op='publish' then 'tower-party-003' else stage_key end)
      then raise exception 'stage_locked'; end if;
    insert into giftale_v2.friend_profiles(user_id) values(me) on conflict do nothing;
  end if;
  if op='publish' then
    if v is null or v not in ('friends','public') then raise exception 'invalid_visibility'; end if;
    insert into giftale_v2.coop_offers(lender,visibility,hero)
      values(me,v,giftale_v2.coop_snapshot(p,arg->'deck'))
      on conflict(lender,slot) do update set visibility=excluded.visibility,hero=excluded.hero,edition=excluded.edition,published_at=now();
    update giftale_v2.friend_profiles set loan_scopes=null where user_id=me;
    return jsonb_build_object('visibility',v,'deck',arg->'deck');
  end if;
  if op='list' then
    -- Keep at most two previous parties' worth of handles on this account.
    delete from giftale_v2.coop_candidates c where c.borrower=me and
      (c.expires_at<=now() or c.handle in (select handle from giftale_v2.coop_candidates where borrower=me order by expires_at desc offset 808));
    update giftale_v2.coop_runs set departure=null where borrower=me and departure is not null and started_at<now()-interval '30 minutes';
    for r in
      with links as (
        select case when e.sender=me then e.receiver else e.sender end as other,e.accepted,
          case when e.accepted then null when e.sender=me then 'sent' else 'incoming' end as pending
        from giftale_v2.friend_pairs e where me in (e.sender,e.receiver)
      ), visitors as (
        -- Sample accounts first, then exactly one published adventurer per account.
        select distinct o.lender,l.pending
          from giftale_v2.coop_offers o left join links l on l.other=o.lender
          where o.visibility='public' and o.lender<>me and l.accepted is not true
      ), sample as (
        select * from visitors order by random() limit 4
      ), friends as materialized (
        select other,gen_random_uuid() as team from links where accepted
      )
      select v.lender,o.edition,o.hero,false as is_friend,v.pending,o.hero->>'name' as display_name,null::uuid as team
      from sample v cross join lateral (
        select e.edition,e.hero from giftale_v2.coop_offers e where e.lender=v.lender and e.visibility='public'
        order by random() limit 1
      ) o
      union all
      select l.other,o.edition,o.hero,true,null,
        coalesce(o.hero->>'name',nullif(left(s.payload->'characters'->(s.payload->>'activeCharacterId')->'progress'->>'avatarName',20),''),'冒険者'),l.team
      from friends l join public.giftale_v2_saves s on s.user_id=l.other
        left join giftale_v2.coop_offers o on o.lender=l.other
    loop
      if r.hero is null then
        guest:=jsonb_build_object('kind','friend','uid',gen_random_uuid(),'name',r.display_name,'disabled','貸出を停止中');
      else
        insert into giftale_v2.coop_candidates(borrower,lender,stage,edition,is_friend)
          values(me,r.lender,stage_key,r.edition,r.is_friend) returning handle into h;
        guest:=jsonb_build_object('kind',case when r.is_friend then 'friend' else 'visitor' end,
                                   'uid',h,'name',r.display_name,'character',r.hero,'pending',r.pending);
        if r.is_friend then guest:=guest||jsonb_build_object('team',r.team); end if;
      end if;
      guests:=guests||jsonb_build_array(guest);
    end loop;
    return jsonb_build_object('guests',guests);
  end if;
  id_run:=(arg->>'run')::uuid;
  if id_run is null then raise exception 'invalid_run'; end if;
  if op='borrow' then
    if (jsonb_typeof(handles)='array' and jsonb_array_length(handles) between 1 and 2) is not true then raise exception 'invalid_party'; end if;
    if exists(select from giftale_v2.coop_runs where borrower=me and run_id=id_run) then
      -- A retry may only retrieve the same active departure, never append guests.
      select jsonb_agg(x.departure order by ord.idx) into guests from giftale_v2.coop_runs x
        join jsonb_array_elements_text(handles) with ordinality ord(k,idx) on x.handle::text=ord.k
        where x.borrower=me and x.run_id=id_run and x.stage=stage_key and x.outcome is null
          and x.started_at>now()-interval '30 minutes' and x.departure is not null;
      if guests is null or jsonb_array_length(guests)<>jsonb_array_length(handles)
          or jsonb_array_length(handles)<>(select count(distinct k) from jsonb_array_elements_text(handles) k)
          or (select count(distinct k) from jsonb_array_elements_text(handles) k)<>(select count(*) from giftale_v2.coop_runs where borrower=me and run_id=id_run)
      then raise exception 'run_conflict'; end if;
      return jsonb_build_object('run',id_run,'guests',guests);
    end if;
    for h in select value::uuid from jsonb_array_elements_text(handles) loop
      item_no:=item_no+1;
      select c.lender,c.edition,c.is_friend,o.visibility,o.hero into r from giftale_v2.coop_candidates c
        join giftale_v2.coop_offers o on o.lender=c.lender and o.edition=c.edition
        where c.handle=h and c.borrower=me and c.stage=stage_key and c.expires_at>now() for share of o;
      if not found or exists(select from giftale_v2.coop_runs where borrower=me and run_id=id_run and lender=r.lender)
        then raise exception 'candidate_expired_%',item_no; end if;
      select e.accepted,case when e.accepted then null when e.sender=me then 'sent' else 'incoming' end
        into match_friend,state from giftale_v2.friend_pairs e
        where (e.sender=me and e.receiver=r.lender) or (e.receiver=me and e.sender=r.lender) for share;
      if r.is_friend<>coalesce(match_friend,false) or (r.visibility='friends' and not r.is_friend)
        then raise exception 'candidate_expired_%',item_no; end if;
      guest:=jsonb_build_object('kind',case when r.is_friend then 'friend' else 'visitor' end,
                                'uid',h,'name',r.hero->>'name','character',r.hero,'pending',state);
      -- The existing friend list already shares this opaque ID between accepted friends.
      -- Only confirmed departures with an accepted friend count toward bond achievements.
      if r.is_friend and match_friend then
        guest:=guest||jsonb_build_object('bondKey',(select invite from giftale_v2.friend_profiles where user_id=r.lender));
      end if;
      insert into giftale_v2.coop_runs(borrower,run_id,lender,handle,stage,edition,is_friend,departure)
        values(me,id_run,r.lender,h,stage_key,r.edition,r.is_friend,guest);
      delete from giftale_v2.coop_candidates where handle=h;
      guests:=guests||jsonb_build_array(guest);
    end loop;
    return jsonb_build_object('run',id_run,'guests',guests);
  elsif op='finish' then
    if result is null or result not in ('clears','retreats','defeats') then raise exception 'invalid_result'; end if;
    update giftale_v2.coop_runs set outcome=result,finished_at=coalesce(finished_at,now()),departure=null
      where borrower=me and run_id=id_run and (outcome is null or outcome=result);
    if not found then raise exception 'invalid_run'; end if;
    return '{"ok":true}';
  elsif op='request_from_run' then
    select lender,requested into peer,invited from giftale_v2.coop_runs
      where borrower=me and run_id=id_run and handle=(arg->>'uid')::uuid and not is_friend
        and outcome='clears' and finished_at>=now()-interval '24 hours';
    if not found then raise exception 'invalid_encounter'; end if;
    perform 1 from giftale_v2.friend_profiles where user_id in (me,peer) order by user_id for update;
    select case when e.accepted then 'friends' when e.sender=me then 'sent' else 'incoming' end into state
      from giftale_v2.friend_pairs e where (e.sender=me and e.receiver=peer) or (e.sender=peer and e.receiver=me);
    if state is null then
      if invited then raise exception 'request_expired'; end if;
      select invite into code from giftale_v2.friend_profiles where user_id=peer;
      perform giftale_v2.friend_action('request',code);
      update giftale_v2.coop_runs set requested=true where borrower=me and run_id=id_run and lender=peer;
      state:='sent';
    end if;
    return jsonb_build_object('ok',true,'state',state);
  end if;
  raise exception 'invalid_operation';
end
$fn$;
