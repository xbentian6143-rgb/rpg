# Giftale v48 release candidate — 2026-12-23 JST

Source: Sites v48, commit bff593ae0a74e6d743486feffe4f613f5d672a27. 229 files captured as an immutable, SHA-256 verified Git archive (17 binary chunks). Do not replace the existing main or beta-origin tree. The archive includes current game source, fixtures, migrations and development checkout handler. It does NOT contain live Stripe credentials.

## Verified / completed
- All 22 current JavaScript tests pass in the source checkout.
- Production frontend-only AND complete release builds pass release assertions and JavaScript syntax. Archived beta source tree verified byte-for-byte against 2959beb932596b1d918263b9596ba67e95acb5f9. Existing beta, beta-transfer, beta-export, beta-worker, local-copy and rescue tests pass. Live browser/account test remains required.
- Production database migration groups `giftale_v2_release_preparation_coop_catalog_locked` and `giftale_v2_release_preparation_login_membership_wardrobe_locked` applied. 16 private V2 tables, 253 catalogue items (0 enabled), 46 eligible series. Existing beta saves remain 115; V2 saves 0. Campaign disabled until cutover.
- User approved releasing game first with Stripe disabled until live verification. Membership page and leader-locked offer explicitly say sales are preparing, with no checkout CTA; storeStripeDev always false. No test credentials or Stripe calls are enabled in production.
- Beta notice published 2026-12-23 JST (id 337104bf-81f0-4787-9456-cebd43dc2aff). Cutover time not promised.

## Required before cutover
1. Complete candidate already built and validated locally; repeat pinned build on Cloudflare: `GIFTALE_RELEASE_PUBLIC_KEY=<production publishable key> node renewal/build-v48.mjs`; run `FULL_RELEASE=1 node renewal/test-v48-release.cjs release-v48-dist`. Verify old beta archive and both rescue clients. Do not publish a frontend-only build.
2. Confirm Google auth allowed URLs, production guest/link/restore on restricted test window, beta subdomain/PWA recovery and production save isolation. Verify production version, GA4 consent, campaign and notices. Capture old deployment rollback target.
3. Freeze beta rewards only at cutover, with final beta sync and separate approval. Use the adapted cutoff script (`operations/close-beta-perks-v48.sql`), verify real counts and accounts; no test users' data copied. Enable release campaign as part of go-live.
4. Cloudflare build gate: `node renewal/pages-build-v48.mjs`. Output `release-v48-dist`. Explicit release branch and SHA, production public key fingerprint and GIFTALE_RELEASE_PHASE=live required. Do not set until approval and full verification. Existing branch config still applies to previous build. 
5. Verify real live Stripe account access, create/review live price configuration, limited key in Supabase secrets and signed webhook, verify server and UI together before activating catalog. No actual charge without user-approved test. 
6. Current V2 store inbox has local welcome mail but no live server notice feed. Beta notice is on old beta server only; add V2 notice feed before promising future broadcast delivery.

Rollback: restore prior Pages deploy; do not drop tables or reset account data. Keep beta rewards table once cutoff executed.
