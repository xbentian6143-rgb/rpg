#!/bin/bash
# Local Mac-only, internal test build. Never a production archive or CI upload.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin && "${1:-}" == "--xcode" ]] || { echo 'Mac only: bash scripts/prepare-apple-sandbox.sh --xcode'; exit 1; }
build="${GIFTALE_BUILD_NUMBER:-}"
[[ "$build" =~ ^[1-9][0-9]{0,3}(\.[0-9]{1,2}){0,2}$ ]] || {
  echo 'Set an unused, higher build number: GIFTALE_BUILD_NUMBER=1.13.2 bash scripts/prepare-apple-sandbox.sh --xcode' >&2
  exit 1
}
[[ -z "${CF_PAGES:-}" && -z "${CF_PAGES_BRANCH:-}" ]] || exit 1
project=ios/App/App.xcodeproj/project.pbxproj
git diff --quiet HEAD -- "$project" || { echo 'Use a fresh separate clone/worktree. Xcode project has local edits.'; exit 1; }
export GIFTALE_IOS_TESTFLIGHT=1 GIFTALE_IOS_APPLE_SANDBOX=YES
bash scripts/prepare-mac.sh
# Validate BOTH generated and copied assets before changing signing settings.
for manifest in www-ios/mobile-build.json ios/App/App/public/mobile-build.json; do
  node -e 'const b=require("./"+process.argv[1]); if(b.cloud!==true||b.cloudProject!=="nzwlwmeqlpbqkkadvuua"||b.environment!=="development-ios-cloud"||b.billing!==false||b.appleSandbox!==true||b.sourceRelease!=="c11a0ecd0ef61a29")throw Error("Unexpected sandbox build")' "$manifest"
done
node --test tests/ios-current.test.cjs tests/apple-purchases.test.mjs tests/apple-catalog.test.mjs tests/apple-sandbox.test.mjs tests/testflight-config.test.cjs
/usr/bin/sed -i '' \
  -e 's/PRODUCT_BUNDLE_IDENTIFIER = games.giftale.ios.releasepreview;/PRODUCT_BUNDLE_IDENTIFIER = games.giftale.app;/' \
  -e 's/GIFTALE_DISPLAY_NAME = "Giftale Preview";/GIFTALE_DISPLAY_NAME = "Giftale Sandbox";/' \
  -e 's/MARKETING_VERSION = 0.1.0;/MARKETING_VERSION = 1.0;/' \
  -e "s/CURRENT_PROJECT_VERSION = 1;/CURRENT_PROJECT_VERSION = $build;/" \
  -e 's/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Automatic; DEVELOPMENT_TEAM = P3M83S532P;/' \
  -e 's/SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;/SWIFT_ACTIVE_COMPILATION_CONDITIONS = "DEBUG GIFTALE_ENABLE_STOREKIT_SANDBOX";/' \
  -e 's/SWIFT_ACTIVE_COMPILATION_CONDITIONS = "";/SWIFT_ACTIVE_COMPILATION_CONDITIONS = GIFTALE_ENABLE_STOREKIT_SANDBOX;/' \
  "$project"
# Assert both App target configurations are configured; project-wide defaults do
# not substitute for the actual target's bundle ID or compiler flag.
node - "$project" "$build" <<'NODE'
const fs=require('node:fs');
const [project,build]=process.argv.slice(2);
const s=fs.readFileSync(project,'utf8');
const configs=[...s.matchAll(/buildSettings = \{([\s\S]*?)\};/g)].map(x=>x[1]).filter(x=>x.includes('PRODUCT_BUNDLE_IDENTIFIER = games.giftale.app;'));
if(configs.length!==2||configs.some(c=>!c.includes('CURRENT_PROJECT_VERSION = '+build+';')||!c.includes('GIFTALE_ENABLE_STOREKIT_SANDBOX')||!c.includes('MARKETING_VERSION = 1.0;')||!c.includes('GIFTALE_DISPLAY_NAME = "Giftale Sandbox";')))throw Error('Incomplete Sandbox target configuration');
NODE
echo "Prepared Giftale Sandbox 1.0 ($build)."
echo 'Internal TestFlight only. This build uses a new isolated development save. Never submit to App Review.'
open ios/App/App.xcodeproj
