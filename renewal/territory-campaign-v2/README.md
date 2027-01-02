# Territory campaign v2 — development only

This independent ledger and Edge function are deliberately not the current Web/production campaign. The old campaign, adventure saves, and payment functions/tables are not migrated or written by this change. The new endpoint is compiled for the development project only. It uses the existing verified session, qualification, and side authorization and a campaign-specific revision CAS. Each state includes a frozen normalized definition; an old campaign request cannot mutate a new campaign. The existing first-war historical state remains in the legacy ledger.

Development migration applied as `20270102111914_territory_campaign_v2`. Two test definitions are in `fixtures.json`: campaign 2 (4 forts, NPC Lv30–33, active) and campaign 3 (6 forts, NPC Lv40–45, draft). These are QA fixtures, not proposed production balance. To create a definition, call the rules module's `validate` and store its normalized JSON (all fields required by the server-side equality guard). Do not update a running definition. To begin the next campaign after a winner, archive the previous row and activate the new row in one operator transaction. The database denies a second active row, premature archive or definition mutation. No activation/DDL on production.

Tests:
```
node renewal/territory-campaign-v2/campaign.test.cjs
node renewal/territory-campaign-v2/auto-guard.test.cjs
node renewal/territory-campaign-v2/handler.test.mjs
node renewal/territory-campaign-v2/result.test.mjs
```

A development-only Web overlay is provided; it needs to be applied to the verified current dev build and browser-smoked before publishing beta. iOS opt-in build is in the dedicated iOS feature branch. Auto-reserve defense is opt-in via rules.autoGuard=1. The service-only read-only roster enrolls qualified saved active characters on the first authenticated battle request and refreshes new enrollments at most every five minutes; no background scheduler is required. Auto guards do not spend stamina, never duplicate a manual deployment, cannot depart during a home-base siege, preserve their remaining durability, and do not respawn automatically after defeat. A defeated reserve may still manually deploy or reinforce with the normal stamina cost; withdrawing from that manual deployment does not restore automatic reserve eligibility until the next campaign. Existing enrolled snapshots are retained until a new active command updates them. The roster limit is 500 (fails closed above it); scale testing is pending. The new test definition is auto-guard-fixture.json; migration 20270102113518_territory_campaign_auto_guard adds the roster and allows cancellation only of untouched campaigns. Archived result browsing, additional configurable reward/damage rules, live qualified-account end-to-end QA, real device and publication are pending. Do not claim parity or production readiness yet.
