# 妙手神透 (MSST)

融合传统五行八卦与现代算法的智能彩票号码生成器，支持双色球与大乐透。

线上地址：https://lottery.10012049.xyz

## 技术栈

- **前端框架**：Vue 3 (Composition API) + TypeScript
- **构建工具**：Vite 8
- **路由**：Vue Router
- **样式**：Tailwind CSS + PostCSS
- **图标**：Remix Icon
- **移动端封装**：Capacitor 9（LPK / APK / IPA 三端安装包）
- **Web 部署**：Cloudflare Pages Functions（历史数据 + 每日推荐 API）
- **数据源**：500.com（Axios + Cheerio 爬取）

## 功能

- **双玩法**：双色球（SSQ）/ 大乐透（DLT）一键切换
- **规则引擎**：28 条杀号 + 14 条选号 + 11 条定胆 + 7 条过滤 + 5 套矩阵缩水
- **手动选号**：红佛女（选红球）/ 蓝若寺（选蓝球），加权池提升「心仪号码」命中率
- **运势增强**：融合生日、星座、生辰八字、五行八卦生成综合种子
- **结果展示**：八卦旋转动画 + 票据风格卡片
- **分享**：短链接，好友查看原号码并可重新生成
- **移动端体验**：Tab 弹窗交互，PC 响应式两栏布局
- **多端安装包**：LPK / APK（arm64-v8a、armeabi-v7a）/ IPA（arm64）

## 规则引擎架构

流水线式处理，数据逐阶段经过：

```
历史开奖 → 杀号(28) → 选号(14) → 定胆(11) → 过滤(7) → 矩阵(5) → 最终号码
```

## 快速开始

```bash
npm install          # 安装依赖
npm run dev          # 前端开发服务器 :5173
npm run dev:full     # 前端 + Express 后端 (:5173 + :3001)
npm run build        # 生产构建
npm run test         # 运行测试
```

## 部署

### Web（Cloudflare Pages）

推送到 GitHub main 分支触发 GitHub Actions，自动构建并部署到 Cloudflare Pages；`functions/api/[type].ts`（Pages Function）提供 `/api/*` 端点（历史数据 + 每日推荐）。

| 端点 | 说明 |
|------|------|
| `/api/ssq` | 双色球开奖数据 |
| `/api/dlt` | 大乐透开奖数据 |
| `/api/picks` | 每日推荐号码 |

### 移动端安装包（LPK / APK / IPA）

CI 由 GitHub Actions 构建并发布到 GitHub Releases：

```bash
git tag v1.0.1 && git push origin v1.0.1
```

tag `v*` 触发构建，产物命名规则：

- **LPK**：`cloud.lazycat.app.msst-v{版本}.lpk`
- **APK**：`msst-v{版本}-{ABI}-{类型}.apk`（ABI：`arm64-v8a` / `armeabi-v7a`；类型：`debug` / `release`）
- **IPA**：`msst-v{版本}-arm64-{类型}.ipa`（类型：`unsigned` / `adhoc`）

> 签名凭据通过 GitHub Secrets 提供（`ANDROID_KEYSTORE*` / `APPLE_CERT_P12*` 等）；未配置时构建 debug / unsigned 包用于测试。

## 许可证

MIT

---

**⚠️ 免责声明**：本项目仅供学习和娱乐使用，彩票有风险，投注需谨慎。
