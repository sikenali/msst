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
author: sikenali
license: MIT
homepage: https://github.com/sikenali/msst
min_os_version: 1.5.0
unsupported_platforms:
  - ios
locales:
  zh-CN:
    name: 妙手神透
    description: 自托管彩票选号分析工具，支持双色球/大乐透
  en:
    name: 妙手神透
    description: Self-hosted lottery analysis tool for SSQ / DLT
permissions:
  required:
    - net.internet
PKGEOF

# 清理旧产物
rm -rf "$SCRIPT_DIR/_lpk_content"
mkdir -p "$SCRIPT_DIR/_lpk_content/frontend"

# ========== 构建后端（musl node + server + 依赖闭包 + data）==========
echo "Building backend (musl node + express deps + data)..."
mkdir -p "$SCRIPT_DIR/_lpk_content/backend/lib" "$SCRIPT_DIR/_lpk_content/scripts" "$SCRIPT_DIR/_lpk_content/data"

# --- 1) musl node 运行时（沿用 lzeditor 已验证做法）---
# lzcapp:3.20.3 是 musl 精简容器（Alpine 系），无 node/npm/npx。必须用官方 musl 构建，
# 且它仍动态链接 libstdc++/libgcc_s，需随包打入 backend/lib/ 并用 LD_LIBRARY_PATH 指过去。
NODE_VERSION="v24.22.0"
NODE_ARTIFACT="node-${NODE_VERSION}-linux-x64-musl.tar.xz"
NODE_SHA256="a8d2897df6cd50beb83b34f958b2ca32628389225b41841f2b157d83d317a867"
ALPINE_REPO="https://dl-cdn.alpinelinux.org/alpine/v3.22/main/x86_64"
LIBSTDCXX_APK="libstdc++-14.2.0-r6.apk"
LIBSTDCXX_SHA="939f7c99898f3e8154207a17f4acbe8bc40437e1bb1b43f5525620ca9e452a2e"
LIBGCC_APK="libgcc-14.2.0-r6.apk"
LIBGCC_SHA="04f3467bc967e705221a843fe4d3de5850db826e571686e0c0ed453d38cb5c59"

CACHE_DIR="$SCRIPT_DIR/_runtime_cache"
STAGE_DIR="$SCRIPT_DIR/_node_stage"
rm -rf "$STAGE_DIR"
mkdir -p "$CACHE_DIR" "$STAGE_DIR"

# 下载并校验；已缓存则跳过
fetch_verify() {
  [ -f "$2" ] && return 0
  echo "Downloading $1 ..."
  curl -fsSL "$1" -o "$2.tmp"
  echo "$3  $2.tmp" | sha256sum -c - >/dev/null || { echo "ERROR: sha256 校验失败: $1"; exit 1; }
  mv "$2.tmp" "$2"
}

fetch_verify "https://nodejs.org/dist/${NODE_VERSION}/${NODE_ARTIFACT}" \
  "$CACHE_DIR/$NODE_ARTIFACT" "$NODE_SHA256"
# GNU tar 对「指定 member + --strip-components」不生效（静默不解出），先解到临时目录再压
NODE_BIN_SRC="$STAGE_DIR/node-${NODE_VERSION}-linux-x64-musl/bin/node"
tar xJf "$CACHE_DIR/$NODE_ARTIFACT" -C "$STAGE_DIR" \
  "node-${NODE_VERSION}-linux-x64-musl/bin/node"

# 只带压缩包，不带解压后的二进制（127MB → 45MB，包体省 82MB）。
# 必须在盒子上带：lzcapp 容器里没有 node/npm，且 apk 源不可达（容器无公网、DNS 不解析外网）。
# 压成 .gz 而不是 .tar.xz：实测容器里只有 gzip/zcat，xz/xzcat/lzma 均未链接，.xz 解不开。
gzip -9 -c "$NODE_BIN_SRC" > "$SCRIPT_DIR/_lpk_content/backend/node.gz"
echo "$(sha256sum "$NODE_BIN_SRC" | cut -d' ' -f1)  node" \
  > "$SCRIPT_DIR/_lpk_content/backend/node.gz.sha256"

# --- 2) libstdc++ / libgcc_s（容器缺，musl node 动态链接依赖）---
mkdir -p "$STAGE_DIR/a1" "$STAGE_DIR/a2"
fetch_verify "$ALPINE_REPO/$LIBSTDCXX_APK" "$CACHE_DIR/$LIBSTDCXX_APK" "$LIBSTDCXX_SHA"
fetch_verify "$ALPINE_REPO/$LIBGCC_APK" "$CACHE_DIR/$LIBGCC_APK" "$LIBGCC_SHA"
tar xzf "$CACHE_DIR/$LIBSTDCXX_APK" -C "$STAGE_DIR/a1" 2>/dev/null
tar xzf "$CACHE_DIR/$LIBGCC_APK" -C "$STAGE_DIR/a2" 2>/dev/null
STD_SO="$(find "$STAGE_DIR/a1" -name 'libstdc++.so.6.*' -type f | head -1)"
GCC_SO="$(find "$STAGE_DIR/a2" -name 'libgcc_s.so.1*' -type f | head -1)"
[ -z "$STD_SO" ] && { echo "ERROR: 未解出 libstdc++"; exit 1; }
[ -z "$GCC_SO" ] && { echo "ERROR: 未解出 libgcc_s"; exit 1; }
cp "$STD_SO" "$SCRIPT_DIR/_lpk_content/backend/lib/libstdc++.so.6"
cp "$GCC_SO" "$SCRIPT_DIR/_lpk_content/backend/lib/libgcc_s.so.1"
chmod 644 "$SCRIPT_DIR/_lpk_content/backend/lib/"*
rm -rf "$STAGE_DIR"
echo "Bundled runtime: node.gz $(du -h "$SCRIPT_DIR/_lpk_content/backend/node.gz" | cut -f1) (解压后 127M), libs $(du -sh "$SCRIPT_DIR/_lpk_content/backend/lib" | cut -f1)"

# --- 3) 后端代码 + 依赖闭包（express/axios/cheerio/cors 及其传递依赖）---
cp "$PROJECT_ROOT/server/server.js" "$SCRIPT_DIR/_lpk_content/backend/"
cp "$PROJECT_ROOT/server/package.json" "$SCRIPT_DIR/_lpk_content/backend/"

BACKEND_NM="$SCRIPT_DIR/_lpk_content/backend/node_modules"
DEPS_LIST="$SCRIPT_DIR/_backend_deps.txt"
node -e '
const fs=require("fs"),path=require("path");
const root=process.argv[1];
const roots=["express","axios","cheerio","cors"];
const seen=new Set(),queue=[...roots];
while(queue.length){
  const n=queue.pop();
  if(seen.has(n)||n.startsWith("@types/")) continue;
  seen.add(n);
  const pj=path.join(root,n,"package.json");
  if(!fs.existsSync(pj)){console.error("missing dependency: "+n);process.exit(1);}
  for(const d of Object.keys(JSON.parse(fs.readFileSync(pj)).dependencies||{})) queue.push(d);
}
fs.writeFileSync(process.argv[2],[...seen].sort().join("\n")+"\n");' \
  "$PROJECT_ROOT/server/node_modules" "$DEPS_LIST"

mkdir -p "$BACKEND_NM/.bin"
while IFS= read -r mod; do
  [ -z "$mod" ] && continue
  mkdir -p "$BACKEND_NM/$(dirname "$mod")"
  cp -a "$PROJECT_ROOT/server/node_modules/$mod" "$BACKEND_NM/$mod"
done < "$DEPS_LIST"
rm -f "$DEPS_LIST"

# --- 4) 数据（后端 file-first 数据源：server.js 读 __dirname/../data）---
for f in ssq.json dlt.json picks.json manifest.json; do
  [ -f "$PROJECT_ROOT/data/$f" ] && cp "$PROJECT_ROOT/data/$f" "$SCRIPT_DIR/_lpk_content/data/"
done

# --- 5) start.sh：幂等解压 node.gz + LD_LIBRARY_PATH + 前台 exec node server.js ---
# lzcinit 通过 exec://3001 直接 exec 本脚本作为 API 进程，前台常驻，stdout/stderr 由
# lzcinit 采集为容器日志。容器里没有 node/npm，包内自带 musl node。
cat > "$SCRIPT_DIR/_lpk_content/scripts/start.sh" << 'STARTSCRIPT'
#!/bin/sh
set -e

cd /lzcapp/pkg/content/backend
mkdir -p /lzcapp/var/runtime

# 幂等：解压目标含 sha256 前缀，已存在则跳过（避免重复解压 127MB）
NODE_SHA="$(awk '{print $1}' /lzcapp/pkg/content/backend/node.gz.sha256)"
NODE_DST="/lzcapp/var/runtime/${NODE_SHA}-node"
if [ ! -x "$NODE_DST" ]; then
  echo "[start] unpacking node.gz -> $NODE_DST"
  gzip -dc /lzcapp/pkg/content/backend/node.gz > "$NODE_DST.tmp"
  chmod +x "$NODE_DST.tmp"
  mv "$NODE_DST.tmp" "$NODE_DST"
fi

export LD_LIBRARY_PATH=/lzcapp/pkg/content/backend/lib
export NODE_ENV="${NODE_ENV:-production}"
exec "$NODE_DST" /lzcapp/pkg/content/backend/server.js
STARTSCRIPT
chmod +x "$SCRIPT_DIR/_lpk_content/scripts/start.sh"

echo "Backend ready."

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
