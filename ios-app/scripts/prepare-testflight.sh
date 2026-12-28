#!/bin/bash
# Prepare a local iPhone-only development-only cloud build for internal TestFlight. No API writes.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -n "${CF_PAGES:-}" || -n "${CF_PAGES_BRANCH:-}" ]]; then
  echo 'Never prepare TestFlight from a Web deployment.' >&2
  exit 1
fi
if [[ "${GIFTALE_IOS_APPLE_SANDBOX:-}" == YES ]]; then
  echo "Apple Sandbox requires a separate reviewed local build; normal TestFlight is billing-disabled." >&2; exit 1
fi
if grep -q GIFTALE_ENABLE_STOREKIT_SANDBOX ios/App/App.xcodeproj/project.pbxproj; then
  echo "Use a clean checkout for a normal build; Sandbox native flag detected." >&2; exit 1
fi
export GIFTALE_IOS_TESTFLIGHT=1
bash scripts/prepare-mac.sh
# Check the generated asset bundle BEFORE any signing or API access.
node --test tests/ios-current.test.cjs tests/apple-purchases.test.mjs tests/apple-catalog.test.mjs tests/apple-sandbox.test.mjs tests/testflight-config.test.cjs
# For Xcode Organizer: these are generated local changes; never commit them.
if [[ "${1:-}" == "--xcode" ]]; then
  /usr/bin/sed -i '' \
    -e 's/PRODUCT_BUNDLE_IDENTIFIER = games.giftale.ios.releasepreview;/PRODUCT_BUNDLE_IDENTIFIER = games.giftale.app;/' \
    -e 's/GIFTALE_DISPLAY_NAME = "Giftale Preview";/GIFTALE_DISPLAY_NAME = "Giftale Test";/' \
    -e 's/MARKETING_VERSION = 0.1.0;/MARKETING_VERSION = 1.0;/' \
    -e 's/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Automatic; DEVELOPMENT_TEAM = P3M83S532P;/' \
    ios/App/App.xcodeproj/project.pbxproj
  open ios/App/App.xcodeproj
fi
