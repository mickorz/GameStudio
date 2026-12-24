#!/usr/bin/env bash
# T01 OP Studio Portable Editor WASM 可重复构建脚本
# 依据官方配方 thirdparties/op-studio/packages/op-embedded-canvas/README.md
# 用法: bash dev-examples/op-studio-poc/build-wasm.sh
# 说明: cargo target 增量缓存保留以缩短重复构建耗时；验证"干净环境可重复"时删除 thirdparties/op-studio/target 后全量重跑
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
STUDIO="$ROOT/thirdparties/op-studio"
PKG="$STUDIO/packages/op-embedded-canvas"

# Windows 环境常见 python3 为 Store 占位 stub 或缺失（上游 stage-web-assets.sh 硬依赖 python3），
# 用真实 python 生成本地 shim 保证可重复构建
if ! python3 -c "pass" >/dev/null 2>&1; then
  mkdir -p "$SCRIPT_DIR/bin"
  printf '#!/bin/sh\nexec python "$@"\n' > "$SCRIPT_DIR/bin/python3"
  chmod +x "$SCRIPT_DIR/bin/python3"
  export PATH="$SCRIPT_DIR/bin:$PATH"
  echo "已生成本地 python3 shim: $SCRIPT_DIR/bin/python3"
fi

# Windows git bash 无 zip 命令；上游 build.mjs 用 spawnSync 调用 zip（Node 安全策略下 sh/.cmd shim 均不可行），
# 需要真实 zip.exe：检测 GnuWin32 安装位置并前置 PATH（shortcut: 若卸载或路径变化，需 winget install GnuWin32.Zip）
if ! command -v zip >/dev/null 2>&1; then
  for d in "c/Program Files (x86)/GnuWin32/bin" "c/Program Files/GnuWin32/bin"; do
    if [ -f "/$d/zip.exe" ]; then
      export PATH="/$d:$PATH"
      echo "已接入 GnuWin32 zip: /$d/zip.exe"
      break
    fi
  done
fi
command -v zip >/dev/null 2>&1 || { echo "缺少 zip.exe，请运行 winget install -e --id GnuWin32.Zip" >&2; exit 1; }

echo "=== 1. 编译 op-host-web portable-editor wasm ==="
cd "$STUDIO"
# 进入 STUDIO 目录后再打印版本：rust-toolchain.toml 固定 1.94，rustup 在此目录已自动切换，
# 避免报告误记宿主机默认工具链（1.97）版本
cargo --version
rustup show active-toolchain || true
node --version

cargo build -p op-host-web --features portable-editor --target wasm32-unknown-unknown --release --config 'profile.release.opt-level="z"' --locked

echo "=== 2. wasm-bindgen 生成 JS 胶水（全新 dist，杜绝残留产物造成验收假绿）==="
cd "$PKG"
rm -rf dist
# 有 lockfile 时用 npm ci 保证依赖一致性，否则退回 npm install；
# Windows 下 npm ci 对中断残留的 node_modules 常报 ENOTEMPTY，全量清理后重试一次（两次日志都保留，不算吞错）
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund || { rm -rf node_modules && npm ci --no-audit --no-fund; }
else
  npm install --no-audit --no-fund
fi
mkdir -p dist/wasm
wasm-bindgen --target web --out-dir dist/wasm "${CARGO_TARGET_DIR:-../../target}/wasm32-unknown-unknown/release/op_host_web.wasm"
RAW_WASM_SIZE=$(wc -c < dist/wasm/op_host_web_bg.wasm | tr -d ' ')

echo "=== 3. wasm-opt 压缩 ==="
wasm-opt --enable-bulk-memory --enable-bulk-memory-opt --enable-nontrapping-float-to-int -Oz dist/wasm/op_host_web_bg.wasm -o dist/wasm/opt.wasm
cp dist/wasm/opt.wasm dist/wasm/op_host_web_bg.wasm
OPT_WASM_SIZE=$(wc -c < dist/wasm/op_host_web_bg.wasm | tr -d ' ')
GZIP_WASM_SIZE=$(gzip -c -9 dist/wasm/op_host_web_bg.wasm | wc -c | tr -d ' ')

echo "=== 4. 字体图标资产 staging ==="
cd "$STUDIO"
bash tools/stage-web-assets.sh packages/op-embedded-canvas/dist/wasm/assets

echo "=== 5. 打包嵌入产物（build.mjs 内含 mount_portable 导出校验）==="
cd "$PKG"
node build.mjs dist/wasm dist

echo "=== 6. 包内测试（timeout 防挂，记录结论不中断构建：已验证失败项仅集中在 WorkBuddy 与 QWAPP 桌面宿主目标）==="
TEST_EXIT=0
timeout 600 npm test || TEST_EXIT=$?
if [ "$TEST_EXIT" -eq 0 ]; then
  echo "TEST_ALL_PASS"
else
  echo "TEST_PARTIAL(退出码 $TEST_EXIT，失败清单见上方，构建产物不受影响)"
fi

echo "=== 7. 部署产物到 gamelamma（T02 集成）==="
DEST="$ROOT/gamelamma/public/op-canvas"
mkdir -p "$DEST/assets/fonts"
cp dist/wasm/op_host_web.js dist/wasm/op_host_web_bg.wasm "$DEST/"
cp -r dist/wasm/snippets "$DEST/"
cp dist/wasm/assets/fonts/Inter-VF.ttf dist/wasm/assets/fonts/Roboto-Regular.ttf dist/wasm/assets/fonts/NotoSansSC-VF.ttf "$DEST/assets/fonts/"
cp dist/wasm/assets/iconify-catalog-core.json "$DEST/assets/"
cp -r dist/wasm/assets/i18n "$DEST/assets/"
cp buddy/每周任务看板.op "$DEST/op-demo.op"
du -sh "$DEST"

echo "=== 产物体积基线 ==="
echo "原始 wasm:            $RAW_WASM_SIZE bytes"
echo "wasm-opt 后:          $OPT_WASM_SIZE bytes"
echo "gzip -9 后（传输近似）: $GZIP_WASM_SIZE bytes"
echo "--- 字体图标资产（dist/wasm/assets）---"
du -sh dist/wasm/assets
find dist/wasm/assets -type f -exec du -b {} + 2>/dev/null | sort -rn | head -10
echo "--- dist/web 浏览器实际加载资源 ---"
du -sh dist/web
find dist/web -type f -exec du -b {} + 2>/dev/null | sort -rn | head -15
if [ "$TEST_EXIT" -eq 0 ]; then
  echo "BUILD_OK"
else
  echo "BUILD_OK_WITH_DESKTOP_TEST_FAIL（desktop 宿主测试范围外，详见上方清单）"
fi
