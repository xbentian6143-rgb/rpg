# Giftale iPhone release preparation — 2026-12-28 JST

Android work is paused on mobile-app-preview. All work here is isolated on
ios-release-prep; do not deploy this branch to Cloudflare or to the App Store.

## Prepared
- Pinned Web release c433a1dfe96bf4a8 as observed on 2026-12-28, rebuilt from
  existing v48 archive + story revival + tower balance + current home overlay.
  The pinned snapshot must be refreshed against the then-current Web release
  immediately before device testing and submission.
- Local assets only; distinct iOS preview bundle ID, no remote server, Supabase,
  analytics, live API or Stripe checkout. The preview save is disposable/local.
- StoreKit 2 bridge source and client-side purchase coordinator with tests.
  Native StoreKit is compile-time disabled, coordinator is intentionally not
  connected to the game shop, and no backend verifier is deployed.
- GitHub Actions unsigned simulator build; signing and device testing remain.

## Mandatory before live submission
1. Confirm release bundle identifier (suggestion only: games.giftale.app),
   Apple Developer Team, App Store Connect app record, contracts/tax/banking.
2. Reconcile current source and plan a dedicated mobile-development configuration.
   Implement and validate linked Google account / native Apple sign-in, session
   refresh, migration and account deletion using development Supabase only.
   Never move an anonymous Web user automatically or overwrite an existing save.
3. Read the development and live product catalogs without modifying them. Map
   exact repeat-purchasable costumes and sets to Apple consumables, pass to an
   auto-renewable subscription. Confirm store price tiers (Web targets 100/200/600
   JPY and 500 JPY/month). Never use a generic currency token to bypass purchase
   verification. Show StoreKit localized prices. Non-consumables, if needed,
   require their own explicit mapping and restore behavior.
4. Implement new additive server-side verifiers and durable grant ledger.
   Apple signed JWS verification and App Store server notifications must validate
   app/environment, product and original transaction, account token, status,
   quantity, and revocations. Confirm idempotently in one DB transaction.
   Renewal periods and monthly exchange tickets must not be duplicated by
   retries or overlapping providers. Test in dev before production authorization.
   Finish only after durable grant; restore and resume pending transactions.
5. Test StoreKit Sandbox with permissioned Apple test accounts (purchase,
   quantity, cancellation, pending, refund, renewal, expiry, restore, failure,
   logout/account switching). Native shop must fail closed, never use Stripe.
   Retain Apple and Web subscription status on the same linked account; prevent
   simultaneous purchase of another pass. Add provider-aware management links
   without an external Web purchase path in the iPhone app.
6. Produce final icon, screenshots from actual release build, age rating,
   verified privacy disclosures/manifest, review notes and review account.
   Provide account deletion UI and privacy/support destinations.
7. Sign/archive and upload to TestFlight; test on physical iPhone. Obtain
   explicit authorization before production DB deployment or App Store release.

## Store listing draft (not submitted)
App name: Giftale（ギフテイル）
Subtitle: 自分の才能を見つける魔法育成RPG
Category: Games / Role Playing
Price: Free download; optional in-app purchases
Description:
あなたに宿る魔法の才能は何だろう？
Giftaleは、自分に与えられた才能を活かして仲間と冒険する魔法育成RPGです。
属性や魔法の組み合わせを工夫し、戦略的なマス目バトルに挑戦。
魔法の改良や仲間の育成、着せ替えを楽しみながら、自分だけの旅を進めよう。
Keywords draft: RPG,魔法,育成,戦略,ターン制,ドット絵,冒険,ダンジョン,ファンタジー
Marketing URL: https://giftale.games/
Support/privacy URLs: verify current release pages before submitting.
Age rating, data practices, review credentials: pending actual release features.

## Actual App Store Connect registration (2026-12-28 JST)

The account holder accepted both updated agreements. The iPhone app record was
created and verified in Prepare for Submission; no review or release was requested.
- App: Giftale（ギフテイル）
- App Store Connect Apple ID: 6852923416
- Release Bundle ID: games.giftale.app (explicit, Sign In with Apple and In-App
  Purchase enabled). This is NOT the isolated offline preview bundle ID.
- SKU: giftale-ios, primary language Japanese.
- Version 1.0, manual release after review, base country Japan, app price JPY 0.
- Initial app availability Japan only (expand once translations and compliance are
  ready); Apple Silicon Mac and Apple Vision Pro distribution disabled.
- Games / Roleplaying + Strategy. Japanese promotional text, description,
  keywords and subtitle saved. Support/privacy URL, age rating, content rights,
  final app privacy answers, screenshots and review account remain to validate.
- Auto-renewing subscription group Giftale Pass (22768737), product
  games.giftale.app.pass.monthly (Apple ID 6852924067), JPY 500 every month,
  Japan only, Japanese display names and benefits saved. Status Prepare for
  Submission. Requires final in-app review screenshot and tested grant logic.
- Family Sharing not enabled. Before release, verify streamlined purchasing and
  account-binding recovery behavior for any Apple-initiated transaction (including
  missing appAccountToken); leave billing fail-closed until that is implemented.

The initial iOS unsigned simulator build succeeded:
https://github.com/xbentian6143-rgb/rpg/actions/runs/52195579132
(This was the earlier isolated offline preview, not a signed release build.)

### One-time products: reconciliation
Read-only query of the production saleable catalogue returned 278 products:
129 JPY100 individual items, 102 JPY200 individual items, 24 JPY500
sets, 22 JPY600 sets, and one JPY500 permanent theme. The app-store registration
draft `billing/apple-catalog-draft.json` preserves the exact source IDs, full
set parts, names and price targets, with every one-time StoreKit product ID
distinct. It is not authority for production sales and has NOT been registered
in the store. The iOS-only Abyss theme proposal adds one unregistered JPY500
non-consumable SKU (279 draft products total); it does not change the live Web
catalogue or grant ownership. Read the current server catalog again before generating product
creation requests. Apple price points and names must be checked before activation.
Use Apple API/bulk registration if an appropriately scoped credential can be
securely configured, not hundreds of browser clicks or an overprivileged key.
Do not send keys in chat or store them in Git.
For bundles, Apple full-set purchase grants every mapped part; the existing
Web "complete missing pieces" discount needs its own reviewed native pricing
and entitlement flow (or explicit product design approval) before parity is
claimed. Never use a shared generic SKU to grant arbitrary products based on
client input. The native bridge and coordinator now recognize non-consumable
themes and reject repeat purchases when the backend reports already owned.

## Internal TestFlight device build (development cloud only)
The registered bundle ID is now games.giftale.app, team P3M83S532P.
This is NOT a production-ready binary: it embeds the pinned snapshot above,
shows an iPhone test label and syncs new anonymous test saves only to the existing
development project nzwlwmeqlpbqkkadvuua. The native local save, recovery, auth
and revision keys use the separate giftale-ios-dev-cloud-v1 namespace: earlier
offline saves remain untouched. Google login, production network, Stripe and
StoreKit are disabled. Do not submit it for App Review. The normal simulator
preview remains offline.
The real iPhone build is separately validated without signing in CI.

Mac alternative: clone the ios-release-prep branch, install Xcode and Node 22+,
then from ios-app run `bash scripts/prepare-testflight.sh --xcode`.
This generates local Xcode settings for the registered app, without committing
them or modifying Web. In Xcode select the owner's team and generic iOS device,
Product > Archive, Distribute App > TestFlight Internal Only. Verify that
Internal is displayed in App Store Connect. Do not use App Store Connect / App
Review distribution for this binary. Increment the build number for retries.

Cloud: use only if account holder explicitly authorizes a temporary team key.
Team API keys are not restricted to Giftale, even with a lower role; choose the
least privilege sufficient for provisioning + upload and do not grant Admin.
Create a GitHub environment named giftale-ios-testflight restricted to
ios-release-prep, with three environment secrets GIFT_ASC_KEY_ID,
GIFT_ASC_ISSUER_ID and GIFT_ASC_PRIVATE_KEY. Enter the key directly in the
environment secret UI, never Git, logs, chat, or source files. Do not enable
the repository variable GIFTALE_IOS_TESTFLIGHT_UPLOAD=YES until ready.
Only a push with the exact commit message "testflight: upload internal build"
and that variable enabled triggers the separate upload job after unsigned tests.
The job requires Xcode to advertise an internal-only upload option; otherwise
it stops. The signing key is written only to a private temporary file and
deleted on exit. After upload, disable the variable, delete the environment
secrets, and revoke the temporary key in App Store Connect. No external testing,
app review submission, or release is triggered.

## Apple sandbox pilot — implementation draft, NOT enabled (2026-12-29)
The normal TestFlight script and its CI archive still exclude billing. A separate
opt-in asset pack (GIFTALE_IOS_TESTFLIGHT=1 and GIFTALE_IOS_APPLE_SANDBOX=YES)
adds an Apple test panel to the shop, using Apple-localized product prices,
server-authenticated account binding, durable receipt confirmation before finish,
restore and unfinished reconciliation. Native requires a separately reviewed
sandbox compilation condition, registered app bundle ID, and a verified Sandbox
AppTransaction before any StoreKit call; production and Xcode-local receipts
are rejected. The panel displays sandbox ledger results only; it does NOT yet
grant the normal game's wardrobe/pass benefits or modify its save.

Development project access was denied (the connector currently only lists
giftale-prod). Do not use the production project as a substitute. No server
function, migration, Apple product, secret, or notification URL was changed.
The SQL under billing/apple-sandbox-schema.draft.sql is intentionally NOT an
automatic migration. It must be validated against the real development schema,
reviewed, moved to a CLI-generated migration, tested with rollback/fixtures,
and only then applied to the development project. No existing Web save,
Stripe order, ownership, or membership table is referenced. All sandbox accounts
and products are disabled by default. Allow only fresh named test accounts.
The initial pilot uses five explicit SKUs (one part, one set, two themes, one
pass); verify products against the current catalog before registering/enabling.
Other catalogue products and normal game grants are deliberately excluded.

The Edge Function uses Apple's pinned server verification library, authenticates
each user with Supabase Auth, verifies signed transactions and signed notification
payloads against Apple root certs (with online checks), and rejects non-Sandbox
or wrong application. Before deploying, provision Apple official PKI root DER
certificates via GIFTALE_APPLE_ROOT_CERTS_B64 (JSON base64 array); do not accept a
root from an incoming JWS. Configure the Edge Function only on the exact
development project, with GIFTALE_APPLE_SANDBOX_ENABLED initially unset.
If enabling notifications, configure only the Sandbox server notification URL,
custom authentication with verify_jwt=false (user endpoints authenticate JWTs,
webhook endpoints independently verify Apple signatures). No secret in source.
Validate library compatibility with the deployed Edge Runtime before enabling.
This source was unit-tested using verifier doubles, NOT live Apple signatures.
No Deno, PostgreSQL or Xcode runtime was available in the local executor.

Before a sandbox-enabled binary is uploaded:
- confirm access to the development project, inspect schema/RLS, run DB tests
  for concurrent grants, duplicate receipts, refund-first/out-of-order replay,
  account-switch and original transaction ownership; inspect advisors
- confirm Apple test account and five product records, verify prices and types
- validate an actual Sandbox signed receipt/notification and the server's online
  certificate checks, then enable the allowlisted fresh account/products
- test via separate signed build with explicit native flag (never normal CI)
- reconcile sandbox summary with actual in-game wardrobe and pass UI using
  isolated saves; verify expiry, renewals, cancellation, ticket redemption and
  restoration with real iPhone and server notifications
- handle refunds of redeemed tickets (current draft preserves already exchanged
  sandbox items and deducts future ticket balance), refund reversals, Apple
  notifications without account token, subscription expiry extensions/grace
  period, account recovery/linking, and transaction update listeners before live
  billing; current draft fails closed for unsupported receipt state
- full provider-neutral ownership and cross-provider pass coordination remain a
  separate reviewed task; do not merge sandbox entitlements into production.


### Development deployment update (2026-12-29 JST)
This supersedes the earlier access/deployment and root-configuration status.
- Development only: project nzwlwmeqlpbqkkadvuua, migration
  20261228190839_giftale_ios_apple_sandbox_pilot applied, function
  giftale-ios-apple-sandbox v2 active; GIFTALE_APPLE_SANDBOX_ENABLED=YES.
  Apple Root CA G3 is pinned from Apple's official PKI (SHA-256
  63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179).
  Unauthenticated receipt/summary requests fail closed.
- Five pilot product rows and zero enabled products/accounts/transactions.
  SQL fixtures ran within a rollback transaction before and after migration:
  idempotent purchase, account ownership, mismatched quantity, refund,
  refund-before-purchase, permanent theme, subscription renewal/tickets and
  idempotent redemption. No fixture account or transaction was retained.
  SQL functions are not executable by anon/authenticated roles.
- The separate sandbox build uses a new local save/recovery namespace and
  development auth. Sandbox-only shop summaries supply the in-game entitlements;
  normal builds keep billing disabled and retain their existing save namespace.
  No production migration, secret, payment, or save was changed.
- Mac: from a fresh clone of ios-release-prep, cd ios-app and run
  GIFTALE_BUILD_NUMBER=1.13.2 bash scripts/prepare-apple-sandbox.sh --xcode
  (replace 1.13.2 with a confirmed unused higher build number).
  Archive only for Internal
  TestFlight, with a unique higher build number. Do NOT submit this sandbox
  binary for review. Use a fresh sandbox account; send its displayed test account
  ID for explicit allowlisting. Register/check the five product records in App
  Store Connect, then enable only the verified products for this pilot. Actual
  Apple-signed receipts, real iPhone purchase/restore/renewal, and Xcode build
  are not yet verified. This is not a production billing implementation.
- Keep the production Web/Stripe project and existing saves unchanged. A
  production iOS release requires a separately reviewed production configuration,
  production entitlement/recovery integration, actual device testing, complete
  App Store Connect metadata and App Review approval.

### Apple product ID and sandbox upload update (2026-12-29 JST)
App Store Connect rejects hyphens in product IDs. Preserve game SKU, map
one-time Apple IDs by replacing hyphens with underscores; subscription unchanged.
The catalogue remains one-to-one (279 unique IDs), only registered items may
be enabled. Development-only migration 20261228192617 applied after a rollback
fixture run; no accounts, intents or transactions were present and products
remain disabled. Edge function v4 uses the updated ID check. No production write.
Abyss (Apple ID 6853280709, games.giftale.app.item.theme_abyss) is now a draft
non-consumable at JPY 500 with Japanese localization, not submitted for review.
Mac script requires an explicit unused build number and checks generated and
copied manifests plus the two Xcode target configurations before opening Xcode.
The new sandbox account is visible in Shop > Apple決済テスト; it must be
allowlisted before purchases are enabled. A signed device build is still required.

### App Store Connect pilot records (2026-12-29 JST)
Four one-time pilot products saved as Prepare for Submission, Japan-only
availability, Japanese localization and configured base price:
- star-held, games.giftale.app.item.star_held, Apple 6853283339, JPY100 consumable
- set-star, games.giftale.app.item.set_star, Apple 6853284488, JPY500 consumable
- theme-abyss, games.giftale.app.item.theme_abyss, Apple 6853280709, JPY500 non-consumable
- theme-stars, games.giftale.app.item.theme_stars, Apple 6853285778, JPY500 non-consumable
Giftale Pass subscription already created (6852924067). Review screenshots
remain outstanding; 275 non-pilot one-time products remain unregistered.
Sandbox App Store Server Notification URL configured to
https://nzwlwmeqlpbqkkadvuua.supabase.co/functions/v1/giftale-ios-apple-sandbox.
Production URL left unset; no App Review submission or production deployment.
TestFlight 1.13.1 was already Testing (upload Dec 29 00:11 shown in ASC), so
use an unused build number such as 1.13.2 or higher for the new sandbox build.

## 2026-12-31 JST: Web Chapter 6 parity (internal only)

- The deployed Web build `b1eea89510265273` is reconstructed from the
  deployed candidate commit `5a787eb88c42326c958648ff1726ede5eb19a916`,
  not from the older main branch. Includes raid tiers, live sparring UI,
  current home onboarding, notices and Chapter 6 training (6-1–6-3).
- Chapter 6 uses the same story progression, cloud-first country assignment,
  real party and training engine, and waiting screen after qualification.
  The training frame is bundled locally with a network-denying CSP; the
  existing native safe-area, workshop and Apple sandbox changes remain.
- Only the development cloud is enabled in TestFlight, with the existing
  separate save namespace. Stripe, Google and production connections remain
  disabled; no production deployment or migration is part of this update.
- Validate on Mac: from a fresh checkout of ios-release-prep, use
  `GIFTALE_BUILD_NUMBER=<unused higher number> bash scripts/prepare-apple-sandbox.sh --xcode`
  inside ios-app for the internal sandbox testing build. For ordinary internal
  testing use the existing prepare-testflight.sh with --xcode, and set an unused
  higher Xcode build number. The optional local-only browser smoke test
  `node tests/chapter6-browser.cjs` requires Playwright and Chromium plus the
  offline bundle from npm run prepareIOS; all outbound requests are blocked.
- Still required: real iPhone chapter 6 training, cloud save/reload, StoreKit
  sandbox purchase/restore, account transition/production billing configuration
  and App Review. No public release from this internal sandbox build.

## 2027-01-02 JST: native account pilot (separate iOS branch, NOT activated)

Branch `giftale-ios-account-20270102` is based on `ios-release-prep` at
`d3aac14`. The neighboring territory-campaign-v2 work is not included; reconcile
that independently reviewed work before the next submission. No Web code, main,
production database, Stripe, existing save namespace or Apple receipt/grant
endpoint was changed. The opt-in native account feature is **disabled** in normal
TestFlight and offline builds. The Apple Sandbox purchase coordinator remains
the existing receipt/grant/finish path.

- Native Apple credential uses a random nonce with SHA-256, the actual Apple
  sign-in sheet, and a pinned opt-in Supabase SDK for ID-token identity linking.
  Google uses ASWebAuthenticationSession with a fixed development callback and
  PKCE, not an embedded browser or implicit OAuth tokens.
- Linking requires a flushed and archived source adventure. Switching verifies a
  separate destination session and save, then requires confirmation; the
  existing revision/ownership and rollback checks remain. A lost session may
  recover only the same owner/character in this pilot. No account unlink,
  automatic transfer/rebind, account deletion or production recovery is enabled.
- When a pristine new player begins, Game Center is attempted silently;
  a sign-in request, decline or unavailable network falls back to guest.
  A proof from the native OS is **not** treated as a Giftale login without a
  verified server-issued session. The Game Center server prototype includes
  exact app ID, Apple key URL allowlist, certificate fingerprint, signature,
  recent timestamp, replay protection, scoped subject hash and unique bindings.
  A proof is required for every resume. The pilot refuses previously aliased or
  rebound Auth users and will not change an existing anonymous account's email
  or transfer its data. Such an existing guest must link Apple or Google first
  before adding Game Center. Fresh Game Center-first accounts can use a
  dedicated internal non-deliverable broker email; test actual GoTrue
  createUser/generateLink/verifyOtp behavior on a disposable account before
  enabling. The service generates the one-time link without sending email.
- In the opt-in pilot the first purchase checks for a verified durable account
  with a matching active save. Game Center-first, Apple, and Google all qualify.
  A guest is directed to account protection, not to mandatory Google login.
  Existing standard Sandbox behavior is unchanged.

Local QA:
```sh
cd ios-app
npm ci --no-audit --no-fund
npm run test:ios
GIFTALE_IOS_TESTFLIGHT=1 GIFTALE_IOS_APPLE_SANDBOX=YES GIFTALE_IOS_NATIVE_ACCOUNTS=YES npm run test:ios
```

Before enabling in development:
1. Obtain device GameKit proof via native app logs restricted to safe certificate
   metadata (never export proof/token or account data). Independently verify
   the current Game Center certificate and signing authority; configure its
   confirmed SHA-256 fingerprint(s) in `GIFTALE_GAMECENTER_CERT_SHA256`
   and a stable, randomly generated server secret (32+ bytes) in
   `GIFTALE_GAMECENTER_SUBJECT_SECRET`. Rotate certificates deliberately;
   production must validate the trusted signing chain and certificate rotations
   rather than rely on pilot pins. No key or secret belongs in Git.
2. Development-only draft `billing/gamecenter-auth-schema.draft.sql` tested
   transactionally and rolled back on giftale-dev. Create a CLI-generated
   migration, review grants/cleanup and account deletion, and deploy the
   Game Center function to **nzwlwmeqlpbqkkadvuua** only. Keep
   `GIFTALE_GAMECENTER_DEV_ENABLED` unset until actual iPhone proof plus
   broker authentication, replay, restore, duplicate, account switch, expired
   credential and purchase tests pass. Do not set the production project URL
   or change existing broker/Web login bindings.
3. In the development Supabase Authentication > Sign In / Providers, enable
   Apple (native app bundle ID `games.giftale.app`), Google if needed, and
   manual identity linking. Add the exact redirect
   `games.giftale.app://oauth/finish` to the development redirect allowlist.
   Verify actual provider configuration (no credentials or production settings
   added by this branch).
4. At Apple Developer > Certificates, Identifiers & Profiles > Identifiers >
   `games.giftale.app`, verify Sign in with Apple and enable Game Center;
   regenerate the development provisioning profile if required. On the owner’s
   Mac, use a fresh clone of the branch and an unused higher build number:
   ```sh
   cd ios-app
   GIFTALE_IOS_NATIVE_ACCOUNTS=YES GIFTALE_BUILD_NUMBER=<unused-number> bash scripts/prepare-apple-sandbox.sh --xcode
   ```
   Archive for **TestFlight Internal Only** after unsigned Xcode QA. No App Review,
   public release, real Apple purchase, or production database deployment.
5. Verify real sign-in and cancellation, new/returning Game Center login,
   restoration after deleting/reinstalling app, existing guest link with ID
   unchanged, Apple private relay, existing Google data (dev fixture only),
   expired session, switched GC user, offline launch, concurrent login,
   restoring ticket consumables and subscription state. Complete in-app account
   deletion (including revocation of Apple credentials, Game Center binding and
   server records as applicable) and production entitlement reconciliation
   before real purchase activation.

### 2027-01-02 JST: diagnostic-only deployment and device QA preparation

- Confirmed the development project's public Auth settings: Google is enabled;
  Apple is disabled. Manual linking and redirect allowlist are not exposed by the
  public settings response. Do not change the production Auth configuration.
- Deployed only the separate Game Center diagnostic Edge Function, v1, in
  `nzwlwmeqlpbqkkadvuua`. It has a compile-time `PROOF_AUTH_RELEASED=false`
  interlock in addition to the environment and secret checks. No migration,
  secrets, token issuance or user data changes were made. Verified remotely:
  GET returns 200 `{"available":false}`, unauthenticated POST returns
  503 `gamecenter_disabled`, and a disallowed browser origin returns 403.
- The app now checks that server readiness flag before trying GameKit on
  first launch. It immediately falls back to anonymous sign-in when the endpoint
  is disabled or inaccessible (2-second network deadline). The internal
  account dialog has a Game Center connection test to request the native proof
  and display ONLY the allowlisted public Apple certificate URL and current
  server readiness, never the player identifier, signature, salt, or token.
  A device tester can share that publicly retrievable URL for independent
  certificate verification. No raw proof or credentials should be shared.
- Switched native account CI to macos-26-intel to reduce hosted-runner wait,
  and added an unsigned physical iPhone build with the real bundle ID and
  native account entitlements. No upload or secret access is in this workflow.
  Local regression: 41/41 standard and 41/41 native-account sandbox, plus 5/5
  TestFlight config tests; physical compilation and device login remain pending.
- Owner actions before a signed test build: verify Sign in with Apple and
  enable Game Center for the existing App ID `games.giftale.app` in the Apple
  Developer Identifiers page (profile regeneration may be required); enable Apple
  in the dev Supabase Auth provider settings with Client IDs `games.giftale.app`
  (native ID-token flow, not web OAuth), enable manual linking and append
  `games.giftale.app://oauth/finish` to the existing redirect list. Don't remove
  other entries, touch Google, or share secrets. The account deletion feature
  and production billing/auth still require their own review.

### 2027-01-02 JST: internal TestFlight upload preparation

The owner requested a new internal TestFlight build. Development public Auth
settings now confirm Apple and Google enabled. The previous native QA succeeded
on both iOS Simulator and physical-iPhone unsigned build (run 53296413107).
The current build still targets the isolated development cloud and Sandbox
StoreKit only; Game Center server login is diagnostic-only and disabled.
The user reported configuring capabilities; signed provisioning, manual linking
and real device login still require verification. The neighboring unfinished
territory-campaign-v2 changes are intentionally not merged into this auth pilot.

The new separate workflow's upload job requires all unsigned checks to succeed,
the exact isolated branch, a push with commit message
`testflight: upload native accounts internal build`, and the protected GitHub
environment `giftale-ios-native-testflight`. Use the branch restriction for
`giftale-ios-account-20270102` only. Secrets (temporary App Store Connect team
API Key ID, Issuer ID, p8 contents) go directly in that environment as
`GIFT_ASC_KEY_ID`, `GIFT_ASC_ISSUER_ID`, `GIFT_ASC_PRIVATE_KEY`, never in source,
chat, shell history or logs. Use the least privilege sufficient for the existing
distribution signing configuration; do not escalate to Admin automatically.
Team API keys are not per-app scoped. Revoke the temporary key and delete the
environment secrets after delivery. Prior keys were revoked; do not assume
credentials remain usable. The upload job validates both generated and built
development assets, callback URL, version/bundle, and the archive's actual Apple
and Game Center signing entitlements before allowing internal-only export.
No production or external testing, review, or public release is triggered.

Mac alternative: a fresh clone of the isolated branch, inside ios-app, run
`GIFTALE_IOS_NATIVE_ACCOUNTS=YES GIFTALE_BUILD_NUMBER=2.1.1 bash scripts/prepare-apple-sandbox.sh --xcode`
(use 2.1.1 only if unused in App Store Connect, otherwise increment).
Select the owner's development team, archive and use TestFlight Internal Only.
