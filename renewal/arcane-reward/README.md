# 手描き魔法陣クエスト連携 — 魔法陣の輝き

## User journey
- The initial six dungeon clears in Rune unlock a signed reward proof, not a local-save entitlement.
- Rune links to Giftale with the proof in the URL fragment. Giftale captures it before analytics/OAuth, removes the fragment from the visible URL, and keeps the pending proof on the same browser.
- An existing adventure or a new adventure can receive the reward after the initial tutorial. Confirm the intended adventure; use the existing account restoration flow to switch adventures if necessary. Google linkage is optional.
- The server binds one proof to one immutable adventure owner, not an email or a Google login. A repeat claim by the same owner succeeds idempotently; another owner cannot claim that proof. An owner already holding the reward cannot consume a new proof.
- Cosmetic aura only: ID 9401, 「魔法陣の輝き」. After claim, open the wardrobe aura tab. Receipt ownership is authoritative and survives login-account changes.

## Protocol
- Campaign: `arcane_initial_six_v1`; reward: `arcane_magic_circle_glow_v1`.
- Proof: ES256 JWT; issuer, audience, campaign, reward, key ID, jti and issued time validated. Separate dev/prod issuer, audience and keys, pinned **public** JWK checked against Rune's published JWKS.
- Giftale Edge Function: `giftale-arcane-reward`; authenticated actions `status` and `redeem` (see index.ts). Validates the login and play-session mapping, cloud tutorial completion, proof signature; service-role RPC performs atomic redemption.
- Migration: `20261223222845_giftale_v2_arcane_reward.sql`. Receipts: `giftale_v2.arcane_reward_receipts`. RLS enabled, client direct writes and RPC execution revoked. The immutable owner ID and jti have unique constraints.
- Never add a private signing key, proof token, service-role key or test identity to this repository. Key rotation requires coordinating Rune and Giftale (update pinned key configuration and preserve validity of outstanding old proofs).

## Development / release
This overlay applies after the existing v48 Stripe overlay; it does not replace the payment implementation. The standalone Giftale development Site has also been updated with matching files.
- Dev: Giftale https://giftale-v2-check.poeticanvil18.chatgpt.site/ ; Supabase project `nzwlwmeqlpbqkkadvuua`. The Rune development environment (https://giftale-rune-dev.poeticanvil18.chatgpt.site/) points to the dev Site and has reward claims enabled.
- Prod: Giftale https://giftale.games/ ; Supabase project `hyofjttopgcaroabclpt`. **Do not deploy or turn on Rune production claims without explicit release approval.** The production Rune signing endpoint's public JWK was verified, but this branch is not production-deployed.
- When approved, integrate this branch with the latest approved Giftale release (including parallel changes), rebuild with existing live-payment configuration, run tests, then deploy migration and Edge Function to the production project with JWT verification enabled. Deploy the built front end and confirm the existing flows. Only then set the Rune production destination to Giftale and enable `ARCANE_REWARD_LIVE=1`. Do not reset any progress, accounts or rankings. For rollback, first disable Rune claims; retain receipts.
- Run `node renewal/tests/arcane-reward.mjs` with the correct build-directory argument (see the test). SQL tests use rollback; use eligible development fixtures, never production accounts.

## Verification (2026-12-24 JST)
- Live development integration: all six Rune replay proofs accepted; signed proof issued with development recipient, guest auth, tutorial gating, altered proof and wrong adventure rejected, successful redemption, same-proof retry, other adventure denied, persisted entitlement.
- Development SQL: RLS active, no client insert or direct execute, service RPC permitted, transaction-level tests rolled back.
- Frontend/crypto unit checks and existing wardrobe, party, progress and login-transfer regressions passed. Local release candidate built and checked with live Stripe configuration; **not deployed**.
- Full manual browser/tutorial and Google sign-in end-to-end verification still recommended before release.
