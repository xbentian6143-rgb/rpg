-- Catalogs only. Never call application functions or read saves, profiles or auth records.
-- The migration is not idempotent. Only consider applying it on "not_installed"
-- with no missing prerequisites. This does not verify function bodies or policy logic.
with
roles as (
  select (select oid from pg_roles where rolname='anon') as guest,
         (select oid from pg_roles where rolname='authenticated') as member,
         (select oid from pg_namespace where nspname='giftale_v2') as ns
),
-- Objects consumed by the migration, then the six tables it creates.
spec(name,policy_name,columns_required) as (values
  ('auth.users',null,array['id:uuid']),
  ('public.giftale_saves',null,array['user_id:uuid','payload:jsonb']),
  ('giftale_campaign.pioneer',null,array['user_id:uuid','claimed:text[]']),
  ('public.giftale_v2_play_sessions','v2_session_self',array['user_id:uuid','session_id:uuid']),
  ('public.giftale_v2_saves','v2_data_self',array['user_id:uuid','revision:bigint','payload:jsonb','updated_at:timestamptz']),
  ('public.giftale_v2_funnel','v2_funnel_self',array['user_id:uuid','first_seen:timestamptz','last_seen:timestamptz',
    'version:varchar','source:varchar','referrer_host:varchar','stages_seen:text[]','stage_rank:smallint','last_stage:varchar']),
  ('giftale_v2.previous_save',null,array['user_id:uuid','revision:bigint','payload:jsonb','replaced_at:timestamptz']),
  ('giftale_v2.friend_profiles',null,array['user_id:uuid','invite:text']),
  ('giftale_v2.friend_pairs',null,array['sender:uuid','receiver:uuid','accepted:boolean'])
),
relations as (
  select s.*,c.oid,c.relkind,c.relrowsecurity,
    s.name like 'giftale#_v2.%' escape '#' or s.policy_name is not null as is_v2
  from spec s left join pg_class c on c.oid=to_regclass(s.name)
),
shape_issues as (
  select is_v2,name as issue from relations where oid is null or relkind not in ('r','p')
  union all
  select r.is_v2,r.name||'.'||col
  from relations r cross join lateral unnest(r.columns_required) as required(col)
  where r.oid is not null and not exists (
    select 1 from pg_attribute a where a.attrelid=r.oid and a.attnum>0 and not a.attisdropped
      and a.attname=split_part(col,':',1) and a.atttypid=split_part(col,':',2)::regtype
  )
),
prerequisites(issue) as (
  select issue from shape_issues where not is_v2
  union all select 'role: anon' from roles where guest is null
  union all select 'role: authenticated' from roles where member is null
  union all select 'language: plpgsql' where not exists (select 1 from pg_language where lanname='plpgsql')
  union all select routine from (values ('auth.uid()','uuid'),('auth.jwt()','jsonb'),
    ('pg_catalog.gen_random_uuid()','uuid')) as req(routine,result_type)
    where not exists (select 1 from pg_proc p where p.oid=to_regprocedure(routine)
      and p.prorettype=result_type::regtype and p.prokind='f')
  union all select 'auth.users.id: unique FK target' where not exists (
    select 1 from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=i.indkey[0]
    where i.indrelid=to_regclass('auth.users') and a.attname='id' and i.indisunique and i.indisvalid
      and i.indimmediate and i.indpred is null and i.indnkeyatts=1
  )
),
tables as (select * from relations where is_v2),
routines as (
  select f.*,p.oid,p.prosecdef,p.prorettype,p.proconfig
  from (values
    ('giftale_v2.guard_save()',true,false),('giftale_v2.funnel_seen()',false,false),
    ('giftale_v2.perks()',true,true),('public.giftale_v2_perks()',false,true),
    ('giftale_v2.friend_action(text,text)',true,true),('public.giftale_v2_friend(text,text)',false,true)
  ) as f(signature,definer,callable) left join pg_proc p on p.oid=to_regprocedure(f.signature) and p.prokind='f'
),
issues(issue) as (
  select 'schema: giftale_v2' from roles where ns is null
  union all select issue from shape_issues where is_v2
  union all select 'RLS: '||name from tables where not relrowsecurity
  union all select 'policy: '||t.name from tables t cross join roles r where t.oid is not null and (
    (select count(*) from pg_policy p where p.polrelid=t.oid) <> (t.policy_name is not null)::int
    or (t.policy_name is not null and not exists (
      select 1 from pg_policy p where p.polrelid=t.oid and p.polname=t.policy_name and p.polcmd='*'
        and p.polroles=array[r.member] and p.polqual is not null and p.polwithcheck is not null
    ))
  )
  union all select signature from routines where oid is null or prosecdef<>definer
    or prorettype<>(case when callable then 'jsonb' else 'trigger' end)::regtype
    or not coalesce(proconfig && array['search_path=""','search_path='],false)
  union all select label from (values
    ('giftale_v2_save_guard','public.giftale_v2_saves','giftale_v2.guard_save()'),
    ('giftale_v2_funnel_seen','public.giftale_v2_funnel','giftale_v2.funnel_seen()')
  ) as req(label,relation_name,signature) where not exists (
    select 1 from pg_trigger t where t.tgrelid=to_regclass(relation_name) and t.tgname=label
      and t.tgfoid=to_regprocedure(signature) and t.tgenabled in ('O','A') and t.tgtype=23
  )
  union all select label from (values ('giftale_v2.giftale_v2_friend_pair',true),
    ('giftale_v2.giftale_v2_friend_incoming',false)) as req(label,needs_unique) where not exists (
    select 1 from pg_index i where i.indexrelid=to_regclass(label) and i.indisvalid
      and i.indrelid=to_regclass('giftale_v2.friend_pairs') and (not needs_unique or i.indisunique)
  )
  union all select 'constraint: v2_shape' where not exists (
    select 1 from pg_constraint where conrelid=to_regclass('public.giftale_v2_saves')
      and conname='v2_shape' and contype='c' and convalidated
  )
  union all select 'missing USAGE: giftale_v2' from roles where not has_schema_privilege(member,ns,'USAGE')
  union all select 'missing EXECUTE: '||signature from routines cross join roles
    where callable and not has_function_privilege(member,oid,'EXECUTE')
  union all select 'missing '||priv||': '||name from tables cross join roles
    cross join unnest(array['SELECT','INSERT','UPDATE']) as required(priv)
    where policy_name is not null and not has_table_privilege(member,oid,priv)
),
-- Effective privileges include inherited and PUBLIC grants, even for individual columns.
unsafe(issue) as (
  select 'anon: giftale_v2 schema' from roles where has_schema_privilege(guest,ns,'USAGE,CREATE')
  union all select 'authenticated: giftale_v2 CREATE' from roles where has_schema_privilege(member,ns,'CREATE')
  union all select rolname||': RLS bypass' from pg_roles where rolname in ('anon','authenticated') and (rolsuper or rolbypassrls)
  union all select 'anon: '||name from tables cross join roles
    where has_any_column_privilege(guest,oid,'SELECT,INSERT,UPDATE,REFERENCES')
      or has_table_privilege(guest,oid,'DELETE,TRUNCATE,TRIGGER')
  union all select 'authenticated: '||name from tables cross join roles
    where has_table_privilege(member,oid,'DELETE,TRUNCATE,TRIGGER')
      or has_any_column_privilege(member,oid,'REFERENCES')
      or (policy_name is null and has_any_column_privilege(member,oid,'SELECT,INSERT,UPDATE'))
  union all select 'anon EXECUTE: '||signature from routines cross join roles where has_function_privilege(guest,oid,'EXECUTE')
  union all select 'authenticated EXECUTE: '||signature from routines cross join roles
    where not callable and has_function_privilege(member,oid,'EXECUTE')
),
summary as (
  select ns is not null
    or exists (select 1 from pg_class where relnamespace=to_regnamespace('public') and relname ~ '^giftale_v2_')
    or exists (select 1 from pg_proc where pronamespace=to_regnamespace('public') and proname ~ '^giftale_v2_') as started,
    array(select issue from prerequisites order by issue) as missing_prerequisites,
    array(select issue from issues order by issue) as installation_issues,
    array(select issue from unsafe order by issue) as unsafe_grants
  from roles
)
select case when not started then 'not_installed' when cardinality(installation_issues)>0 then 'partial'
            else 'installed' end as installation,
       missing_prerequisites,
       case when started then installation_issues else array[]::text[] end as installation_issues,
       unsafe_grants
from summary;
