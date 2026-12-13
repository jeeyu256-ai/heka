# heka · 圣诞贺卡

一个纯静态的单页圣诞贺卡：**信封 → 拆信 → 3D 圣诞树生长 → 弹出贺卡**，附带「自己做一张」的制作端，生成的祝福全部编码在链接 `#d=` 里，不需要任何后端。

- 线上地址：https://heka.jeeyuu.workers.dev （Cloudflare Workers 静态资源 + Git 自动部署）
- 技术栈：原生 HTML/CSS/JS + Three.js 0.160（本地 vendor，不依赖公网 CDN）

## 目录结构

```
src/page.html   页面源文件（单文件自包含：样式、3D、数据层、制作端）
build.mjs       构建脚本：本地化 three / qrcode，下载背景音乐，输出 dist/
package.json    依赖与构建命令
_headers        Cloudflare Pages 缓存策略
```

## 本地开发

```bash
npm install
npm run build      # 产出 dist/
npx serve dist     # 或 python3 -m http.server -d dist 8080
```

需要 http 服务打开（ES module 不支持 file:// 直接访问）。

## 部署（Cloudflare Workers 静态资源）

Workers 和 Pages → 创建应用程序 → 来自 Git 仓库 → 选 `heka`，配置：

| 项 | 值 |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Node version | 18 以上（默认即可） |

`build.mjs` 生成 `dist/`，`wrangler.jsonc` 把 `dist/` 作为静态资源上传，`_headers` 在静态资源里同样生效。
之后每次 push 到 `main` 自动构建发布；PR 生成预览版本。手动部署：`npm run build && npx wrangler deploy`。

## 分享链接格式

`https://<域名>/#d=<base64url(JSON)>`，JSON 字段：

- `v` 数据版本，`s` 树色 `gold|white|blue`
- `f` 发件人，`t` 收件人（各 ≤12 字）
- `m` 祝福（≤120 字，最多 8 行，一行一句）

制作端入口：页面加 `#create`，需要邀请码（默认 `HEKA-2026`，改 `src/page.html` 里的 `ACCESS_CODE`）。
链接带 `?k=邀请码` 可免输入直接进制作端。

## 单文件版

`heka-single.html`：three / addons / 二维码库全部内联，666KB，只有一个 HTML，双击可开，适合传 Surge 或任何静态托管。`npm run build` 时会一并输出到 `dist/heka-single.html`。

## 自动发布到 Surge

推送到 `main` 后由 GitHub Actions 自动构建并发布（`.github/workflows/surge.yml`）。

一次性配置，仓库 Settings → Secrets and variables → Actions 添加：

| Secret | 值 |
| --- | --- |
| `SURGE_TOKEN` | 本机执行 `npx surge token` 得到 |
| `SURGE_DOMAIN` | 例如 `xxx.surge.sh` |
| `SURGE_LOGIN` | 可选，Surge 账号邮箱 |

两个必填项缺失时流程自动跳过，不影响其他构建。

本机一键链路（构建 → 推 GB → 发 Surge）：

```bash
cp .env.example .env.local   # 填 SURGE_DOMAIN / SURGE_TOKEN
./deploy.sh "改了什么"
```

