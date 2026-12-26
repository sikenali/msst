#!/bin/bash
# 从 GitHub Secrets 构建并导出 ad-hoc IPA（Capacitor 9 / SPM / Xcode 27）
set -euo pipefail
cd "$(dirname "$0")/../ios/App"
: "${APPLE_CERT_P12:?}"; : "${APPLE_CERT_PASSWORD:?}"
: "${APPLE_PROVISIONING_PROFILE:?}"; : "${APPLE_TEAM_ID:?}"
: "${VERSION:?}"

TMP="$RUNNER_TEMP"; PROFILE="$TMP/msst.mobileprovision"; P12="$TMP/cert.p12"
KEYCHAIN="$TMP/build.keychain"; KEYCHAIN_PASS="ci"

echo "$APPLE_PROVISIONING_PROFILE" | base64 -d > "$PROFILE"
echo "$APPLE_CERT_P12" | base64 -d > "$P12"
mkdir -p "$HOME/Library/MobileDevice/Provisioning Profiles"
cp "$PROFILE" "$HOME/Library/MobileDevice/Provisioning Profiles/"

security create-keychain -p "$KEYCHAIN_PASS" "$KEYCHAIN"
security set-keychain-settings -lut 21600 "$KEYCHAIN"
security unlock-keychain -p "$KEYCHAIN_PASS" "$KEYCHAIN"
security import "$P12" -k "$KEYCHAIN" -P "$APPLE_CERT_PASSWORD" -T /usr/bin/codesign
security list-keychain -d user -s "$KEYCHAIN"

PROFILE_NAME=$(security cms -D -i "$PROFILE" | plutil -extract Name raw -)
cat > "$TMP/exportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>ad-hoc</string>
<key>teamID</key><string>$APPLE_TEAM_ID</string>
<key>signingStyle</key><string>manual</string>
<key>provisioningProfiles</key>
<dict><key>cloud.lazycat.app.msst</key><string>$PROFILE_NAME</string></dict>
</dict></plist>
PLIST

xcodebuild -version
if [ -d App.xcworkspace ]; then PROJ=(-workspace App.xcworkspace); else PROJ=(-project App.xcodeproj); fi
xcodebuild "${PROJ[@]}" -scheme App -configuration Release \
  -archivePath "$TMP/App.xcarchive" archive \
  CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM="$APPLE_TEAM_ID"
xcodebuild -exportArchive -archivePath "$TMP/App.xcarchive" \
  -exportPath "$TMP/export" -exportOptionsPlist "$TMP/exportOptions.plist"
mv "$TMP/export"/*.ipa "$TMP/msst-v${VERSION#v}.ipa"
echo "IPA: $TMP/msst-v${VERSION#v}.ipa"
