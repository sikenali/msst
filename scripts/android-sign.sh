#!/bin/bash
# 从 GitHub Secrets 写出 key.properties + keystore（供 gradle assembleRelease 签名）
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_KEYSTORE:?}"; : "${ANDROID_KEYSTORE_PASSWORD:?}"
: "${ANDROID_KEY_ALIAS:?}"; : "${ANDROID_KEY_PASSWORD:?}"
mkdir -p android
echo "$ANDROID_KEYSTORE" | base64 -d > android/msst-release.keystore
cat > android/key.properties <<EOF
storeFile=../msst-release.keystore
storePassword=$ANDROID_KEYSTORE_PASSWORD
keyAlias=$ANDROID_KEY_ALIAS
keyPassword=$ANDROID_KEY_PASSWORD
EOF
echo "android signing config written"
