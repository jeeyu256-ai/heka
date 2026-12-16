// 构建脚本：把 src/page.html 打成可直接静态托管的 dist/
// - three / qrcode 从 node_modules 复制到 dist/vendor（不用公网 CDN，国内也能打开）
// - 背景音乐：优先下载到 dist/assets/bgm.mp3，失败则保留原托管地址
// 用法：npm install && npm run build

import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const BGM_REMOTE = 'https://media.doubao.com/space/api/box/stream/download/all_by_mount_point/JWRybDirhoUYYHxXK15cBVDmnmT';

const THREE_BUILD = path.join(root, 'node_modules/three/build/three.module.js');
const THREE_JSM = path.join(root, 'node_modules/three/examples/jsm');
const QRCODE = path.join(root, 'node_modules/qrcode-generator/qrcode.js');

const ADDONS = [
  ['postprocessing', 'EffectComposer'],
  ['postprocessing', 'RenderPass'],
  ['postprocessing', 'UnrealBloomPass'],
  ['postprocessing', 'OutputPass'],
  ['postprocessing', 'Pass'],
  ['postprocessing', 'ShaderPass'],
  ['postprocessing', 'MaskPass'],
  ['shaders', 'CopyShader'],
  ['shaders', 'LuminosityHighPassShader'],
  ['shaders', 'OutputShader'],
  ['geometries', 'RoundedBoxGeometry'],
];

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

/** 递归复制目录 */
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

if (!fs.existsSync(THREE_BUILD)) {
  console.error('缺少 three 依赖，请先执行 npm install');
  process.exit(1);
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

// 1) three
copy(THREE_BUILD, path.join(dist, 'vendor/three/build/three.module.js'));
for (const [dir, name] of ADDONS) {
  copy(path.join(THREE_JSM, dir, `${name}.js`), path.join(dist, `vendor/three/examples/jsm/${dir}/${name}.js`));
}
// RoundedBoxGeometry 只依赖 three 本身，无需附带其它文件

// 2) qrcode
copy(QRCODE, path.join(dist, 'vendor/qrcode.js'));

// 3) 背景音乐（默认）：优先用仓库里自带的 assets/bgm.mp3，没有则下载到 dist/assets/bgm.mp3
let audioSrc = BGM_REMOTE;
try {
  const localBgm = path.join(root, 'assets/bgm.mp3');
  let buf;
  if (fs.existsSync(localBgm)) {
    buf = fs.readFileSync(localBgm);
  } else {
    const res = await fetch(BGM_REMOTE, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    buf = Buffer.from(await res.arrayBuffer());
  }
  if (buf.length < 100 * 1024) throw new Error('文件过小，可能下载失败');
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dist, 'assets/bgm.mp3'), buf);
  audioSrc = './assets/bgm.mp3';
  console.log('背景音乐已就绪：', (buf.length / 1024 / 1024).toFixed(2), 'MB');
} catch (err) {
  console.warn('背景音乐下载失败，回退到远端地址：', err.message);
}

// 3.1) 第二首背景音乐「圣诞结」：仓库 assets/bgm2.mp3 存在才启用
const bgm2Local = path.join(root, 'assets/bgm2.mp3');
const hasBgm2 = fs.existsSync(bgm2Local) && fs.statSync(bgm2Local).size > 50 * 1024;
if (hasBgm2) {
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
  fs.copyFileSync(bgm2Local, path.join(dist, 'assets/bgm2.mp3'));
  console.log('第二首背景音乐：', (fs.statSync(bgm2Local).size / 1024 / 1024).toFixed(2), 'MB');
} else {
  console.warn('未找到 assets/bgm2.mp3，第二首音乐暂不可用');
}
const TRACKS_OLD = 'var TRACKS = { d: REMOTE, j: "__BGM_J__" };';
const TRACKS_LOCAL = hasBgm2
  ? 'var TRACKS = { d: "./assets/bgm.mp3", j: "./assets/bgm2.mp3" };'
  : 'var TRACKS = { d: "./assets/bgm.mp3", j: "__BGM_J__" };';
function wireAudio(page) {
  if (!page.includes(TRACKS_OLD)) console.warn('未匹配到音乐配置行 TRACKS');
  return page.split(TRACKS_OLD).join(TRACKS_LOCAL);
}

// 4) 改写页面
let html = fs.readFileSync(path.join(root, 'src/page.html'), 'utf8');

const swaps = [
  [
    '"three": "https://fastly.jsdelivr.net/npm/three@0.160.0/build/three.module.js"',
    '"three": "./vendor/three/build/three.module.js"',
  ],
  [
    '"three/addons/": "https://fastly.jsdelivr.net/npm/three@0.160.0/examples/jsm/"',
    '"three/addons/": "./vendor/three/examples/jsm/"',
  ],
  [
    '<script src="https://fastly.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"></script>',
    '<script src="./vendor/qrcode.js"></script>',
  ],
];

for (const [from, to] of swaps) {
  if (!html.includes(from)) console.warn('未匹配到片段：', from.slice(0, 60));
  html = html.split(from).join(to);
}

// 音乐地址：默认曲走本地 assets，第二首见 TRACKS_LOCAL
html = wireAudio(html);

// 5) 分模块版（三个 JS 分次请求，方便调试）放 page.html；首页用单文件版
fs.writeFileSync(path.join(dist, 'page.html'), html);

// 5.1) 缓存策略
const headers = fs.readFileSync(path.join(root, '_headers'), 'utf8');
fs.writeFileSync(path.join(dist, '_headers'), headers);

// 6) 单文件版：所有 JS 已内联，一个请求出全部内容
//    首屏用它可以避免弱网下模块链加载慢、3 秒兜底先于 3D 就绪的问题
const single = path.join(root, 'heka-single.html');
if (fs.existsSync(single)) {
  let one = fs.readFileSync(single, 'utf8');
  one = wireAudio(one);
  fs.writeFileSync(path.join(dist, 'index.html'), one);
  fs.writeFileSync(path.join(dist, 'heka-single.html'), one);
  console.log('单文件版已作为首页输出：/index.html');
} else {
  fs.writeFileSync(path.join(dist, 'index.html'), html);
  console.warn('未找到 heka-single.html，首页回退为分模块版');
}

// 7) 三页拆分版：制作页 + 入口页（独立单文件，直接拷进 dist）
for (const name of ['create.html', 'start.html']) {
  const srcPath = path.join(root, 'src', name);
  if (!fs.existsSync(srcPath)) { console.warn('缺少', name); continue; }
  let page = fs.readFileSync(srcPath, 'utf8');
  page = wireAudio(page);
  fs.writeFileSync(path.join(dist, name), page);
  console.log('已输出：/' + name);
}

// 8) 微信分享用的封面图 / 海报 / robots
for (const name of ['share-cover.png', 'share-poster.png', 'robots.txt']) {
  const from = path.join(root, name);
  if (fs.existsSync(from)) fs.copyFileSync(from, path.join(dist, name));
}

console.log('构建完成 →', dist);
