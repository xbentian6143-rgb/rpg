# Mobile release plan — iPhone first, Android in parallel

## Current state and provenance

- The earlier iPhone-only work is `ios-app-preview` (1db3b3a): offline prototype;
  not the live build. The new work extends that sandbox without altering
  `develop`, `main`, Cloudflare, Stripe, or Supabase.
- The current live Web release is assembled through the guarded v48 release build
  and subsequent overlays. In particular the home-layout and tower overlays must
  be included. Do not serve the live website in a WebView, bypass origin checks,
  or treat `auto-learning` alone as feature-parity with that release.
- Before the store release, reconcile the actual deployed revision with develop,
  extract the common game build from the release pipeline, and introduce an
  explicitly separate mobile-development build target using only dev credentials.
  Keep the preview target offline. Include only local executable web assets.
  Production bundle IDs and Android application IDs must be confirmed before store
  registration because they are permanent identities.
- No store-facing account, signing certificate, app identifier, payment product,
  database migration, release upload, or production deployment is created by this
  preview.

## Cross-platform purchase contract
The user-facing shop and benefits remain the same. The payment handler is selected
by the *native application platform*, not an arbitrary user agent or URL parameter.

| Client | New payment | Management |
| --- | --- | --- |
| Web | Existing Stripe flow, unchanged | Existing Stripe portal |
| iOS | Apple StoreKit in-app purchases only | Apple subscription management |
| Android | Google Play Billing only | Google Play subscription management |

A recognized native client must fail closed if the native billing bridge or
app-store product is unavailable. Never redirect to Stripe as a fallback, including
from the shop, pass popup, purchase retries or external links. An existing Web
subscription remains valid until its paid expiration. An existing Apple or Google
subscription entitles the same linked Giftale account on other platforms. When a
pass is active through any provider, disable purchasing a second pass. Provide
provider-specific management instructions, with no in-app Web purchase link on iOS
or Android. If overlapping subscriptions arrive through external mechanisms, reconcile
rather than grant duplicate tickets; do not silently cancel a paid contract.

### Product types
- Repeat-purchasable wardrobe items and sets with an owned quantity: use
  consumable one-time products, map exact provider product IDs and quantities to
  the existing server catalog; issue each item/set exactly once. Do not silently
  collapse quantities into a permanent non-consumable license.
- Once-only theme or other permanent entitlements, where actually sold: use
  non-consumable/one-time products and restore support.
- The monthly pass: auto-renewing subscription, target JPY 500/month subject to
  the actual store price options. Same leader switch, theme access, detailed
  analysis, and one series-exchange ticket per confirmed paid period; tickets
  retain current carry-forward behavior. Show localized price from the store,
  not a hard-coded JPY price. No trial or introductory offer until explicitly
  designed and tested.
- Use the live DB catalog (current saleable products and set contents), not the
  historical offline preview catalog, before registering products.

### Account identity and data integrity
- Existing linked accounts must be restored before purchase; Apple sign-in needs
  a secure identity link to the same Supabase user, not a new save by default.
  Native Google OAuth must use system auth, PKCE and validated callback routing.
  Test new login, Google-linked restore, Apple account linking, cancel, logout,
  account switch, multi-device conflicts, and account deletion. Never delete the
  original Web save to migrate.
- Server-verify Apple signed transactions (bundle, environment, product, account
  token, transaction/revocation status) and Google Play purchase tokens (package,
  product, obfuscated account, state, expiry, refund). Client receipts, callback
  parameters, prices and local save files are untrusted.
- Keep provider transaction IDs unique **within provider and environment**, bind
  to one verified Giftale user, grant atomically and idempotently. Handle retry
  and duplicate webhooks, pending/failed/canceled purchases, renewals, refunds,
  expiry, grace period, restores, late events and out-of-order notifications.
  Finish/acknowledge/consume only after durable server processing; recovering from
  a lost response must not grant twice.
- The existing Stripe checkout and membership paths continue to operate. Use a
  separate native verification endpoint + reviewed additive database migration
  in develop (development project first). Native test transactions cannot grant
  live entitlements. Preserve existing item counts, memberships, and tickets.
- Do not copy the live Stripe webhook secrets, Apple private keys, or Google
  service-account credentials into the repository or app. Keep them in the
  corresponding development/production server secret stores.

## Testing and submission order
1. Compile common offline preview (both platforms); validate screens on actual
   devices incl. system bars, small display, touch, audio and suspend/resume.
2. Complete parity build on the dev project; native auth/link and cloud save
   regression tests without production data.
3. Add StoreKit + Play Billing clients and native verification in development;
   register sandbox products and test server-grant restoration, duplicates,
   renewals, cancellation, refund, and account switching. Verify that the native
   app has no Stripe purchase URL/path; verify Web checkout still works.
4. Prepare unique *release* identifiers, actual app icon and screenshots, privacy
   policy/data safety/age ratings, support URL, account deletion, review account,
   signing (no secrets in Git), App Store review notes, and store products/prices.
5. iOS: sign/archive, internal TestFlight on a physical iPhone, submit with
   in-app purchase review. Android: signed AAB and internal/closed testing.
   New personal Play accounts generally require access verification on a real
   Android device and a closed test with at least 12 opted-in testers for at least
   14 continuous days before requesting production access.
6. Only after review, tested dev migration, and explicit production authorization,
   deploy the isolated native endpoints and reviewed DB migration, use store
   sandbox APIs and then controlled live verification. Public release only when
   both save and entitlement checks pass. iPhone may launch first.

## Owner actions when ready
- App Store Connect: confirm/accept any pending agreements, tax/bank details,
  sign with the existing Apple Developer team, create the intended release app
  and IAP products, and install TestFlight when an archive is ready. Do not use
  SoraTas identifiers or credentials.
- Google Play Console: create/verify a developer account if not already owned
  (one-time US$25 registration fee), complete physical Android verification,
  create the intended release app and products, recruit real closed-test users.
- Store console registration, account identity verification, paid account setup,
  acceptance of contracts, and real purchases remain owner-controlled.

Official references:
- https://developer.apple.com/app-store/review/guidelines/
- https://developer.apple.com/jp/app-store/small-business-program/
- https://support.google.com/googleplay/android-developer/answer/6112435
- https://support.google.com/googleplay/android-developer/answer/14151465
- https://support.google.com/googleplay/android-developer/answer/9858738
