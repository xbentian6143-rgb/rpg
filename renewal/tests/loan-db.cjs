// Print a transaction for the development DB. No user save is required.
// node renewal/tests/loan-db.cjs <dist> [path-to-pending-migration.sql]
const fs=require('node:fs');
const {fixture}=require('./loan-actors.cjs');
async function generate(dist){
 const [early,late,awake]=await Promise.all([{clears:5},{clears:9,manual:true},{clears:11}].map(opts=>fixture(dist,opts)));
 for(const sample of [early,late,awake]){
  const p=sample.progress;
  // The database obtains the player from the save. Actors only contain
  // the public loadout, and a derived compact build for companions.
  sample.actors=sample.actors.map(({slot,titleId,deck,build})=>({slot,titleId,deck,...(slot?{build}:{})}));
  for(const k of Object.keys(p))if(!['level','hp','mp','defense','power','g','avatarName','avatarAppearance','learning','learningDeck','uses','spellUses','records','companion','extraCompanions','titleUnlocked','titleEquipped'].includes(k))delete p[k];
 }
 const fixtureSql=x=>"'"+JSON.stringify(x).replaceAll("'","''")+"'";
 return `
do $test$
declare
  locked uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); who uuid; sid uuid:=gen_random_uuid();
  source jsonb:=${fixtureSql(early)}; guide jsonb:=${fixtureSql(late)}; awake jsonb:=${fixtureSql(awake)};
  stage jsonb:='{"stage":"tower-party-003"}'; req jsonb; resp jsonb; previous jsonb; public_list jsonb;
  handles jsonb; old_h text; run_id uuid:=gen_random_uuid(); mine jsonb; their jsonb; first_ver text;
  deck jsonb; offer jsonb; count_expected int; pub jsonb; scoped jsonb; friend_code text;
begin
  if has_function_privilege('authenticated','giftale_v2.manage_roster(text,jsonb)','execute')
    or has_function_privilege('anon','public.giftale_v2_coop(text,jsonb)','execute')
    or has_table_privilege('authenticated','giftale_v2.coop_offers','select') then raise exception 'privilege leak';end if;
  foreach who in array array[a,b,locked] loop
    insert into auth.users(id,is_anonymous) values(who,true);
    insert into public.giftale_v2_play_sessions(user_id,session_id) values(who,sid);
    insert into public.giftale_v2_saves(user_id,revision,payload)
      values(who,1,jsonb_build_object('edition','giftale-v2','schemaVersion',1,
        'account',jsonb_build_object('id',who),'activeCharacterId','main',
        'characters',jsonb_build_object('main',jsonb_build_object('id','main','progress',case when who=locked then (source->'progress') #- '{records,sky-tower}' else source->'progress' end))));
  end loop;
  mine:=jsonb_build_object('sub',a,'is_anonymous',true,'session_id',sid);
  their:=jsonb_build_object('sub',b,'is_anonymous',true,'session_id',sid);
  perform set_config('request.jwt.claims',mine::text,true);
  -- Both visitors start on anonymous Supabase sessions. No Google identities.
  perform set_config('request.jwt.claims',(mine||jsonb_build_object('sub',locked))::text,true);
  set local role authenticated;
  begin
    perform public.giftale_v2_coop('roster_status');raise exception 'early lending';
  exception when raise_exception then if sqlerrm<>'stage_locked' then raise;end if;end;
  begin
    perform public.giftale_v2_coop('list',stage);raise exception 'early borrowing';
  exception when raise_exception then if sqlerrm<>'stage_locked' then raise;end if;end;
  reset role;
  perform set_config('request.jwt.claims',mine::text,true);
  set local role authenticated;
  resp:=public.giftale_v2_coop('roster_status');
  if (resp->>'started')::boolean or resp->>'defaultVisibility'<>'public' then raise exception 'unseen';end if;
  req:=jsonb_build_object('actors',source->'actors','revision',1);
  resp:=public.giftale_v2_coop('roster_sync',req);
  if (resp->>'started')::boolean or resp::text like '%"published": true%' then raise exception 'premature publication'; end if;
  pub:='[{"slot":-1,"visibility":"public"},{"slot":0,"visibility":"public"},{"slot":1,"visibility":"public"}]';
  perform set_config('request.jwt.claims',(mine||jsonb_build_object('session_id',gen_random_uuid()))::text,true);
  begin
   perform public.giftale_v2_coop('roster_save',req||jsonb_build_object('version','0','scopes',pub));raise exception 'wrong session';
  exception when raise_exception then if sqlerrm<>'stale_session' then raise; end if;end;
  perform set_config('request.jwt.claims',mine::text,true);
  resp:=public.giftale_v2_coop('roster_save',req||jsonb_build_object('version','0','scopes',pub));
  first_ver:=resp->>'version';
  if not (resp->>'started')::boolean or resp::text like '%"published": false%' then raise exception 'auto publish %',resp; end if;
  reset role;
  select s.payload into previous from public.giftale_v2_saves s where s.user_id=a;
  select hero into strict offer from giftale_v2.coop_offers where lender=a and slot=1;
  if jsonb_array_length(offer#>'{learning,active}')<>1 or offer->>'titleId'<>'v4-intro-guard' or
     offer::text ~ '(seed|memberId|extraCompanions|identity_data|records|account|magicTuning|avatarName)'
    then raise exception 'hidden data or title mismatch'; end if;
  if (select count(*) from giftale_v2.coop_offers where lender=a)<>2 then raise exception 'missing member'; end if;
  if giftale_v2.coop_attribution(a,false,offer)->>'ownerName' is distinct from '旅人'
    or giftale_v2.coop_attribution(a,false,'{}')<>'{}' or
    has_function_privilege('authenticated','giftale_v2.coop_attribution(uuid,boolean,jsonb)','execute')
    then raise exception 'attribution'; end if;
  update giftale_v2.coop_offers set visibility='friends' where lender=a and slot=0;
  if giftale_v2.coop_attribution(a,false,offer)<>'{}' or giftale_v2.coop_attribution(a,true,offer)->>'ownerName' is distinct from '旅人'
    then raise exception 'friends-only name'; end if;
  update giftale_v2.coop_offers set visibility='public' where lender=a and slot=0;
  set local role authenticated;
  perform set_config('request.jwt.claims',their::text,true);
  public_list:=public.giftale_v2_coop('list',stage)->'guests';
  reset role;
  if (select count(*) from giftale_v2.coop_candidates where borrower=b and lender=a)<>1 then raise exception 'duplicate lender';end if;
  set local role authenticated;
  perform set_config('request.jwt.claims',mine::text,true);
  scoped:='[{"slot":-1,"visibility":"public"},{"slot":0,"visibility":"off"},{"slot":1,"visibility":"public"}]';
  resp:=public.giftale_v2_coop('roster_save',req||jsonb_build_object('version',first_ver,'scopes',scoped));
  begin
    perform public.giftale_v2_coop('roster_save',req||jsonb_build_object('version',first_ver,'scopes',pub));
    raise exception 'stale visibility restored';
  exception when raise_exception then if sqlerrm<>'stale_settings' then raise;end if; end;
  resp:=public.giftale_v2_coop('roster_sync',req||jsonb_build_object('scopes',pub));
  if resp#>>'{members,0,visibility}'<>'off' then raise exception 'ignored opt out'; end if;
  perform set_config('request.jwt.claims',their::text,true);
  public_list:=public.giftale_v2_coop('list',stage)->'guests';
  select x->>'uid' into strict old_h from jsonb_array_elements(public_list) x where x#>>'{character,titleId}'='v4-intro-guard';
  resp:=public.giftale_v2_coop('borrow',stage||jsonb_build_object('guests',jsonb_build_array(old_h),'run',run_id));
  if (resp#>'{guests,0}') ? 'ownerName' then raise exception 'hidden owner leaked'; end if;
  if resp#>>'{guests,0,character,companion}' is distinct from 'true' then raise exception 'wrong borrow';end if;
  perform public.giftale_v2_coop('finish',jsonb_build_object('run',run_id,'outcome','clears'));
  if resp#>>'{guests,0,pending}' is distinct from 'unavailable' then raise exception 'guest request displayed';end if;
  begin
    perform public.giftale_v2_coop('request_from_run',jsonb_build_object('run',run_id,'uid',old_h));
    raise exception 'guest friend request';
  exception when raise_exception then if sqlerrm<>'link_required' then raise;end if;end;
  reset role;
  foreach who in array array[a,b] loop
    update auth.users set is_anonymous=false where id=who;
    insert into auth.identities(user_id,provider,provider_id,identity_data) values(who,'google',who::text,jsonb_build_object('sub',who));
  end loop;
  mine:=mine||'{"is_anonymous":false}'::jsonb;
  their:=their||'{"is_anonymous":false}'::jsonb;
  perform set_config('request.jwt.claims',their::text,true);
  set local role authenticated;
  perform public.giftale_v2_coop('request_from_run',jsonb_build_object('run',run_id,'uid',old_h));
  perform set_config('request.jwt.claims',mine::text,true);
  resp:=public.giftale_v2_friend('list');
  perform public.giftale_v2_friend('accept',resp#>>'{links,0,code}');
  reset role;
  if previous is distinct from (select payload from public.giftale_v2_saves where user_id=a) then raise exception 'changed save'; end if;
  -- Simulate subsequent recruits, manual tuning and a later awakening.
  foreach offer in array array[guide,awake] loop
    count_expected:=case when offer=guide then 2 else 3 end;
    update public.giftale_v2_saves set revision=count_expected,
     payload=jsonb_set(payload,'{characters,main,progress}',jsonb_set(offer->'progress','{learning,seed}',source#>'{progress,learning,seed}'))
     where user_id=a;
    set local role authenticated;
    begin
      perform public.giftale_v2_coop('roster_sync',req);raise exception 'stale revision';
    exception when raise_exception then if sqlerrm<>'stale_save' then raise;end if;end;
    req:=jsonb_build_object('actors',offer->'actors','revision',count_expected);
    resp:=public.giftale_v2_coop('roster_sync',req);
    if resp#>>'{members,0,published}' is distinct from 'false' or resp#>>'{members,1,published}' is distinct from 'true'
       or resp#>>'{members,2,published}' is distinct from 'true' then raise exception 'recruit sync %',resp;end if;
    reset role;
    if not exists(select from giftale_v2.coop_offers where lender=a and slot=1
     and jsonb_array_length(hero#>'{learning,active}')=count_expected-1
     and hero->'learningDeck'=offer#>'{actors,1,deck}'
     and (count_expected<>2 or hero#>'{learning,tuning}'<>'{}')) then raise exception 'active spell projection';end if;
  end loop;
  set local role authenticated;
  scoped:='[{"slot":-1,"visibility":"off"},{"slot":0,"visibility":"friends"},{"slot":1,"visibility":"friends"},{"slot":2,"visibility":"friends"}]';
  resp:=public.giftale_v2_coop('roster_save',req||jsonb_build_object('version',resp->>'version','scopes',scoped));
  perform set_config('request.jwt.claims',their::text,true);
  public_list:=public.giftale_v2_coop('list',stage)->'guests';
  if (select count(*) from jsonb_array_elements(public_list) x where x->>'kind'='friend' and x->>'ownerName'='旅人' and x#>>'{character,companion}'='true')<>2
    then raise exception 'missing friend attribution';end if;
  perform set_config('request.jwt.claims',mine::text,true);
  scoped:='[{"slot":-1,"visibility":"off"},{"slot":0,"visibility":"off"},{"slot":1,"visibility":"friends"},{"slot":2,"visibility":"friends"}]';
  resp:=public.giftale_v2_coop('roster_save',req||jsonb_build_object('version',resp->>'version','scopes',scoped));
  first_ver:=resp->>'version';
  perform set_config('request.jwt.claims',their::text,true);
  public_list:=public.giftale_v2_coop('list',stage)->'guests';
  if exists(select from jsonb_array_elements(public_list) x where x->>'kind'='friend' and x ? 'ownerName') then raise exception 'hidden friend owner';end if;
  select jsonb_agg(x->'uid') into handles from jsonb_array_elements(public_list) x where x->>'kind'='friend';
  if jsonb_array_length(handles) is distinct from 2 then raise exception 'friends do not see party';end if;
  begin
    perform public.giftale_v2_coop('borrow',stage||jsonb_build_object('guests',handles,'run',gen_random_uuid()));raise exception 'duplicate owner';
  exception when raise_exception then if sqlerrm<>'candidate_expired_2' then raise;end if;end;
  perform set_config('request.jwt.claims',mine::text,true);
  scoped:='[{"slot":-1,"visibility":"off"},{"slot":0,"visibility":"off"},{"slot":1,"visibility":"off"},{"slot":2,"visibility":"off"}]';
  resp:=public.giftale_v2_coop('roster_save',jsonb_build_object('actors','[]'::jsonb,'revision',3,'version',first_ver,'scopes',scoped));
  resp:=public.giftale_v2_coop('roster_sync',req);
  if resp::text like '%"published": true%' then raise exception 'opt out undone'; end if;
  perform set_config('request.jwt.claims',their::text,true);
  begin
    perform public.giftale_v2_coop('borrow',stage||jsonb_build_object('guests',jsonb_build_array(handles->0),'run',gen_random_uuid()));raise exception 'stale offer';
  exception when raise_exception then if sqlerrm<>'candidate_expired_1' then raise;end if;end;
  reset role;
end
$test$;
select 'PASS: 2-2 gates, anonymous co-op, link upgrade, roster, scopes, session, auto refresh, party projections, friends, opt out' as result;
`;
}
if(require.main===module)generate(process.argv[2]).then(sql=>{
 const migration=process.argv[3]?fs.readFileSync(process.argv[3],'utf8'):'';
 process.stdout.write('begin;\n'+migration+sql+'rollback;\n');
}).catch(err=>{console.error(err);process.exitCode=1});
