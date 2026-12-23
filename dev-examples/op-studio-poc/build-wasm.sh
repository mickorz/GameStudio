#!/usr/bin/env bash
# T01 OP Studio Portable Editor WASM 可重复构建脚本
# 依据官方配方 thirdparties/op-studio/packages/op-embedded-canvas/README.md
# 用法: bash dev-examples/op-studio-poc/build-wasm.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
STUDIO="$ROOT/thirdparties/op-studio"
PKG="$STUDIO/packages/op-embedded-canvas"

echo "=== 工具链版本 ==="
cargo --version
rustup show active-toolchain 2>/dev/null || true
wasm-bindgen --version
wasm-opt --version
node --version

echo "=== 1. 编译 op-host-web portable-editor wasm ==="
cd "$STUDIO"
# rust-toolchain.toml 固定 1.94，rustup 自动切换
cargo build -p op-host-web --features portable-editor --target wasm32-unknown-unknown --release --config 'profile.release.opt-level="z"' --locked

echo "=== 2. wasm-bindgen 生成 JS 胶水 ==="
cd "$PKG"
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
mkdir -p dist/wasm
wasm-bindgen --target web --out-dir dist/wasm "${CARGO_TARGET_DIR:-../../target}/wasm32-unknown-unknown/release/op_host_web.wasm"

echo "=== 3. wasm-opt 压缩 ==="
wasm-opt --enable-bulk-memory --enable-bulk-memory-opt --enable-nontrapping-float-to-int -Oz dist/wasm/op_host_web_bg.wasm -o dist/wasm/opt.wasm
cp dist/wasm/opt.wasm dist/wasm/op_host_web_bg.wasm

echo "=== 4. 字体图标资产 staging ==="
cd "$STUDIO"
bash tools/stage-web-assets.sh packages/op-embedded-canvas/dist/wasm/assets

echo "=== 5. 打包嵌入产物（build.mjs 内含 mount_portable 导出校验）==="
cd "$PKG"
node build.mjs dist/wasm dist

echo "=== 6. 包内测试 ==="
npm test

echo "=== 产物体积 ==="
ls -la dist/wasm/ | awk '{print $5, $9}'
du -sh dist/wasm/assets 2>/dev/null || true
du -sh dist/web dist/qwen dist/workbuddy 2>/dev/null || true
echo "BUILD_OK"
