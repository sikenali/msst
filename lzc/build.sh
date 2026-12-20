#!/bin/sh
set -e

# 脚本所在目录（lzc/）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# 项目根目录
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# 版本号：优先使用 LPK_VERSION 环境变量（自动剥离 v 前缀），其次从 git tag 提取，最后回退 0.0.0
LPK_TAG="${LPK_VERSION:-}"
LPK_TAG="${LPK_TAG#v}"
VERSION="${LPK_TAG:-$(cd "$PROJECT_ROOT" && git describe --tags --abbrev=0 2>/dev/null | sed 's/^v//' || true)}"
VERSION="${VERSION:-0.0.0}"
echo "Building version: $VERSION"

# 动态写入 package.yml
cat > "$SCRIPT_DIR/package.yml" <<PKGEOF
package: cloud.lazycat.app.msst
version: ${VERSION}
name: 妙手神透
description: 自托管彩票选号分析工具，支持双色球/大乐透，含走势分析、杀号选号、3D 图阵秘术
author: msst
license: MIT
homepage: https://github.com/msst/msst
min_os_version: 1.5.0
unsupported_platforms:
  - ios
locales:
  zh-CN:
    name: 妙手神透
    description: 自托管彩票选号分析工具，支持双色球/大乐透
  en:
    name: MSST
    description: Self-hosted lottery analysis tool for SSQ / DLT
permissions:
  required:
    - net.internet
PKGEOF

# 清理旧产物
rm -rf "$SCRIPT_DIR/_lpk_content"
mkdir -p "$SCRIPT_DIR/_lpk_content/frontend"

# 构建前端（Vite SPA）
echo "Building frontend..."
(
  cd "$PROJECT_ROOT" && npm run build
)
if [ ! -f "$PROJECT_ROOT/dist/index.html" ]; then
  echo "ERROR: frontend build failed, dist/index.html missing"
  exit 1
fi

# 复制前端产物
cp -a "$PROJECT_ROOT/dist/." "$SCRIPT_DIR/_lpk_content/frontend/"

# 写入版本文件（供前端"关于"页动态读取）
echo "{\"version\":\"${VERSION}\"}" > "$SCRIPT_DIR/_lpk_content/frontend/version.json"

echo "Done. content ready at $SCRIPT_DIR/_lpk_content"
