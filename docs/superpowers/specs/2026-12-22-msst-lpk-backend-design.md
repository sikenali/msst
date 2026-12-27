# 设计：msst 懒猫 LPK 接入后端 `/api`

日期：2026-12-22
状态：待批准（方案 A 已由用户选定）

## 意图与 why

msst 的懒猫 LPK 之前只打包了纯前端 SPA（`file://` 路由，由平台 lzcinit 在容器内 `:80` 托管）。
前端调用 `/api/ssq|dlt|picks` 需要 Express 后端（`server/server.js`），但 LPK 未打包后端，
导致这些接口在懒猫上 404。同时健康检查此前误指向 `:3000`（已改为 `:80` 修复 app 健康）。

本次目标：把后端打进 LPK，使 `/api/*` 在懒猫上可用，并让健康检查指向真实后端。

## 目标 / 非目标 / 反目标

- 目标：
  - LPK 内含可运行的 Express 后端（监听 `/api/*`）。
  - `/api/ssq|dlt|picks|health|refresh` 在懒猫上返回数据（file-first 静态数据源）。
  - 健康检查指向后端健康端点，app 保持 healthy。
- 非目标：
  - 不重写后端；复用现有 `server/server.js` 及其行为。
  - 不改变前端构建与数据源优先级。
  - 不新增/更改业务逻辑（`/api/refresh` 的 live 抓取保持不变）。
- 反目标（失败标准）：
  - 应用再次进入 unhealthy / 容器错误状态。
  - `/api/*` 仍 404 或启动即崩溃。
  - 后端依赖在容器里 `ERR_MODULE_NOT_FOUND` / 缺库。

## 约束（来自调查）

- 懒猫容器镜像 `registry.lazycat.cloud/lzc/lzcapp:3.20.3-2` 是 **Alpine 3.20.3 (musl)**，
  **没有 node / npm / npx**，只有 python3 + wget + sh（已实测：`/usr/bin/node` not found）。
- glibc 版 node 跑不起来；必须用官方 **musl** node 构建，且它仍动态链接
  `libstdc++.so.6` / `libgcc_s.so.1`，容器里没有，需随包打入并 `LD_LIBRARY_PATH` 指过去
  （沿用 lzeditor 已验证做法）。
- 容器里只有 `gzip`/`zcat`，没有 xz/xz/lzma → 运行时压缩包必须用 **.gz**。
- `/lzcapp/pkg` 是只读挂载；持久数据放 `/lzcapp/var/...`。
- 容器无公网 apt/apk 源（`net.internet` 仅指业务抓取），运行时依赖必须随包自带。
- 前端调用 `/api/*`（相对路径），后端需以原样路径 `/api/...` 响应（参考 lzmail/lzcontr 的
  `/api/` 前缀不剥离）。
- 后端主数据源是静态文件：`server/server.js` 读 `path.join(__dirname,'..','data')`；
  在 LPK 里 server 位于 `/lzcapp/pkg/content/backend/`，故数据须位于
  `/lzcapp/pkg/content/data/`。

## 方案（用户选定 A）

### A（选定）：打包 musl Node 运行时（lzeditor 已验证模式）
- `node.gz`：官方 `node-v24.22.0-linux-x64-musl` 的 node 二进制，sha256 校验，gzip 压缩。
- `lib/libstdc++.so.6` + `lib/libgcc_s.so.1`（Alpine apk 提取）。
- `backend/`：`server.js` + `node_modules`（express/axios/cheerio/cors 传递依赖闭包）。
- `data/`：`ssq.json`、`dlt.json`、`picks.json`、`manifest.json`。
- `scripts/start.sh`：首启把 `node.gz` 幂等解压到 `/lzcapp/var/runtime/<sha256>node`，
  `LD_LIBRARY_PATH` 指向 `backend/lib`，前台 `exec node server.js`。
- manifest：新增路由 `- /api/=exec://3001,/lzcapp/pkg/content/scripts/start.sh`；
  env `PORT: "3001"`；健康检查 `test_url: http://127.0.0.1:3001/api/health`。

### B（弃）：bun `--compile` 自包含二进制 —— 本机 bun 产物为 glibc 动态链接，容器为 musl，
跑不起来；需 musl 版 bun，且 cheerio/axios 未验证，风险高。

### C（弃）：前端 `VITE_API_BASE_URL` 指向外部 Vercel —— 依赖外部服务，非完全自托管。

## 关键实现点（how 已定）

1. 扩展 `lzc/build.sh`：
   - 保留现有 frontend 构建 / version.json / package.yml 逻辑。
   - 新增 backend 打包：下载+校验 musl node、提取 libs、复制 server.js、
     生成依赖闭包 `node_modules`（递归解析传递依赖，剔 `@types/*`）、复制 `data/`。
   - 生成 `scripts/start.sh`（含 sha256 幂等解压 + LD_LIBRARY_PATH + exec node）。
2. 修改 `lzc/lzc-manifest.yml`：新增 `/api/` exec 路由、`PORT: "3001"`、
   `health_check.test_url` → `http://127.0.0.1:3001/api/health`。
   （保留 `/:80` 的 `file://` 前端路由与 lzcinit 静态服务。）
3. 前端无需改动（`VITE_API_BASE_URL` 默认 `/api` 即命中后端路由）。

## 留给实施者

- 依赖闭包脚本与 lzeditor 一致：从 `server/node_modules` 递归解析
  `["express","axios","cheerio","cors"]` 及其传递依赖，复制进 `_lpk_content/backend/node_modules`。
- `start.sh` 幂等性：解压目标路径含 sha256 前缀，避免重复解压。
- 端口一致性：exec 路由端口 = `PORT` = server 实际监听端口（`process.env.PORT || 3001`）。
- 验证：打包后本地用容器内 node 冒烟（可选）；部署后 curl `/api/health`、`/api/ssq` 应 200。
