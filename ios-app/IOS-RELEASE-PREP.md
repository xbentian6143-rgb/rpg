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
in the store. Read the current server catalog again before generating product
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
