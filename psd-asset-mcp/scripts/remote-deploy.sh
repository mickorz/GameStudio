#!/usr/bin/env bash
# Kition MCP 方案一键远程部署与测试（192.168.10.30）
# 前置：已配置 SSH 免密登录（ssh-copy-id root@192.168.10.30）
# 远程只需要 Node.js 20+，引擎 @kition/photo-linux 由 kition 自动下载
set -euo pipefail

HOST="192.168.10.30"
USER="root"
REMOTE_DIR="/opt/psd-test"
LOCAL_POC="E:/WorkProjects/GameStudio/psd-asset-mcp/poc-kition"
LOCAL_PSD_SRC="E:/WorkProjects/GameStudio/PsdEditorTest/poc"
LOCAL_OUTPUT="E:/WorkProjects/GameStudio/psd-asset-mcp/test-output"

echo "== [1/5] 检查 SSH 连通性"
ssh -o BatchMode=yes -o ConnectTimeout=5 "$USER@$HOST" "echo ok" \
  || { echo "SSH 免密未配置，先执行: ssh-copy-id $USER@$HOST"; exit 1; }

echo "== [2/5] 上传测试素材与脚本"
ssh "$USER@$HOST" "mkdir -p $REMOTE_DIR/assets $REMOTE_DIR/scripts"
scp "$LOCAL_PSD_SRC"/photoshop-compound-text.psd "$LOCAL_PSD_SRC"/photoshop-text-point-anchors.psd "$USER@$HOST:$REMOTE_DIR/assets/"
scp "$LOCAL_POC"/test-full.js "$LOCAL_POC"/layers.js "$USER@$HOST:$REMOTE_DIR/scripts/"

echo "== [3/5] 远程检查 Node 并安装 Kition photo kit（npmmirror 加速）"
ssh "$USER@$HOST" "bash -s" <<'EOF'
node --version || { echo "远程缺少 Node.js 20+，需先安装"; exit 1; }
npm config set registry https://registry.npmmirror.com
export KITION_NPM_REGISTRY=https://registry.npmmirror.com
cd /opt/psd-test
npx -y @kition/cli kit install photo
EOF

echo "== [4/5] 远程执行完整链路测试（inspect -> 改文字 -> 导出PNG）"
ssh "$USER@$HOST" "bash -s" <<EOF
export KITION_NPM_REGISTRY=https://registry.npmmirror.com
cd $REMOTE_DIR
node scripts/layers.js && node scripts/test-full.js
EOF

echo "== [5/5] 回传测试产物到本地"
mkdir -p "$LOCAL_OUTPUT"
scp "$USER@$HOST:$REMOTE_DIR/assets/out-full.png" "$LOCAL_OUTPUT/linux-out-full.png" 2>/dev/null || true
echo "== 完成。产物在 $LOCAL_OUTPUT/"
