# v176 development verification / 2026-12-15
- DB: development only. Apply migrations in timestamp order before deploying code. Production not changed.
- SQL transaction with synthetic users verified owner/current session save, revision jump rejection, malformed payload rejection, cross-user insert rejection, stale session update rejection and previous backup. Transaction rolled back.
- Funnel SQL transaction verified insert/upsert, first source and maximum rank preservation, cross-user write/read rejection. Transaction rolled back.
- Existing restrictive policies confirmed on both DBs; no policies removed.
- Admin-only previous snapshot is one previous changed payload, not a disaster recovery backup. Account deletion cascades. Before production, verify storage capacity, full off-site backups and restore drill. Restore by admin only after account verification; preserve current payload before restoring; advance revision, invalidate prior play session and coordinate with user.
- Funnel: counts consented anonymous/account IDs, not unique people. No pre-consent impressions or raw URLs. A best-effort write may be lost if page closes immediately; inactive last stage is a proxy, not exact abandonment. D1/D7/D30 based on existing saved play days, not visitor intent. Guest signup before selection may increase Auth usage; monitor quota and abuse. Do not enforce gameplay based on telemetry.
- Release gate: execute JS tests, current browser smoke (title/consent, draw, save, OAuth, offline and two devices), low-end iOS/Android real-device tests and actual Cloudflare deployment check before main merge. No browser/device tests claimed here.
- Rollback frontend commit if necessary. For DB rollback disable only new triggers after assessing current saves, retain backup table and data; do not delete snapshots.

## Verification evidence
- Development DB: combined synthetic-user transaction returned all_db_assertions_passed=true; previous separate checks returned backup_ok=true and funnel_tests_passed=true. No test accounts remained after rollback.
- Development analytics query executed successfully (D7/D30 had no eligible accounts; no funnel rows yet).
- Fetched JS syntax parsed: game.js, account.js, release.js, funnel.js. Funnel helper: 8 assertions using mocked URL APIs; corrupt previous local-save backup preservation: passed. Existing v153 mock scripts executed: 15 cloud and 9 resume assertions passed; these are historical mocks, not complete current runtime regression tests.
- Security advisor: existing anonymous-auth warnings are expected for guest saves; private backup table has RLS with no client policy by design. Leaked password protection warning remains. No blanket security certification.
- Actual Cloudflare deployment could not be verified from available web access; browser end-to-end and physical device remain pending. NO-GO for main until checked.
