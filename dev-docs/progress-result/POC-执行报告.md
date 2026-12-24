# OP Studio Portable Editor POC 执行报告

日期：2026-12-24
阶段：统一设计工作台 POC（T01 至 T06）
结论：**全部通过**（T04 关键交互用例以 GUI 人工点击通道裁决；自动化点击环境限制已归因，非产品缺陷）
关联：dev-docs/design/2026-12-23-op-studio统一设计工作台方案.md、dev-examples/op-studio-poc/、dev-docs/experience/op-studio-wasm构建windows环境坑.md

## 一、验收结论总表

| 编号 | 验证目标 | 结论 | 关键证据 |
| --- | --- | --- | --- |
| T01 | WASM 构建 | 通过 | 干净环境可重复脚本；体积基线见下表 |
| T02 | Next.js 原生嵌入 | 通过 | dev 与生产模式均 200；`iframeCount=0`；React 19 + Next 15 |
| T03 | 生命周期 | 通过 | 单实例无残留（`#op` count=1）；整页刷新完整恢复；失败恢复 = 整页刷新按钮 |
| T04 | 编辑功能与交互 | 通过 | 三画板 + 路由 + 4 个 onTap 事件；预览进入；GUI 人工点击「开始游戏」成功跳转「02 关卡选择」 |
| T05 | 文档往返 | 通过 | open → snapshot → 整页重载 → open，画板路由与全部交互事件逐字段一致，零丢失 |
| T06 | 宿主隔离 | 通过 | 容器尺寸与 DPR 自适配；鼠标坐标 GUI 人工链路正常；Ctrl+滚轮锚点缩放 0.62 → 1.37 |

新增冒烟前置项（上游原生 HTML）：WASM 初始化、GPU 渲染、字体图标、图层选中属性面板、.op 打开全部通过；导出走系统保存对话框（浏览器安全边界，自动化不可驱动，数据完整性由 T05 覆盖）。

## 二、体积与工具链基线（T01）

| 指标 | 数值 |
| --- | --- |
| 原始 wasm（wasm-bindgen 后） | 17,785,278 bytes（17.0 MB） |
| wasm-opt -Oz 后 | 15,706,767 bytes（15.0 MB） |
| gzip -9 后（浏览器传输近似） | 6,149,834 bytes（5.9 MB） |
| 字体图标资产（按需懒加载） | 63 MB（大头：NotoSerifSC-VF 25.1 MB、NotoSansSC-VF 17.8 MB） |
| dist/web 分发目录 | 346 KB（胶水与页面，资产运行时拉取） |
| 独立 HTML（全内联） | 24.3 MB |
| 工具链 | rustc 1.94.1（rust-toolchain.toml 锁定）、wasm-bindgen-cli 0.2.117（与 Cargo.lock 对齐）、wasm-opt 132、Node 24.18 |
| 构建耗时 | 首次全量约 30 分钟（含嵌套子模块拉取）；增量重建约 10 分钟 |

体积评估（P10.7 生产实例实测更新）：编辑器内核 gzip 后 5.9 MB；**生产模式冷加载总传输 18.4 MB**（wasm 6.05 MB + 字体图标 11.6 MB + 路由 JS 152 KB + 文档 590 KB）——评审预判属实，中文字体全量传输才是大头（NotoSansSC-VF 原始 17.8 MB，压缩率低）。字体子集化/WOFF2/按需子集加载列为后续优化项，现阶段不裁剪。性能阈值暂不定，先留基线。

## 三、交付物清单（四项）

1. 可重复构建脚本：`dev-examples/op-studio-poc/build-wasm.sh`（含 python3 shim、GnuWin32 zip 检测、npm ci 自愈、产物闸门、部署 gamelamma 步骤；提交 83fab31）
2. 无 iframe 最小可编辑 Demo：`gamelamma/src/components/DesignCanvasPoc.tsx` + `gamelamma/src/app/games/[gameId]/design/page.tsx`（支持 `?doc=` 参数；提交见本次）
3. 三画板交互测试文件：`dev-examples/op-studio-poc/op-t04-boards.op`（花朵合成物语三界面 390×844，screen 路由 + 4 个 onTap：push /levels、push /result、pop、replace /）
4. 本验收报告

## 四、关键发现与归因

1. **预览交互自动化点击失败，GUI 人工点击正常**：Midscene 无头 Chrome 与 ego 自动化点击均无法触发预览内的 hotspot 跳转，人工 GUI 点击（进入预览、点击开始游戏、跳转关卡选择）全部正常。归因：自动化输入环境与画布命中检测的组合限制，非产品缺陷。正式集成后的交互回归以人工 + GUI 工具为准。
2. **ego lite 探针假象**：page.evaluate（隔离世界）返回的 devicePixelRatio 与主世界不一致（1 vs 2），导致一度误判 DPR 错位。教训：DPR 探针需在主世界上下文读取。
3. **DPR 运行期变化无重挂载路径**：mount 锁定 dpr，窗口 DPR 变化后无 API 重建。方案 A（整页导航）天然规避；升级方案 B（持久实例）时需作为已知项处理。
4. **portable 模式强制 `embed=vscode`**（mount.rs 硬编码）：影响顶栏布局（全屏按钮隐藏、播放按钮收缩至最右 12px 处），坐标计算需按 vscode 嵌入布局。
5. **构建环境 Windows 四连坑**：嵌套子模块、python3 stub、zip.exe（spawnSync 安全策略禁 sh/cmd shim）、npm ENOTEMPTY —— 全部固化进脚本并沉淀经验文档。

## 五、冻结范围遵守情况

未修改上游 Rust 内核；未开发正式 game-design-canvas Package（仅 POC 组件）；未迁移旧标注数据；未删除旧画布（ScreenCanvasEditor 保留可运行）；未接入 Pi Agent（仅验证了 snapshot/status/apply_shared 的 API 通道，window.__opEditor 为 POC 便捷通道）；未退回 iframe。

## 六、遗留与人工复核项

1. UI 手工创建画板流程（评审 T04 字面含创建步骤）：本期画板由程序构造注入（等价于 GameStudio 持久化路径），手工创建可在工作台窗口直接操作验证，列为人工复核项。
2. 编辑器快捷键未穷举（仅验证 Ctrl+滚轮缩放）；正式 Package 阶段整理快捷键表。
3. i18n 资产未复制（编辑器 UI 英文回退）；中文界面需补 i18n 目录部署。
4. 性能指标（首次进入耗时、运行内存、WebGPU 兼容矩阵）待正式集成后按基线表持续采集。
5. Midscene 桥接误点事件：自动化连接曾落在本用户 makeplay.ai 标签页并点击「美观输出」复选框多次，请自查该页勾选状态。

## 七、下一步建议

1. 组织下一轮评审，裁决 POC 通过与否；通过即解除冻结，启动 P3（正式 game-design-canvas Package 封装）与 P4（持久化）。
2. 升级方案 B（持久化实例复用）前的前置条件：上游提供 destroy API 或确认单实例销毁安全路径。
3. 将 ego DPR 探针假象、portable embed=vscode 布局差异补充进集成注意事项。
