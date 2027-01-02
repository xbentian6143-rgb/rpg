#!/bin/bash
# Dedicated native-account Sandbox build. Never submit to App Review.
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-verify}"
[[ "$mode" == verify || "$mode" == upload ]] || exit 1
build="${GIFTALE_BUILD_NUMBER:-}"
[[ "$build" =~ ^[1-9][0-9]{0,3}(\.[0-9]{1,2}){0,2}$ ]] || { echo 'Set a unique build number'; exit 1; }
project=ios/App/App.xcodeproj
bundle=games.giftale.app
team=P3M83S532P
umask 077
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
flags="GIFTALE_ENABLE_NATIVE_ACCOUNTS GIFTALE_ENABLE_STOREKIT_SANDBOX"
entitlements=App/NativeAccounts.entitlements
if [[ "${GIFTALE_IOS_RELEASE_QA:-}" == YES ]]; then
  [[ "$mode" == verify ]] || { echo 'Release QA: Mac manual internal distribution only'; exit 1; }
  flags="$flags GIFTALE_LAUNCH_QA"
  entitlements=App/LaunchAccounts.entitlements
fi
args=(-project "$project" -scheme App -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$work/derived" PRODUCT_BUNDLE_IDENTIFIER="$bundle" DEVELOPMENT_TEAM="$team" 'GIFTALE_DISPLAY_NAME=Giftale Sandbox' MARKETING_VERSION=1.0 CURRENT_PROJECT_VERSION="$build" SWIFT_ACTIVE_COMPILATION_CONDITIONS="$flags" CODE_SIGN_ENTITLEMENTS="$entitlements" CODE_SIGN_STYLE=Automatic TARGETED_DEVICE_FAMILY=1)
check_manifest(){
  node -e 'const b=require(process.argv[1]);if(b.cloud!==true||b.cloudProject!=="nzwlwmeqlpbqkkadvuua"||b.environment!=="development-ios-cloud"||b.billing!==false||b.appleSandbox!==true||b.nativeAccounts!==true||b.sourceRelease!=="ee07902182754571"||!!b.releaseQA!==(process.env.GIFTALE_IOS_RELEASE_QA==="YES"))throw Error("Unexpected native account Sandbox build")' "$1"
}
check_manifest "$PWD/www-ios/mobile-build.json"
check_manifest "$PWD/ios/App/App/public/mobile-build.json"
check_app(){
  local app="$1" info="$1/Info.plist"
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$info")" == "$bundle" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$info")" == 1.0 ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$info")" == "$build" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleDisplayName' "$info")" == "Giftale Sandbox" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleURLTypes:0:CFBundleURLSchemes:0' "$info")" == "$bundle" ]]
  [[ -f "$app/public/native-accounts.js" ]]
  check_manifest "$app/public/mobile-build.json"
}
# In the verify-only mode, no signing credential is needed or read.
if [[ "$mode" == verify ]]; then
  xcodebuild "${args[@]}" CODE_SIGNING_ALLOWED=NO build
  check_app "$work/derived/Build/Products/Release-iphoneos/App.app"
  echo 'Unsigned native account iPhone build verified.'
  exit 0
fi
[[ "${GIFTALE_AUTHORIZE_INTERNAL_UPLOAD:-}" == YES && "${GITHUB_ACTIONS:-}" == true ]] || { echo 'Internal upload not authorized'; exit 1; }
: "${GIFT_ASC_KEY_ID:?Missing Key ID}" "${GIFT_ASC_ISSUER_ID:?Missing Issuer ID}" "${GIFT_ASC_PRIVATE_KEY:?Missing private key}"
[[ "$GIFT_ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ && "$GIFT_ASC_ISSUER_ID" =~ ^[a-fA-F0-9-]{36}$ ]] || { echo 'Invalid API key metadata'; exit 1; }
xcodebuild -help > "$work/xcode-help" 2>&1 || true
grep -q 'testFlightInternalTestingOnly' "$work/xcode-help" || { echo 'Internal-only export not supported; stop.'; exit 1; }
printf '%s\n' "$GIFT_ASC_PRIVATE_KEY" > "$work/AuthKey_$GIFT_ASC_KEY_ID.p8"
unset GIFT_ASC_PRIVATE_KEY
auth=(-allowProvisioningUpdates -authenticationKeyPath "$work/AuthKey_$GIFT_ASC_KEY_ID.p8" -authenticationKeyID "$GIFT_ASC_KEY_ID" -authenticationKeyIssuerID "$GIFT_ASC_ISSUER_ID")
xcodebuild "${args[@]}" "${auth[@]}" -archivePath "$work/Giftale.xcarchive" archive
app="$work/Giftale.xcarchive/Products/Applications/App.app"
check_app "$app"
# Compare the actual signed entitlements, not just desired project settings.
codesign -d --entitlements - "$app" > "$work/entitlements.plist" 2> "$work/codesign.log"
[[ "$(/usr/libexec/PlistBuddy -c 'Print :com.apple.developer.applesignin:0' "$work/entitlements.plist")" == Default ]]
[[ "$(/usr/libexec/PlistBuddy -c 'Print :com.apple.developer.game-center' "$work/entitlements.plist")" == true ]]
[[ "$(/usr/libexec/PlistBuddy -c 'Print :application-identifier' "$work/entitlements.plist")" == "$team.$bundle" ]]
cat > "$work/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>teamID</key><string>$team</string>
<key>signingStyle</key><string>automatic</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>testFlightInternalTestingOnly</key><true/>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$work/Giftale.xcarchive" -exportPath "$work/export" -exportOptionsPlist "$work/ExportOptions.plist" "${auth[@]}"
echo 'Internal TestFlight upload completed; await Apple processing.'
