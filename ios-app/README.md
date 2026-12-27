# Giftale iPhone – isolated preview

This branch is an iPhone-only development sandbox, not a release of giftale.games.
It packages the existing **isolated redesign** in `../auto-learning` (not the current live Web release) using Capacitor 8.7.2. Do not merge this branch into main or deploy it to production. The preview has its own bundle ID `games.giftale.ios.preview`, local WebKit storage, no live sync, no Apple/Google auth, no analytics or real purchases. Preview progress cannot be transferred to live accounts. Never point its WebView at giftale.games or enable Stripe in the iOS app.

## One-time Mac preparation
1. Install Xcode 26 or later, launch it once, accept its license/install components. Install Node.js 22+ (if absent; https://nodejs.org).
2. In Terminal, clone the branch into a new directory:
   ```sh
   git clone --branch ios-app-preview --single-branch https://github.com/xbentian6143-rgb/rpg.git Giftale-iOS
   cd Giftale-iOS/ios-app
   bash scripts/prepare-mac.sh
   open ios/App/App.xcodeproj
   ```
3. Select App target > Signing & Capabilities > Automatically manage signing > select your Apple Developer Team. Keep the preview Bundle Identifier separate; don't use another app's ID.
4. Select an iPhone simulator or a connected iPhone, then click Run. Test title, awakening, battle, pause/resume, home and screen bounds. Relaunch and confirm the preview's save persists; no network requests should reach production.
5. If the device test is good, set up Xcode Cloud from Product > Xcode Cloud > Create Workflow (or the Report navigator). Create/select a separate **Giftale Preview** app record using the preview ID; use internal TestFlight only. Restrict the workflow to branch `ios-app-preview` and manual start before enabling triggers. The shared App scheme includes Archive. The executable `ios/App/ci_scripts/ci_post_clone.sh` installs locked dependencies and stages assets for cloud builds. No signing secrets belong in this public repository.

## Release gate (not implemented by this preview)
- Reconcile with current live Web feature set; maintain one shared game source.
- Develop and test Apple login, existing Google-linked account restoration, logout/switch/cancel, multi-device save conflict isolation, backup/restore, network failures.
- Implement verified StoreKit purchases and restoration with server-side idempotence, Apple server notifications, entitlement reconciliation, refunds and subscription expiry; keep existing Stripe Web behavior unchanged.
- Use only development Supabase and sandbox IAP until reviewed and tested. Production changes require explicit authorization and a reviewed migration and release plan.
- Separate preview and release bundle IDs and data; never treat locally granted preview rewards as real entitlement.
- Verify App Store requirements, privacy/age rating, review account, screenshots, app icon, signing, real device tests. Public distribution is not authorized by this branch.
