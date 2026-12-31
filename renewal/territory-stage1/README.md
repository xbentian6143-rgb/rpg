# Chapter 6 first-stage release preparation

Base: production candidate `8d5cc0a3fbceb0733d55ad27be8465b069608087`.
This directory adds server membership and browser integration primitives only.
**Not a deployable release.** No change to production build, authentication or
production database has been made. No real territory war is enabled.

- `membership.sql`: additive private membership ledger with existing canonical
  account ownership, character scope, serial assignment (brigade count first,
  total level as tiebreaker), fixed homeland, reserve, audited operations-only
  reassignment, and a closed campaign flag. The client-visible RPC uses the
  authenticated canonical owner and reads the active cloud save.
- `verify-dev.sql`: rollback-only verification on dev saves of balance, repeat
  calls, reserve, reassignment, unauthorized character and private ledger access.
- `client.js`, `wiring.js`: cloud-first membership API, fail-closed on owner or
  character changes, no QA credentials or network call on page load.
- Development migration and canonical-owner correction applied and tested in
  giftale-dev only. Initial verification passed and the ledger is empty after rollback.

Remaining release gates:
1. Port tutorial-only UI and assets from the private territory QA, with separate
   battle iframe (do not overwrite existing sparring or expose any QA seat,
   fixture, code, or transport). Load the added client/wiring in the production
   overlay; on entering 6-1 await storyOptions and use its homeland, and sync
   qualification after 6-3. Waiting page must only use server-confirmed
   membership and qualification; refresh when revisited. Never use local
   count-based assignment in production. Use server response to display current
   side independently of immutable homeland.
2. Verify actual authenticated dev cloud sync, qualification on completion,
   re-login/character change, and stale version failure. The current qualification
   checks a client-authored synced training record, not authoritative battle
   replay. Before enabling actual PvP, verify participation server-side to the
   required integrity standard. Stage 1 has no rewards.
3. Resolve the intended reserve brigade by stable account+character ID. Three
   production saves named Granless exist, but only Lv48 has cleared chapter 5;
   confirm intended identity before setting reserve. Do not select by name at runtime.
4. Add overlay to the latest approved release candidate, run full release build
   and regressions, verify iPhone layout, stage DB migration, then publish
   with the existing explicit SHA guard. Never ship dev build.
