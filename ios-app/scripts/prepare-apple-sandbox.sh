#!/bin/bash
# Local Mac-only, internal test build. Never a production archive or CI upload.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin && "${1:-}" == "--xcode" ]] || { echo 'Mac only: bash scripts/prepare-apple-sandbox.sh --xcode'; exit 1; }
[[ -z "${CF_PAGES:-}" && -z "${CF_PAGES_BRANCH:-}" ]] || exit 1
project=ios/App/App.xcodeproj/project.pbxproj
git diff --quiet HEAD -- "$project" || { echo 'Use a fresh separate clone/worktree. Xcode project has local edits.'; exit 1; }
export GIFTALE_IOS_TESTFLIGHT=1 GIFTALE_IOS_APPLE_SANDBOX=YES
bash scripts/prepare-mac.sh
node --test tests/ios-current.test.cjs tests/apple-purchases.test.mjs tests/apple-catalog.test.mjs tests/apple-sandbox.test.mjs tests/testflight-config.test.cjs
/usr/bin/sed -i '' \
  -e 's/PRODUCT_BUNDLE_IDENTIFIER = games.giftale.ios.releasepreview;/PRODUCT_BUNDLE_IDENTIFIER = games.giftale.app;/' \
  -e 's/GIFTALE_DISPLAY_NAME = "Giftale Preview";/GIFTALE_DISPLAY_NAME = "Giftale Sandbox";/' \
  -e 's/MARKETING_VERSION = 0.1.0;/MARKETING_VERSION = 1.0;/' \
  -e 's/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Automatic; DEVELOPMENT_TEAM = P3M83S532P;/' \
  -e 's/SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;/SWIFT_ACTIVE_COMPILATION_CONDITIONS = "DEBUG GIFTALE_ENABLE_STOREKIT_SANDBOX";/' \
  -e 's/SWIFT_ACTIVE_COMPILATION_CONDITIONS = "";/SWIFT_ACTIVE_COMPILATION_CONDITIONS = GIFTALE_ENABLE_STOREKIT_SANDBOX;/' \
  "$project"
grep -q GIFTALE_ENABLE_STOREKIT_SANDBOX "$project"
echo 'Internal TestFlight only. This build uses a new isolated development save. Never submit to App Review.'
open ios/App/App.xcodeproj
