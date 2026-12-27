#!/bin/bash
# 一次性辅助：从本机凭据文件设置 GitHub Actions signing secrets（sikenali/msst）
# 用法: bash scripts/set-signing-secrets.sh <cert.p12> <profile.mobileprovision> <release.jks>
#   env: APPLE_CERT_PASSWORD APPLE_TEAM_ID ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_ALIAS ANDROID_KEY_PASSWORD
# 私钥文件（p12/profile/keystore）只在本机读取并 base64 后写入 secret，不进入命令行/对话。
set -euo pipefail
REPO="${REPO:-sikenali/msst}"
P12="${1:?用法: $0 <cert.p12> <profile.mobileprovision> <release.jks>}"
PROFILE="${2:?}"
JKS="${3:?}"
: "${APPLE_CERT_PASSWORD:?}"; : "${APPLE_TEAM_ID:?}"
: "${ANDROID_KEYSTORE_PASSWORD:?}"; : "${ANDROID_KEY_ALIAS:?}"; : "${ANDROID_KEY_PASSWORD:?}"
[ -f "$P12" ] || { echo "缺少 $P12"; exit 1; }
[ -f "$PROFILE" ] || { echo "缺少 $PROFILE"; exit 1; }
[ -f "$JKS" ] || { echo "缺少 $JKS"; exit 1; }

gh secret set APPLE_CERT_P12 --repo "$REPO" --body "$(base64 -w0 "$P12")"
gh secret set APPLE_CERT_PASSWORD --repo "$REPO" --body "$APPLE_CERT_PASSWORD"
gh secret set APPLE_PROVISIONING_PROFILE --repo "$REPO" --body "$(base64 -w0 "$PROFILE")"
gh secret set APPLE_TEAM_ID --repo "$REPO" --body "$APPLE_TEAM_ID"
gh secret set ANDROID_KEYSTORE --repo "$REPO" --body "$(base64 -w0 "$JKS")"
gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$REPO" --body "$ANDROID_KEYSTORE_PASSWORD"
gh secret set ANDROID_KEY_ALIAS --repo "$REPO" --body "$ANDROID_KEY_ALIAS"
gh secret set ANDROID_KEY_PASSWORD --repo "$REPO" --body "$ANDROID_KEY_PASSWORD"
echo "8 个 signing secrets 已设置到 $REPO"
