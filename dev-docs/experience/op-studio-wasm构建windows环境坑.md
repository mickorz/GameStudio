# OP Studio WASM 构建在 Windows 环境的四连坑

日期：2026-12-23
关联：dev-examples/op-studio-poc/build-wasm.sh、dev-docs/design/2026-12-23-op-studio统一设计工作台方案.md（T01）

## 问题现象

按上游官方配方（thirdparties/op-studio/packages/op-embedded-canvas/README.md）在 Windows 11 + git bash 构建 Portable Editor WASM，先后在四个环节失败：

1. cargo 解析依赖失败：`failed to get jian-core ... 系统找不到指定的路径 (os error 3)`
2. 资产 staging 失败：脚本硬性要求 python3，本机 python3 是 Microsoft Store 占位 stub（执行输出 "Python was not found"）
3. build.mjs 第 144 行失败：`spawnSync` 调用 zip 打包 WorkBuddy 插件时 zip 命令不存在
4. npm ci 失败：`ENOTEMPTY: directory not empty, rmdir node_modules/highlight.js/...`；后续 npm test 在打印汇总后进程挂死不退出

## 排查过程与根因

| 环节 | 根因 |
| --- | --- |
| jian-core 缺失 | op-studio 自带三个嵌套子模块（vendor/jian、vendor/agent、vendor/casement），浅克隆主仓库不会拉取，cargo 按路径找不到 vendor 依赖 |
| python3 stub | 上游 stage-web-assets.sh 用 `command -v python3` 检测且必须真实可执行；Windows Store 的 App execution alias 伪 python3 能通过 command 检测但实际不可用 |
| zip 不存在 | git bash 不带 zip；sh 脚本 shim 不可行（Node spawnSync 在 Windows 不执行无扩展名脚本）；.cmd shim 也不可行（Node 18+ 对 batch 文件注入的安全缓解强制 EINVAL）；唯一出路是真实 zip.exe |
| npm ENOTEMPTY 与测试挂死 | 被中止的运行在 node_modules 留下半删目录；npm test 的 desktop.test.mjs 在 Windows 临时目录清理时 EBUSY（句柄未释放），测试运行器汇总打完后挂在清理阶段不退出 |

## 解决方案

1. 构建前执行 `git -C thirdparties/op-studio submodule update --init --recursive`
2. 脚本内检测 python3 不可用时，用真实 python（`python --version` 验证存在）生成本地 `bin/python3` shim 并前置 PATH
3. `winget install -e --id GnuWin32.Zip` 安装真实 zip.exe（Info-ZIP 3.0，支持上游 `-q -X -r -x` 全部参数），脚本检测标准安装路径并前置 PATH
4. `npm ci || { rm -rf node_modules && npm ci; }` 一次自愈重试；npm test 包 `timeout 600` 并记录退出码不中断构建（已验证 3 个失败项全部集中在 WorkBuddy/QWAPP 桌面宿主目标，web/portable 相关 13 项全过）

## 预防与注意事项

1. 干净环境构建前置检查顺序：子模块完整性 → python3 可用性 → zip.exe 可用性，三者缺一构建必挂
2. 上游 build.mjs 的 zip 调用仅服务 WorkBuddy 插件分发，GameStudio 不需要该目标，但上游是只读 submodule 不能改脚本，必须让环境满足它
3. Node 18+ 对 spawnSync 调用 .cmd/.bat 的 EINVAL 缓解是硬约束，别再尝试脚本 shim 路线
4. npm test 挂死时看输出文件字节数是否停止增长即可判断，测试结论（pass/fail 清单）已在挂死前完整打印
5. 中止构建后重跑前先 `rm -rf packages/op-embedded-canvas/node_modules`，避免 ENOTEMPTY
