# heka · 圣诞贺卡

一个纯静态的单页圣诞贺卡：**信封 → 拆信 → 3D 圣诞树生长 → 弹出贺卡**，附带「自己做一张」的制作端，生成的祝福全部编码在链接 `#d=` 里，不需要任何后端。

- 线上地址：https://heka.pages.dev （Cloudflare Pages 自动部署）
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

## 部署（Cloudflare Pages）

Workers & Pages → Create → Pages → Connect to Git → 选本仓库，配置：

| 项 | 值 |
| --- | --- |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | 18 以上（默认即可） |

之后每次 push 到 `main`，Cloudflare 自动构建并发布；PR 会生成预览链接。

## 分享链接格式

`https://<域名>/#d=<base64url(JSON)>`，JSON 字段：

- `v` 数据版本，`s` 树色 `gold|white|blue`
- `f` 发件人，`t` 收件人（各 ≤12 字）
- `m` 祝福（≤120 字，最多 8 行，一行一句）

制作端入口：页面加 `#create`。
