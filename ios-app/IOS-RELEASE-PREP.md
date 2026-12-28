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
