#!/bin/bash
# 从 GitHub Secrets 构建并导出 IPA（Capacitor 9 / SPM / Xcode 27）
# 有 APPLE_CERT_P12 → ad-hoc 签名分发；无 → 未签名 (unsigned) 测试包（仅验证构建）
set -euo pipefail
cd "$(dirname "$0")/../ios/App"
: "${VERSION:?}"

TMP="$RUNNER_TEMP"
if [ -d App.xcworkspace ]; then PROJ=(-workspace App.xcworkspace); else PROJ=(-project App.xcodeproj); fi

if [ -n "${APPLE_CERT_P12:-}" ]; then
  : "${APPLE_CERT_PASSWORD:?}"; : "${APPLE_PROVISIONING_PROFILE:?}"; : "${APPLE_TEAM_ID:?}"
  PROFILE="$TMP/msst.mobileprovision"; P12="$TMP/cert.p12"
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

  xcodebuild "${PROJ[@]}" -scheme App -configuration Release \
    -archivePath "$TMP/App.xcarchive" archive \
    CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM="$APPLE_TEAM_ID"
  xcodebuild -exportArchive -archivePath "$TMP/App.xcarchive" \
    -exportPath "$TMP/export" -exportOptionsPlist "$TMP/exportOptions.plist"
  mv "$TMP/export"/*.ipa "$TMP/msst-v${VERSION#v}-arm64-adhoc.ipa"
else
  echo "::warning::APPLE_CERT_P12 未配置 → 构建未签名 (unsigned) IPA（测试用，不可安装到真机）"
  xcodebuild "${PROJ[@]}" -scheme App -configuration Release \
    -archivePath "$TMP/App.xcarchive" archive \
    CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO
  mkdir -p "$TMP/Payload"
  cp -R "$TMP/App.xcarchive/Products/Applications/"*.app "$TMP/Payload/"
  (cd "$TMP" && zip -rq "msst-v${VERSION#v}-arm64-unsigned.ipa" Payload)
fi
echo "IPA: $TMP/msst-v${VERSION#v}-arm64-*.ipa"
