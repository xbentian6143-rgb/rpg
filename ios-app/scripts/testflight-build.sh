#!/bin/bash
# Build or upload exclusively to internal TestFlight. No store submission.
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-verify}"
build="${GIFTALE_BUILD_NUMBER:-1}"
[[ "$build" =~ ^[1-9][0-9]{0,3}(\.[0-9]{1,2}){0,2}$ ]] || { echo 'Invalid build number' >&2; exit 1; }
[[ "$mode" == verify || "$mode" == upload ]] || exit 1
project=ios/App/App.xcodeproj
bundle=games.giftale.app
team=P3M83S532P
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
args=(-project "$project" -scheme App -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$work/derived" PRODUCT_BUNDLE_IDENTIFIER="$bundle" DEVELOPMENT_TEAM="$team" 'GIFTALE_DISPLAY_NAME=Giftale Test' MARKETING_VERSION=1.0 CURRENT_PROJECT_VERSION="$build" SWIFT_ACTIVE_COMPILATION_CONDITIONS= CODE_SIGN_STYLE=Automatic TARGETED_DEVICE_FAMILY=1)
check_manifest() {
  node -e 'const b=require(process.argv[1]); if(b.cloud!==true||b.cloudProject!=="nzwlwmeqlpbqkkadvuua"||b.environment!=="development-ios-cloud"||b.billing!==false||b.appleSandbox===true||b.sourceRelease!=="ee07902182754571")throw Error("Unexpected test build")' "$1"
}
# Validate prepared development-only assets before launching an expensive Xcode build.
check_manifest "$PWD/www-ios/mobile-build.json"
check_app() {
  local app="$1"
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")" == "$bundle" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Info.plist")" == 1.0 ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$app/Info.plist")" == "$build" ]]
  [[ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleDisplayName' "$app/Info.plist")" == "Giftale Test" ]]
  check_manifest "$app/public/mobile-build.json"
}
if [[ "$mode" == verify ]]; then
  xcodebuild "${args[@]}" CODE_SIGNING_ALLOWED=NO build
  check_app "$work/derived/Build/Products/Release-iphoneos/App.app"
  echo 'Unsigned iPhone device build validated; this is not installable yet.'
  exit 0
fi
# No key is created or read in verify mode. Upload requires explicit authorization.
[[ "${GIFTALE_AUTHORIZE_INTERNAL_UPLOAD:-}" == YES ]] || { echo 'Upload not authorized'; exit 1; }
: "${GIFT_ASC_KEY_ID:?Missing Key ID}" "${GIFT_ASC_ISSUER_ID:?Missing Issuer ID}" "${GIFT_ASC_PRIVATE_KEY:?Missing private key}"
# Fail closed if this Xcode cannot restrict uploaded builds to internal testing.
xcodebuild -help > "$work/xcode-help" 2>&1 || true
grep -q 'testFlightInternalTestingOnly' "$work/xcode-help" || { echo 'Xcode does not advertise an internal-only export option; stop.'; exit 1; }
umask 077
printf '%s\n' "$GIFT_ASC_PRIVATE_KEY" > "$work/AuthKey_$GIFT_ASC_KEY_ID.p8"
unset GIFT_ASC_PRIVATE_KEY
auth=(-allowProvisioningUpdates -authenticationKeyPath "$work/AuthKey_$GIFT_ASC_KEY_ID.p8" -authenticationKeyID "$GIFT_ASC_KEY_ID" -authenticationKeyIssuerID "$GIFT_ASC_ISSUER_ID")
xcodebuild "${args[@]}" "${auth[@]}" -archivePath "$work/Giftale.xcarchive" archive
check_app "$work/Giftale.xcarchive/Products/Applications/App.app"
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
echo 'Internal TestFlight upload completed; verify processing in App Store Connect.'
