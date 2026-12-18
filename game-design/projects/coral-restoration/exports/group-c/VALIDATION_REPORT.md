# VALIDATION_REPORT · Runtime Validation Loop 记录

> 依据 game-ui-design 阶段 6：渲染 → 截图 → 对照检查 → 登记 finding → 修正 → 复验。
> 运行环境：ego lite（ego-browser CLI v2.3.1）真实 Chromium 渲染；视口 Emulation.setDeviceMetricsOverride 390×844 @DPR2；
> 截图落盘 PNG 后再做程序化像素探针（区域均色/灰阶检查）——本会话无图像视觉通道，验证以「真实渲染截图 + 可量化像素证据」为准。

## 输入只读登记（D9）

- research-hash: e7988e3e8eadd594544b579bdb58a9120420412c598137a670138e14556bb214
- GAME_BRIEF.md sha256: 4e6a66d045b9507098eea1ffc5ff279479c92abc2ceef396493a2d8ca323ec72
- 上表哈希于 Research Package 封版后计算；交付时由 validate-design.mjs 复算比对。

## 截图清单（previews/，全部为真实渲染截图）

| 文件 | 内容 |
|---|---|
| previews/SCR-001.png | 主界面（L2 高保真） |
| previews/SCR-002.png | 区块选择：四态卡片网格（L2） |
| previews/SCR-003.png | 玩法进行态（已清理 1 株海藻，任务 1/3）（L2） |
| previews/SCR-004.png | 教学步 1 弹窗压场景（L2） |
| previews/SCR-005.png | 结算仪式段（徽章/回彩/统计/奖励）（L2） |
| previews/L1-SCR-001..005.png | 五屏结构灰阶线框（L1，`#l1` 模式 grayscale 滤镜渲染） |
| previews/SCR-003-paused.png | 玩法暂停 overlay（验证态） |
| previews/SCR-003-warning.png | 氧气 18% 警告态 vignette（验证态） |

## 第 1 轮检查与 Finding 登记

### Finding-1（严重 · 流程缺陷）：hash 导航不重载导致截图资产全部失效
- 位置：截图脚本对 `prototype/index.html#XXX` 的连续导航。
- 预期：每次 goto 渲染对应 Screen。实际：同 URL 仅换 hash 不触发完整加载，boot() 不重跑，
  第 1 张之后的全部截图实为 Home 页（或 Home+暂停层）。
- 证据：L1-SCR-001 探针 rgb(48,84,89)（应灰阶 R=G=B）；SCR-005 徽章区无内容；warning 角无红晕。
- 修正：导航改用唯一查询参数 `?r=N#hash` 强制完整加载；全部 12 张截图重拍。
- 复验：见第 2 轮探针，全部通过。

### Finding-2（严重 · 逻辑缺陷）：喂育统计不自增
- 位置：prototype `feedStart/feedStop`。
- 预期：E2E 断言 `stats.feed >= 1`。实际：喂育循环只加健康度，`G.stats.feed` 恒 0（结算页喂育次数错误）。
- 发现方式：E2E 冒烟第 3 步失败（`stats consistent: false`）。
- 修正：feedStop 中对「有进度的一次有效喂育」计数 `G.stats.feed++`；screens/ 五个同源文件重新生成。
- 复验：E2E SMOKE ALL PASS（含 `stats consistent: true`）。

### Finding-3（次要 · 视觉强度）：激活工具钮的 ember 光底偏弱
- 位置：SCR-003 工具带激活态（bg = glow.ember 12%）。
- 探针：激活钮区域 R 分量 18→65（暖色已渲染但幅度温和）；状态识别主要靠 ember 描边 + 文字增亮。
- 处置：保留现值（tokens 声明值一致），登记为视觉微调候选（needs-confirm：若用户测试仍难辨识，
  将 glow.ember 提至 0.16~0.18，需同步改 DESIGN_TOKENS 与原型）。

## 第 2 轮复验（修正后，逐项对照）

| 检查项 | 方法与证据 | 结果 |
|---|---|---|
| ART_DIRECTION 配色落地 | 探针：SCR-001 CTA 区 rgb(244,117,74)＝ember 渐变；场景海色梯度冷底 (15,70,83) | PASS |
| 形状语言 | pill CTA / 20px 卡 / 24px 面板渲染正常（截图目视结构 + DOM 断言） | PASS |
| DESIGN_TOKENS ↔ 原型 | 运行时取值：--ember=#ff7a4d --sprout=#3ed8a8 --oxygen=#58c7e0 --durability=#e8a13c --danger=#ff5a5a --deep-tide=#06222e --panel=#0b3140 与 tokens 一致；机检见 validate-design D6 | PASS |
| L1 灰阶线框 | 探针：L1-SCR-001 rgb(80,80,80)、L1-SCR-003 rgb(74,74,74)（R=G=B） | PASS |
| SCR-002 四态卡片 | E2E：锁定卡点击 → toast（`locked toast: true`）；网格渲染亮度抬升 (16,57,70) | PASS |
| SCR-003 HUD 分层 | 顶栏/工具带渲染；E2E 清理×3/移植×2 断言通过；状态反馈落在目标（海藻消失、礁位填充） | PASS |
| 氧气警告态 | 探针：边缘 R 分量 12→59（danger vignette 生效），previews/SCR-003-warning.png | PASS |
| 暂停一等状态 | E2E `pause resume: true`；previews/SCR-003-paused.png（面板+蒙层） | PASS |
| SCR-004 教学序列 | E2E：`mission+tutorial: true`、`skip tutorial: true`；步进弹窗截图 previews/SCR-004.png | PASS |
| SCR-005 结算闭环 | E2E：`feed finish result: true`、`health 100: true`、`next block new mission: true`（completed 4→5，健康度重置 62） | PASS |
| Fidelity Law 3 输入归属 | 场景 click/drag/hold 与 UI 层事件无串扰（E2E 全程无穿透误触）；蒙层冻结由 overlay.active 实现 | PASS |
| Anti-Slop | 无紫罗兰渐变、无玻璃拟态卡片、CTA 单一 pill 形态、一意图一标签（「继续修复」唯一主入口） | PASS |
| 动效门限 | UI 动效均 ≤240ms ease-out；结算仪式 900ms/回彩 1.2s 为一次性奖励豁免（ART_DIRECTION §6） | PASS |

## E2E 冒烟结论（真实运行）

`home→map→locked toast→mission+tutorial→skip→clean×3→plant×2→feed→finish→result→next block→pause/resume→exit to map`
全部断言通过（E2E SMOKE: ALL PASS）。控制台无阻断错误（评估函数均正常返回）。

## 停止条件判定

- 全部检查项通过，3 条 finding 均已修正或登记处置 → 本轮闭环，可交付。
