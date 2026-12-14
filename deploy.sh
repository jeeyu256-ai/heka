#!/usr/bin/env bash
# 一条命令走完整链路：构建 → 推 GitHub → 发布 Surge
# 用法：
#   ./deploy.sh              # 用默认提交信息
#   ./deploy.sh "改了什么"    # 自定义提交信息
#
# 首次使用：复制 .env.example 为 .env.local，填 SURGE_DOMAIN（SURGE_TOKEN 可选）

set -euo pipefail
cd "$(dirname "$0")"

if [ -f .env.local ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env.local
  set +a
fi

MSG="${1:-chore: 更新贺卡}"
SURGE_DOMAIN="${SURGE_DOMAIN:-heka.surge.sh}"

echo "==> 构建"
npm run build

echo "==> 提交"
git add -A
if git diff --cached --quiet; then
  echo "没有改动，跳过提交"
else
  git commit -m "$MSG"
fi

echo "==> 推送 GitHub"
git push origin main

if [ -z "$SURGE_DOMAIN" ]; then
  echo "!! 未配置 SURGE_DOMAIN，跳过 Surge 发布（GitHub 已同步）"
  exit 0
fi

echo "==> 发布 Surge: $SURGE_DOMAIN"
if [ -n "${SURGE_TOKEN:-}" ]; then
  npx --yes surge ./dist "$SURGE_DOMAIN" --token "$SURGE_TOKEN"
else
  npx --yes surge ./dist "$SURGE_DOMAIN"
fi

echo "==> 完成"
