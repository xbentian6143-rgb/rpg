# Account deletion — production release gate (2027-01-03)
**Design only; never execute against live players.** App Store submission remains blocked until implemented and tested. Account unlink, device reset, and deleting an account are distinct operations.

Apple's [account deletion guidance](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) includes automatically created guest accounts. [TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple) explains the Apple token revocation flow without making token availability a prerequisite for fulfilling account deletion. Do not treat deletion as an automatic payment refund or subscription cancellation.

## Player experience
Settings → アカウント管理 → アカウントと冒険データを削除. Keep visible with Apple, Google, and guest identity, separate from sign-in/restore. Show the current adventure and deletion scope (linked Web and iPhone save on the same canonical owner, all devices) and explicitly warn that deletion is irreversible. Display subscription management links and explain any separately managed active subscription, without forcing cancellation as the precondition to delete. Show legally required retention categories only after the policy is confirmed. Require a final explicit confirmation and recent authentication for the same account; guest uses the same current session and an explicit confirmation. No change on cancellation or account switch.

## Server contract — proposed
- `prepare_deletion`: validate the current JWT with Auth, active session, canonical mapping, and guest/linked identity; take owner and session exclusively from the verified credentials. Issue a short-lived, single-use random challenge and the current save revision/linked identity summary. No deletes.
- `confirm_deletion`: confirm the same authenticated owner/session and challenge, with fresh authentication where supported. Lock the canonical owner and relevant mappings/commerce transitions in the same transaction. Permit an idempotent retry but reject superseded logins, account switches, expired challenges, and changed canonical targets.
- Establish a deletion barrier/tombstone checked by save writes, identity transfer, purchase preparation, receipt grant, ranking and online game endpoints before any destructive work. Do not trust user_metadata and do not assume deleting auth.users instantly invalidates access tokens. Revoke sessions and block remaining JWT use in API and direct DB paths. Separate old receipt replay handling from player identities.
- Queue the cleanup durably. Perform a reviewed, transaction-safe cleanup of game data, connected accounts and eligible personal data; coordinate online combat/membership cleanup so other players' records and shared results are not deleted. Remove or pseudonymize only the affected player's identifiers. Keep any legally required minimal financial records in access-restricted storage with documented retention, never in a live save or publicly visible ranking. Protect other payers, ongoing refunds and financial reconciliation.
- For Apple-linked accounts, execute token revocation through the official REST flow when credentials are available; do not expose the private key or client secret in the app. The current native identity-token flow needs a separate reviewed authorization-code/token strategy. If no revocation token is available, follow TN3194's manual revocation route without refusing the deletion itself. Handle Apple server-to-server credential revocation notifications.
- Report request accepted vs fully deleted honestly. Only after durable acknowledgment clear the local save, local storage namespace and login tokens; never accidentally clear a different account after a switch. Make completion/status accessible even when the original session is invalidated.

## Inventory observed in production schema (metadata read only)
Direct identity columns found on:
- Saves: public.giftale_v2_saves, public.giftale_saves, giftale_v2.previous_save; initial draws and reward receipts; beta perks, star campaign, revival gift.
- Social: giftale_v2.friend_pairs (both endpoints), friend_profiles, public.giftale_rune_spells, territory feedback. Review additional guild rankings, sparring and territory campaign data, including hashed actor IDs and JSON-embedded participants and chat, not merely tables with a direct user_id.
- Analytics: public.giftale_funnel, giftale_v2_funnel, giftale_play_sessions, giftale_v2_play_sessions and checkout telemetry. Remove or de-identify user-linked analytics using a reviewed retention policy.
- Auth: giftale_v2.login_binding (login_id/owner_id), auth users/identities/sessions; provider revocation. Inspect aliases and any owner references before removal.
- Billing: checkout_orders, membership_checkout and indirect membership_period, notice_ticket, newyear_redemption, newyear_free_trial; future Apple ledger. Retain only what is required for financial obligations and safe reconciliation under the reviewed retention policy, and ensure no grants can recreate the deleted adventure. Do not delete or modify Stripe financial records as a shortcut.

Not an exhaustive inventory: before deployment list actual foreign keys, RPCs, storage files and JSON/hashed identifiers, and inspect the current schema again. No real client records were accessed.

## Synthetic QA gates
1. Apple/Google/guest, canonical alias, different owner, stale/revoked session, nonce replay/expiry, merge or account switch mid-confirm.
2. Race with saves, checkout/redeem, Apple receipt/notification, active sparring/territory battle and other devices.
3. Paid/legacy items, refunded/pending payments, subscription, notification/charge, and financial retention without phantom entitlement recreation.
4. Dry-run plan, retryability at every cleanup step, other-owner row counts/fixture snapshots unchanged, deleted saves inaccessible from an old JWT, no resurrection after reinstall.
5. Apple token revoke/manual fallback; no secrets in logs; visible initiation, explicit confirm, status and completion.
6. Product/legal retention and support/privacy copy review before production rollout.
