// Emits a single rollback-only SQL rehearsal. No database connection or credentials.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const sql = read('close-beta-perks.sql').replaceAll('\r\n', '\n').trim();
const migration = read('../supabase/migrations/20261220140000_giftale_v2.sql');
const bridge = migration.match(/create function giftale_v2\.perks\(\)[\s\S]+?grant execute on function public\.giftale_v2_perks\(\) to authenticated;/)?.[0];
assert(bridge, 'Missing old perks bridge');
const cutover = sql.match(/\nbegin;\n([\s\S]+)\ncommit;$/)?.[1];
assert(cutover, 'Unrecognized cutover transaction');
const isolation = 'set transaction isolation level read committed;';
assert(cutover.startsWith(isolation));
assert.match(cutover, /create table giftale_v2\.beta_perks_at_close \(/);
assert.match(cutover, /create or replace function giftale_v2\.perks\(\)/);
function isolated(source) {
  const copy = source.replaceAll('public.giftale_v2_perks', 'gt_cutoff_qa.rpc')
    .replaceAll('giftale_v2.', 'gt_cutoff_qa.')
    .replaceAll('public.giftale_saves', 'gt_cutoff_qa.saves')
    .replaceAll('giftale_campaign.pioneer', 'gt_cutoff_qa.pioneer')
    .replaceAll('auth.users', 'gt_cutoff_qa.accounts');
  assert.doesNotMatch(copy, /\b(public\.|giftale_\w+\.|auth\.users\b|commit\b|end\s+transaction\b|rollback\b)/i);
  return copy;
}

const rehearsal = `-- giftale-dev only. Run the entire transaction as postgres.
begin;
${isolation}
create schema gt_cutoff_qa;
revoke all on schema gt_cutoff_qa from public, anon, authenticated;
grant usage on schema gt_cutoff_qa to authenticated;
create table gt_cutoff_qa.accounts (id uuid primary key);
create table gt_cutoff_qa.saves (user_id uuid primary key, payload jsonb);
create table gt_cutoff_qa.pioneer (user_id uuid primary key, claimed text[]);
insert into gt_cutoff_qa.accounts
  select ('10000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5) n;
insert into gt_cutoff_qa.saves values
 ('10000000-0000-4000-8000-000000000001','{"activeCharacterId":"a","characters":{"a":{"progress":{"titleUnlocked":["tutorial-original-traveler","beta-dawn-pioneer"]}}}}'),
 ('10000000-0000-4000-8000-000000000002','{"activeCharacterId":"b","characters":{"b":{"progress":{"dawnRewardV1":{"earned":true}}},"old":{"progress":{"titleUnlocked":["tutorial-original-traveler"]}}}}'),
 ('10000000-0000-4000-8000-000000000004','{"activeCharacterId":"d","characters":{"d":{"progress":{"dawnRewardV1":{"earned":"true"},"records":{"world-tree":{}}}}}}');
insert into gt_cutoff_qa.pioneer values
 ('10000000-0000-4000-8000-000000000001','{hat,cape,hat,unknown}'),
 ('10000000-0000-4000-8000-000000000003','{hat,outfit,lower,cape,held,aura}'),
 ('10000000-0000-4000-8000-000000000004','{unknown}');

${isolated(bridge)}
${isolated(cutover.slice(isolation.length))}

do $checks$
begin
  if (select count(*) from gt_cutoff_qa.beta_perks_at_close) <> 3 then
    raise exception 'Unexpected number of eligible accounts';
  end if;
  if (select not relrowsecurity from pg_class where oid = 'gt_cutoff_qa.beta_perks_at_close'::regclass)
    or has_table_privilege('authenticated', 'gt_cutoff_qa.beta_perks_at_close', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    or has_table_privilege('anon', 'gt_cutoff_qa.beta_perks_at_close', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    or has_function_privilege('anon','gt_cutoff_qa.rpc()','execute')
    or has_function_privilege('anon','gt_cutoff_qa.perks()','execute') then
    raise exception 'Unsafe privileges on beta perks';
  end if;
end
$checks$;

-- Change both sources after close. Late awards cannot transfer, even for a
-- previously eligible account. Removing beta progress cannot erase old rights.
update gt_cutoff_qa.pioneer set claimed = '{aura}';
delete from gt_cutoff_qa.saves;
insert into gt_cutoff_qa.saves
  select id, '{"activeCharacterId":"a","characters":{"a":{"progress":{"titleUnlocked":["tutorial-original-traveler"],"dawnRewardV1":{"earned":true}}}}}'::jsonb
  from gt_cutoff_qa.accounts where id::text like '%4' or id::text like '%5';

set local role authenticated;
do $verify$
declare
  prefix text := '10000000-0000-4000-8000-00000000000';
  empty_result jsonb := '{"claimed":[],"traveler":false,"dawn":false,"glow":false}';
  expected jsonb;
begin
  for n in 1..5 loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub',prefix||n,'is_anonymous',true)::text, true);
    if gt_cutoff_qa.rpc() is distinct from empty_result then
      raise exception 'Guest access for fixture %', n;
    end if;
    perform set_config('request.jwt.claims', jsonb_build_object('sub',prefix||n,'is_anonymous',false)::text, true);
    expected := case n
      when 1 then '{"claimed":["cape","hat"],"traveler":true,"dawn":true,"glow":false}'::jsonb
      when 2 then '{"claimed":[],"traveler":false,"dawn":true,"glow":true}'::jsonb
      when 3 then '{"claimed":["aura","cape","hat","held","lower","outfit"],"traveler":false,"dawn":false,"glow":false}'::jsonb
      else empty_result end;
    if gt_cutoff_qa.rpc() is distinct from expected then
      raise exception 'Unexpected post-cutoff privileges for fixture %', n;
    end if;
  end loop;
end
$verify$;
reset role;
select 'beta perks cutoff ok' as result;
rollback;
select to_regnamespace('gt_cutoff_qa') is null as cleaned;
`;
assert.doesNotMatch(rehearsal, /\b(public\.|giftale_\w+\.|auth\.users\b|commit\b)/i);
assert.equal(rehearsal.match(/\brollback;/gi)?.length,1);
console.log(rehearsal);
