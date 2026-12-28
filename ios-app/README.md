# Giftale mobile — isolated device preview

This branch (`mobile-app-preview`) extends the previous `ios-app-preview` with Android.
Both platforms package the same **isolated redesign** source in `../auto-learning` via
Capacitor 8.7.2. This is **not** the current live release and cannot be submitted as the
public game. Do not merge or deploy this branch to giftale.games. The existing iPhone
preview identifier is unchanged. Android has a separate preview ID. No live sync,
Apple/Google login, analytics, or real purchase is enabled. Preview progress cannot be
transferred to live accounts.

| Build | Identifier | Purchase/Cloud |
| --- | --- | --- |
| iPhone preview | games.giftale.ios.preview | disabled |
| Android preview | games.giftale.android.preview | disabled |
| Existing Web | giftale.games | entirely unchanged |

## Cloud builds (no signing)
The branch-only [GitHub Actions workflow](../.github/workflows/mobile-preview.yml)
tests the offline packaging boundary, builds the Android debug APK, and attempts an
unsigned iOS simulator build. It never publishes to either store. The APK is a test
build signed with a temporary debug key, not a Google Play distribution artifact.
See the workflow run before downloading. Test devices should not use live accounts.

## Local Android build
1. Install Node 22+, JDK 21, Android Studio and Android SDK Platform 36/Build Tools 36.
2. Clone the isolated branch, then install and synchronize:
   ```sh
   git clone --branch mobile-app-preview --single-branch https://github.com/xbentian6143-rgb/rpg.git Giftale-Mobile
   cd Giftale-Mobile/ios-app
   npm ci --no-audit --no-fund
   npm test
   npm run android:debug
   ```
3. Android debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
   Or open the `android` directory in Android Studio and Run on a device or emulator.
   Verify title, awakening, battle, home, safe-area layout, audio, pause/resume, and
   local save persistence across app relaunch. Confirm no production network calls.
4. Do not upload the preview identifier or debug APK to the public Play Store.

## Local iPhone build
1. Install Xcode 26 or later, launch it once, accept its license/install components.
   Install Node.js 22+ if absent.
2. In the same clone:
   ```sh
   cd ios-app
   bash scripts/prepare-mac.sh
   open ios/App/App.xcodeproj
   ```
3. Select App target > Signing & Capabilities > Automatically manage signing >
   select your Apple Developer Team. Keep the preview Bundle Identifier separate.
4. Select an iPhone simulator or connected iPhone, then Run. Perform the same offline
   checks as Android.
5. For optional internal TestFlight: create/select a separate **Giftale Preview**
   record using the preview ID, and use an Xcode Cloud workflow restricted to
   `mobile-app-preview`; use manual start until ready. The shared App scheme
   includes Archive. The executable post-clone script installs locked dependencies
   and stages the assets for cloud builds. No signing secrets belong in Git.

## Release gates
See [MOBILE-RELEASE.md](MOBILE-RELEASE.md) for cross-platform authentication, store
billing, server verification and release safety. Do not move the preview branch
into develop/main; port only reviewed mobile build infrastructure to the canonical
source after the live release source is reconciled. No production change is
authorized in this branch.
