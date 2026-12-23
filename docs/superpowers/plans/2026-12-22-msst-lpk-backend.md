# msst 懒猫 LPK 接入后端 `/api` 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 msst 的 Express 后端（`server/server.js`）打进懒猫 LPK，使 `/api/*` 可用且 app 保持 healthy。

**Architecture:** 沿用 lzeditor 已验证模式——LPK 内打包 musl node（`node.gz`）+ `libstdc++/libgcc_s` + `server/` + `server/node_modules` 依赖闭包 + `data/`；`scripts/start.sh` 幂等解压 node 到 `/lzcapp/var/runtime`、设 `LD_LIBRARY_PATH`、前台 `exec node server.js`；manifest 新增 `/api/` exec 路由，健康检查指向后端 `:3001/api/health`。前端静态仍由 lzcinit 在 `:80` 托管。

**Tech Stack:** Node 24 (musl)、Express 4、axios、cheerio、cors、Vite（前端，不变）、lzc-cli 打包。

**Spec:** `docs/superpowers/specs/2026-12-22-msst-lpk-backend-design.md`

## Global Constraints

- 容器 `registry.lazycat.cloud/lzc/lzcapp:3.20.3-2` 为 Alpine 3.20.3 (musl)，无 node/npm/npx → 必须用 **musl** node。
- node 必须用 `.gz` 压缩（容器只有 gzip/zcat，无 xz/lzma）。
- musl node 需 `libstdc++.so.6` + `libgcc_s.so.1`，用 `LD_LIBRARY_PATH` 指向包内 `backend/lib/`。
- `/lzcapp/pkg` 只读；持久运行时解压到 `/lzcapp/var/runtime`。
- 端口一致性：exec 路由端口 = `PORT` env = `server.js` 监听端口（`process.env.PORT || 3001`）。
- 后端读 `path.join(__dirname,'..','data')` → 数据放 `/lzcapp/pkg/content/data/`。
- 版本：node v24.22.0 musl，sha256 `a8d2897df6cd50beb83b34f958b2ca32628389225b41841f2b157d83d317a867`；libstdc++-14.2.0-r6.apk sha `939f7c99898f3e8154207a17f4acbe8bc40437e1bb1b43f5525620ca9e452a2e`；libgcc-14.2.0-r6.apk sha `04f3467bc967e705221a843fe4d3de5850db826e571686e0c0ed453d38cb5c59`（Alpine v3.22 main x86_64）。
- 前端无需改动（`VITE_API_BASE_URL` 默认 `/api`）。

## Review Focus

- 后端依赖缺失：`require('express')` 等若闭包不全，容器启动即 `ERR_MODULE_NOT_FOUND` → Task 1 校验 `backend/node_modules/express/package.json` 存在且可被 node 解析。
- node 解压失败/库缺失：首启 start.sh 解压后 node 无法启动（缺 libstdc++/libgcc_s）→ Task 1 校验 libs 存在 + Task 3 实机 curl 验证。
- 端口不一致：exec 路由/PORT/server 实际监听不一致 → health check 连不上 → Task 2 三处保持一致 + Task 3 实机验证。
- 路径错位：server.js 在 `backend/` 而数据不在 `content/data/` → `/api/ssq` 返回空/兜底 live → Task 1 校验 `_lpk_content/data/ssq.json` 存在。
- 健康检查误指向静态端口 → app 不健康 → Task 2 test_url 指向 `:3001` + Task 3 实机确认 healthy。

---

### Task 1: 扩展 `lzc/build.sh` 打包后端

**Files:**
- Modify: `lzc/build.sh`（在 frontend 构建之前插入后端打包段）

**Interfaces:**
- Consumes: `server/server.js`、`server/node_modules`（express/axios/cheerio/cors 闭包）、`data/{ssq,dlt,picks,manifest}.json`、musl node 官方包。
- Produces: `_lpk_content/backend/{server.js,package.json,node_modules/...,node.gz,node.gz.sha256,lib/{libstdc++.so.6,libgcc_s.so.1}}`、`_lpk_content/data/*.json`、`_lpk_content/scripts/start.sh`（可执行）。

- [ ] **Step 1: 在 build.sh 中 frontend 构建段前加入后端打包段**

复用 lzeditor 的已验证逻辑：
1. `mkdir -p _lpk_content/backend/lib _lpk_content/scripts`
2. 下载+sha256 校验 musl node（`node-v24.22.0-linux-x64-musl`），解出 `bin/node`，`gzip -9` → `backend/node.gz`，写 `backend/node.gz.sha256`（下载缓存到 `_runtime_cache/`，命中跳过）。
3. 从 Alpine apk 提取 `libstdc++.so.6` / `libgcc_s.so.1` → `backend/lib/`。
4. 复制 `server/server.js`、`server/package.json` → `backend/`。
5. 依赖闭包：node 脚本从 `server/node_modules` 递归解析 `["express","axios","cheerio","cors"]` 传递依赖（剔 `@types/*`），复制到 `backend/node_modules/`。
6. 复制 `data/{ssq.json,dlt.json,picks.json,manifest.json}` → `_lpk_content/data/`。
7. 生成可执行 `scripts/start.sh`：`cd /lzcapp/pkg/content/backend`；`NODE="$(dirname "$0")/.."` 解压 node.gz 到 `/lzcapp/var/runtime/<sha256 前缀>node`（已存在则跳过）；`export LD_LIBRARY_PATH=/lzcapp/pkg/content/backend/lib`；`exec "$NODE" server.js`。

- [ ] **Step 2: 运行 build.sh 并校验产物**

Run: `cd /home/jingle/opc/msst && LPK_VERSION=0.9.0 bash lzc/build.sh`
Expected:
- `lzc/_lpk_content/backend/server.js` 存在
- `lzc/_lpk_content/backend/node_modules/express/package.json` 存在
- `lzc/_lpk_content/backend/node.gz` 存在且 `wc -c` > 30MB
- `lzc/_lpk_content/backend/lib/libstdc++.so.6` 与 `libgcc_s.so.1` 存在
- `lzc/_lpk_content/data/ssq.json`、`dlt.json`、`picks.json`、`manifest.json` 存在
- `lzc/_lpk_content/scripts/start.sh` 存在且 `-x` 可执行

---

### Task 2: 更新 `lzc/lzc-manifest.yml`

**Files:**
- Modify: `lzc/lzc-manifest.yml`

**Interfaces:**
- Consumes: Task 1 产物路径；端口 3001。
- Produces: 部署 manifest（路由/环境/健康检查）。

- [ ] **Step 1: 加后端路由、PORT 环境变量、改健康检查**

```yaml
routes:
  - /api/=exec://3001,/lzcapp/pkg/content/scripts/start.sh
  - /=file:///lzcapp/pkg/content/frontend
environment:
  PORT: "3001"
  TZ: Asia/Shanghai
  NODE_ENV: production
health_check:
  test_url: http://127.0.0.1:3001/api/health
  start_period: 40s
  timeout: 10s
```
（保留 `FRONTEND_PORT` 或按需清理；保留 `/` 的 `file://` 前端路由与 lzcinit 静态服务。）

- [ ] **Step 2: lint 校验 manifest**

Run: `cd /home/jingle/opc/msst/lzc && lzc-cli project lint`
Expected: 无致命错误（manifest 兼容性通过）。

---

### Task 3: 打包、安装、实机验证

**Files:**
- 无源码改动（仅产物）。

**Interfaces:**
- Consumes: Task 1+2 产物。
- Produces: 部署并验证 `/api`。

- [ ] **Step 1: 重新打包 LPK**

Run: `cd /home/jingle/opc/msst/lzc && LPK_VERSION=0.9.0 lzc-cli project release -o cloud.lazycat.app.msst-v0.9.0.lpk`
Expected: 生成 `cloud.lazycat.app.msst-v0.9.0.lpk`；`lzc-cli lpk info` 显示 version 0.9.0。

- [ ] **Step 2: 安装到默认盒子**

Run: `cd /home/jingle/opc/msst/lzc && lzc-cli lpk install cloud.lazycat.app.msst-v0.9.0.lpk`
Expected: "安装成功"。

- [ ] **Step 3: 实机验证 `/api` 与健康**

Run（盒子 `100.64.0.1`，等待 ~50s 后）:
```bash
# 在 app 命名空间内：backend 进程监听 3001、/api/health 返回 200、/api/ssq 返回数据
ps aux | grep 'lzcapp/pkg/content' | grep -v grep   # 或 curl
curl -sS -m 8 http://127.0.0.1:3001/api/health      # 期望 HTTP 200 {"success":true,...}
curl -sS -m 8 http://127.0.0.1:3001/api/ssq         # 期望 HTTP 200 + data 数组
# app 状态：journalctl 无 "Health check not successful" / "entered error"
```
Expected: `/api/health` 与 `/api/ssq` 均 200；无健康检查失败日志；app healthy。

- [ ] **Step 4: 提交**

```bash
git add lzc/build.sh lzc/lzc-manifest.yml docs/superpowers/specs/2026-12-22-msst-lpk-backend-design.md
git commit -m "feat(lzc): package Express backend into LPK with musl node runtime"
```
