-- Publish the new single footwear slot and earrings alongside the old swatches.
-- Keep existing privileges, immutable projection and unmodified saved offers.
create or replace function giftale_v2.coop_snapshot(p jsonb, deck jsonb) returns jsonb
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
      and jsonb_array_length(active)=2 and active->>0 in ('fire','wind','water','earth','thunder')
      and active->>1 in ('blast','ice','lava','plant','light','dark','poison','crystal','magnet','sound','gravity','time','space','life','void')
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
