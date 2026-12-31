# 2026-12-30 JST — combined release verification checkpoint (not approved for deployment)

Production ranking emergency hotfix is separate: 10-minute scheduled refresh; published cache is read-only on request and stale cache is served on refresh failure. Previously verified 6/6 HTTP 200. Current combined game release is not deployed.

## Scope
- Five raid tiers Lv1 / Lv2 / Lv3, 30% and 50% drop chance, five-clear guarantee, preceding level unlock and raised enemy damage.
- Guild visit + 3v3 sparring unlocked after 2-3, enemy first and alternating turns; authenticated server replay/receipt and authoritative daily guild point ledger.
- Update-history unread notification; paid Abyss theme (500 JPY or active membership); claimable series ticket notices; emission-ray fix.
- Chapter 6 and territory conquest remain excluded.

## Verified in private DEV integration
- Authenticated synthetic guest game: live ranking/visit, opponent details, cut-in, alternating battle, surrender, zero reward on surrender, server receipt acknowledged after save sync. Synthetic server tests for idempotence, owner mismatch, repeat XP and GP cap passed.
- Real Google sign-in and switch to an existing Lv2 development save, with the original adventure protected. Private preview had a slot-scoping mismatch in the preflight OAuth return guard; fixed only in the private DEV build (original, correct isolated slot, wrong slot, wrong tab tests). Production guard remains unmodified.
- Existing DEV personal notice schema aligned with already deployed production historical notice migrations. Read/claim notice UI succeeded, cloud sync remained functional, and the newly granted single promotional ticket updated the shop count 3 -> 4 -> 3. Redeemed one test gift ticket for five costume items; verified DB claimed/redeemed and original three membership tickets untouched.
- Abyss 500 JPY reached the actual Stripe Sandbox checkout. No payment was submitted; returned to game and cloud sync resumed. The pending test order is not paid. Checkout order history initially returned 409. Found the existing ambiguous PL/pgSQL purchase_mode reference in BOTH environments, registered migration 20261229172400_checkout_history_column_qualification.sql, applied to DEV only, verified direct SQL, re-opened history, canceled the order through the actual UI. DB status expired, no payment intent, no paid Abyss entitlement; original 3 membership tickets preserved. Production payment endpoint unchanged. The reviewed migration must be included in production promotion.
- The integrated private preview build is not a production artifact and uses only the DEV Supabase project/test checkout, isolated dev slots and QA-only route. Latest private deployment succeeded at source 4fcb7c4616d36b841985096a29d21104d1593cd3.

## Remaining before production promotion
- Checkout status/history/cancel and no entitlement on canceled checkout verified. Remaining: real development save backup/recovery and link/rebind test, cooperative and payment regression smoke.
- Keep historical personal-notice migration provenance reconciled on DEV (combined migration `dev_align_existing_personal_notice_schema_20261230`, production has the four original 2026-12-25 migration versions). No duplication or replay against production.
- Build full production artifact incl. legacy rescue, preserve the currently deployed branch/SHA guard, wire final reviewed overlays, test migrations/schema and build. Promote the scoped develop changes in the documented history-preserving workflow only once release gate succeeds.
- Once production is deployed, independently verify actual Cloudflare SHA, saves, payment, coop and ranking HTTP success/latency/cache generation. Send the real requested promotional ticket once notices are live and the recipient is identified idempotently.

No player identifiers, authentication credentials, access tokens or payment session IDs are included in this checkpoint.
