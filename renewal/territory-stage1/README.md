# Chapter 6 first-stage release preparation

Base: production candidate `8d5cc0a3fbceb0733d55ad27be8465b069608087`.
This directory adds server membership, browser integration and training-only overlay.
**Release approval pending.** Production registration is closed; no application build
or existing save data has been changed. No real territory war is enabled.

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
1. Tutorial-only UI overlay is implemented and tested on the retained development
   integration build. Verify the same overlay on the complete pinned production build.
2. Verify actual authenticated dev cloud sync, qualification on completion,
   re-login/character change, and stale version failure. The current qualification
   checks a client-authored synced training record, not authoritative battle
   replay. Before enabling actual PvP, verify participation server-side to the
   required integrity standard. Stage 1 has no rewards.
3. Reserve staged by stable account+character ID (Lv48 Granless); choose actual
   faction only after release, before the first war. Do not select by name at runtime.
4. Add overlay to the latest approved release candidate, run full release build
   and regressions, verify iPhone layout, stage DB migration, then publish
   with the existing explicit SHA guard. Never ship dev build.

## Follow-up preparation

- Tutorial-only production overlay now in `apply.mjs` and `assets/`.
  The independent training iframe has no QA fixtures or live territory transport.
  The existing compiled game scripts, checkout, co-op, and sparring files remain
  immutable; only new derived scripts and entry references are added.
- `overlay.test.mjs` passed on the retained development integration build:
  all original file hashes except entry/header/version/history match, and
  `training.test.cjs` passes the complete controller progression.
- `verify-qualification-dev.sql` passes with a rollback-only synthetic account.
- The separate registration gate defaults to CLOSED. Dev verification runs with
  the gate temporarily open within transactions and rolls back.
- Production received the additive, CLOSED membership migration. Exactly one
  first-part-cleared Granless Lv48 brigade was identified and staged as reserve
  by its canonical user and character IDs. No assigned memberships or changes
  to existing save tables. Production verification: registration_open=false,
  reserve count 1, assigned count 0, anonymous execute and client ledger writes
  denied. Do not open registration until the complete release build and browser
  validation succeed. Do not start the actual campaign.
- Browser verification blocked locally (Chromium executable absent). The
  original release candidate is unchanged. Full pinned production build,
  authenticated end-to-end verification, and deployment still required.
