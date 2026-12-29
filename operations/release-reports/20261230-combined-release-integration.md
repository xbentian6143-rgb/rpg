# 2026-12-30 JST combined integration checkpoint — not approved for production

Source: develop 0e2fa5be3bd154790c56187bb9edb7f6bcfa655b + deployed candidate 74b7fe2274bb563c5d940c6c0237401db32e8e42. Preserve both parents and all production-only checkout hotfix files. Do not change the deployed candidate/main or the approved Pages SHA until the release gate passes.

## Implemented
- Full Pages build now wires the reviewed notice-ticket/paid-Abyss release, live sparring, existing checkout-preparation dialog and prior published hotfix history; last overlay is the approved home tutorial/no-scroll.
- The old notice-check entry now matches the current index and release version, avoiding stale script references. All prior product, membership, sync, and rescue contracts retained. No chapter 6 or territory feature.
- Full local release build passed with authenticated public-key fingerprint, pinned source, exact legacy beta-origin source, all original Pages checks and all new integration checks. This build was never published to giftale.games.
- DEV rollback-only SQL checkout test passed on the combined production checkout definition adapted solely to cs_test_ and qualified history: initializing guard, expired pending order, switching products, wrong-owner denial, settlement, duplicate settlement, history, original save unchanged. No actual Stripe calls or payments.
- DEV rollback-only SQL synthetic co-op test passed: friend loan publication, list, borrow, other-owner denial, retry, finish, original saves unchanged. Actual production co-op definition differs only by existing legacy-client display warning; not overwritten. All tested rows rolled back.
- Existing legacy VM tests for Google flow/recovery/cloud and loan flows are incompatible with the current fixture; identical failures on prior build and new build. Do not count as passing actual end-to-end OAuth.
- DEV and PROD checkout SQL differ deliberately in Stripe test/live mode; previous production hotfix history and DEV qualified history are reconciled in the tested definition. Existing rank migrations published under different version timestamps; do not replay production's already installed ranking or pending-order changes.

## Remaining required gates before live promotion
- Actual deployed DEV end-to-end linked account backup/recovery and OAuth link / switch / cancel / rebind; do not use actual player accounts for destructive tests. Existing real DEV Google switch, ticket claim/redemption and canceled sandbox checkout were previously verified. Still need actual sandbox payment completion and post-payment save/entitlement regression.
- Review/deploy the same DEV-tested production migrations (notice tickets, Abyss, sparring ledger/published-rank adapter, checkout history qualifier) and sparring function only after all gates pass; ensure no old rank reset or migration duplication.
- Reconcile main's independent legacy auto-learning changes in the documented history-preserving promotion workflow; do not overwrite environment-specific legacy HTML/service worker. Current live branch is the special approved release candidate. Approved SHA remains unchanged.
- Confirm actual deployed Cloudflare version and smoke tests (save, checkout, co-op, ranking) and rollback route before declaring success.

## Actual private DEV recheck
- First private preview package (8160b043...) exposed an actual browser load failure for a new store bundle name. Renamed the generated bundle to a neutral versioned store-combined name, retaining identical content and prior assets. Full local release checks passed again.
- Owner-private DEV preview source 6c27ac75b453ade7c74ee4944a0575aec779fa25, deployment appgdep_6b3412f4f7648191881c52528b553ebf, HTML version da17f173fde75848. Confirmed the actual browser loads the compiled script, continues the home tutorial and renders Home. Sandbox checkout endpoint retained. Prior test guest Lv3 appears in previous/current backups; actual JSON download event succeeded. Switch confirmation cancel returned to original account screen. Google switch reached Google's device verification gate for the authorized DEV account.
- This private preview is NOT the production deployment. The Google authentication and actual sandbox settlement/rebind/full recovery gates are still pending.
