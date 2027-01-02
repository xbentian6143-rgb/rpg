# Giftale 初回 iPhone 公開準備 — 2027-01-03
**Internal TestFlight only. NOT App Review-ready.** Branch giftale-ios-release-20270103.
No Cloudflare deployment, Supabase write, Stripe operation, App Store submission, or release.

## Stage 1: normal storefront in existing isolated Sandbox
Opt-in `GIFTALE_IOS_RELEASE_QA=YES` requires all of the existing dev, Sandbox and native-account flags.
The same dev save namespace and bundle as 2.1.2 remain in use. Do not uninstall to test this version.
This is still dev Supabase nzwlwmeqlpbqkkadvuua only. Production and Xcode local receipts are rejected.
- Apple and Google only: Game Center row, proof requests, and capability are disabled in QA; no new pass, trial, Stripe checkout or subscription management CTA. Existing server-returned membership data is not erased.
- Normal clothing/theme cards use exact Apple-localized product prices for available SKUs. Unregistered products remain preview-only. One item/set per operation; no Web missing-piece discount. Restore and unfinished reconciliation are visible. No local grant; verified server acknowledgement precedes finish. Deferred subscription receipts are not confirmed/finished by this client.
- Existing Sandbox permitted accounts remain required. Do not enable arbitrary users or use live data to test.
- The lab is absent in release QA. Test the same verified Apple-only save from 2.1.2 first, not a new save.
- Build 2.1.3 suggested (choose a higher unused build if necessary). The previous cloud signing key was revoked; no new credential or API key needed.

Mac, fresh separate clone/worktree only:
```sh
git clone --branch giftale-ios-release-20270103 --single-branch https://github.com/xbentian6143-rgb/rpg.git giftale-ios-release-20270103
cd giftale-ios-release-20270103/ios-app
GIFTALE_IOS_NATIVE_ACCOUNTS=YES GIFTALE_IOS_RELEASE_QA=YES GIFTALE_BUILD_NUMBER=2.1.3 bash scripts/prepare-apple-sandbox.sh --xcode
```
Select existing Team P3M83S532P, Any iOS Device, Product > Archive, Distribute App > TestFlight Internal Only.
Never submit this build for App Review.

### Test with normal UI
1. Update via TestFlight without deleting. Confirm Apple linked, current adventure and previously purchased staff remain.
2. Shop > 衣装 > 持ち物 > 星辰の杖 (星詠み series selection if grouped). Confirm localized StoreKit price, initiate purchase and cancel once; quantity is unchanged.
3. Purchase once, confirm count increases by exactly one. Restart and check count. Restoration and unfinished check must not add another copy.
4. Theme (permanent non-consumable): purchase once, confirm equipped/owned, then restore; no second purchase or second grant.
5. Confirm only Apple/Google rows. For Google, use an independent development-only account, not the primary browser player's live adventure. Separate adventure restore must show confirmation; never merge or overwrite. Test cancellation and session expiry.
6. If failure, send screenshot. Do not repeatedly purchase or reset/save-delete to recover.

## Live reconciliation (read-only 2027-01-03; not a deployment)
The shared frontend now rebuilds the observed Web release `ee07902182754571`, game `game-onboarding-finish-20270102-v1.js`, store `core/store-newyear-20270101.js`. Exact SHA-256 prefix validation of all 188 active JS/CSS references in the main page and 126 references across both battle frames passes **before** native-specific adapters. See `parity/web-release-20270103.json`. Includes current campaign map, result/rankings, guard instructions, home/tutorial layout, equipped magic detail, new time attribute/replay rules, Google-link revisions and themes. Native exceptions: dev-only cloud and practice, native authentication/StoreKit, no Web seasonal commerce/Stripe, no Game Center or new subscription CTA in QA, and native layout/storage restrictions. No claim of production API parity: the campaign dev-v2 endpoint is listed ACTIVE (v6) in development, with capacitor://localhost in its allowed origins (read-only inspection); authenticated device calls and production server integration are not tested, and no live-save or production billing tests were performed.

Local results: 55/55 development Apple Sandbox tests and 44/44 offline iOS tests passed, in addition to the shared overlay compatibility tests. Chromium launcher was present but its executable was missing in the local environment; browser E2E and unsigned macOS build must pass on CI or Mac before distribution. Added a CI browser job (network fully mocked during game tests).

Prod catalogue: 281 enabled rows: 227 individual wardrobe parts, 46 bundles, 2 permanent themes, 2 seasonal ticket packages. Four registered one-time Sandbox SKUs match current production catalogue: star-held ¥100; set-star ¥500, exact four parts (star-hat, star-held, outfit-star, star-shoeColor); theme-abyss and theme-stars ¥500 each. Local product metadata cannot authorize a charge. Confirm App Store Connect registration and prices before enable. 275 other regular products plus 2 campaign tickets still require current store reconciliation; quantity pack, ticket sale limit and missing-parts discount parity are NOT implemented in QA.

## Stage 2: production identity and grants — NOT deployed
Observed production schema in read-only queries:
- public.giftale_v2_saves(user_id, revision, payload, updated_at).
- giftale_v2.login_binding(login_id,owner_id); resolve_login(login) and current_owner() handle canonical ownership independently from raw Supabase auth ID. Resolve owner from validated JWT server-side. Never use a client-provided owner as authority. Validate both real Apple/Google identity and active mapping. Existing Web checkout owner_linked() currently requires Google explicitly; **do not change it** for the iOS launch. Native Apple-only billing requires separate authorization.
- giftale_v2.checkout_products; checkout_orders carry exact wardrobe_grants and confirmed Stripe state; membership_period, membership_checkout, notice_ticket, newyear_redemption provide extra counts. wardrobe_counts(who) is the existing source of truth. checkout_action('summary') returns counts and purchased product IDs, membership_action('summary') returns paid/trial expiry and existing ticket balance. Both reject Apple-only users via owner_linked(). Never invoke Stripe start, portal or webhooks from iOS.
- Design a distinct private Apple ledger (environment + transaction ID, original transaction, immutable canonical owner, appAccountToken, verified product and grant snapshot, revocation state) and service-role-only endpoints. No changes to checkout_orders or membership periods by Apple (no forged Stripe payment/session IDs). Bind the verified Apple transaction to the correct owner in an atomic idempotent transaction; use trusted signed Apple verification and allowlisted SKU mapping. Separate Production from Sandbox and App Review test identities, so review transactions cannot create ordinary player entitlements. Reject cross-owner or environment mismatches and unknown SKUs. Handle receipt retries, refund notifications, and out-of-order events.
- Preserve existing browser membership, notice tickets and Stripe orders. To share inventory, extend read projections for counts and theme/ownership checks *consistently* (including Web incomplete-series pricing, theme repurchase and exchange/ticket duplicate checks). For users with no valid Apple grants, existing outputs must be byte-equivalent semantically; preserve developer-stock max semantics. Do not simply sum a previously max-adjusted count or merge one theme list only. Account-link migration must also keep Apple token and canonical ledger ownership consistent. Native catalog must never expose a Web checkout URL.
- Production code and migration require a local/dev synthetic replica using the actual schema, no copied player saves; validate concurrent Stripe and Apple purchase, retry/refund, ticket redemption, cross-account/alias mismatch, and SQL permissions, compare all old Web results before/after. StoreKit production flag remains disabled until these gates pass. No production credentials or secrets in Git.
- Required owner deletion workflow is still missing: design with explicit reauth + confirmed irreversible action, mapped canonical owner, deletion/retention of each data class, active Web subscription and Apple revocation handling, existing sessions and recoverable receipt history; test only synthetic dev users first. Do not implement deletion as blind SQL cascade or a local reset.

### Local SQL rehearsal
`billing/apple-launch-ledger.rehearsal.sql` and `tests/apple-launch-ledger.local.mjs` now exercise the isolated ledger against a synthetic PostgreSQL fixture (PGlite 0.6.4). No remote DB is used. The test verifies disabled-by-default product mapping, canonical/alias owner resolution, Apple-only and Google identity, guest and superseded login rejection, production/environment and token guards, idempotent original/transaction IDs, set parts, permanent theme restore, revocation before/after grant, authenticated role denial, and byte-equivalent snapshot of fixture saves, old Stripe orders and membership records. Still not production-ready: signed verification, notifications, production/review separation, concurrency and shared Web projections are not integrated.
Run using local installed PGlite 0.6.4 via `GIFTALE_PGLITE_PATH=/absolute/path/to/pglite/dist/index.js node --test tests/apple-launch-ledger.local.mjs`.

### Additional isolated production-boundary and shared-projection rehearsal
No deployment, no real receipts. `apple-launch-boundary.rehearsal.mjs` explicitly isolates Production and Review Sandbox verifier/ledger adapters, checks one-time product, transaction, environment, quantity and token before ledger calls, authenticates raw login, and handles signed refund/revocation notifications without regrant. Its four fixture tests passed locally. Real Apple cryptographic verification and the corresponding review/tombstone ledger adapters still need integration; the fixture tests do not prove signature validity.

`apple-shared-projection.rehearsal.sql` retains the exact prior New Year Web count query from 06ebc26 under a different local-only function name, unions Apple grants before the developer-stock maximum, and exercises all permanent theme sources. The synthetic PostgreSQL test checks no-Apple parity, existing Stripe, membership and ticket grant behavior, cross-owner isolation, revoked and Sandbox exclusion, and the developer maximum. CI passed all six signature-boundary and local PostgreSQL rehearsal tests. The baseline function definition was compared read-only with production: MD5 7b13287d57db61c250149fa4b6ac687f matches exactly (before the candidate Apple union). Do not replace Web checkout or membership functions until the production baseline and all purchase/redeem guards have been integrated and verified.

## Release gates after stage 2
- Release candidate using real production configuration (no QA panel or dev namespace; production sandbox review grants isolated).
- Latest browser gameplay parity and gameplay regression, linked Google existing-save read and careful sync, Apple link/reinstall/restore, user isolation.
- Register additional one-time products or agree initial launch subset. Ticket packages need own atomic grant/redemption flow before sale; subscriptions and Game Center intentionally excluded.
- Support/privacy/terms URLs, account deletion, age rating and privacy declarations, screenshots, agreements, localized StoreKit listings/review screenshots, review notes. First IAP(s) submit with app version. Apple approval plus explicit manual release authorization.
- No production deployment until dev QA and production-change authorization; no signing key access required for manual Mac/TestFlight.
