# Batch 4.1-B.1 执行报告（三包数据迁移）

> 完成日期：2026-12-17
> 输入：4.1-A 评审（原则通过）+ 4.1-B.0 已收口契约（commit 4a63502）

## 迁移总量

| 项 | 数量 | 说明 |
| --- | --- | --- |
| patterns.json | 24 条（8+8+8） | observation / interpretation 语义分离；evidence 逐条核对；elements 用 SCR-NNN/ELM-NNN 局部引用 |
| manifest v0.3 元数据 | 3 包 | classification / technology / interaction 三块 |
| flowType | 10 个 Flow | M2 标准分类全部落位 |
| element family/layer | 62 个元素 | M3 三层分类落位；layer：dom_overlay 52 / canvas2d 10 |

迁移脚本：`dev-examples/batch41-data-migration/migrate.mjs`（显式映射表，可审计，幂等）。

## 关键判定记录（事实依据）

1. **engine 诚实标注**：蚂蚁搬画 / plop-toys 引擎不可知，按 M1 规范填 `"unknown"`（禁止从 Canvas 推断）；脆皮捏捏 `three.js`（game.md 明确）。
2. **inputModes 以操作证据为依据**：蚂蚁搬画 actions 仅 click（+wait/screenshot）→ `["pointer-click"]`；
   脆皮 click/drag/hold+knead → `["pointer-click","pointer-drag","pointer-hold"]`；
   plop click/drag/hold/key → `["pointer-click","pointer-drag","pointer-hold","keyboard"]`（Space 键 pop）。
3. **flowType 按主要用途**：
   - 蚂蚁搬画：FLOW-001 `level_selection`、FLOW-002 `game_entry`（每日关入口）、FLOW-003 `interaction_feedback`（LOCKED 自环）
   - 脆皮捏捏：FLOW-001 `game_entry`、FLOW-002 `core_gameplay_loop`（pointer 状态循环）、FLOW-003 `navigation`
   - plop-toys：FLOW-001 `navigation`（玩具切换链）、FLOW-002 `core_gameplay_loop`（升级环）、FLOW-003 `settings`（显示/声音切换）、FLOW-004 `custom`（Garden 终局——不强行归类）
4. **layer 判定**：画面/canvas 主体（像素画布、蚁巢、各玩具 stage）→ `canvas2d`；全部 HUD/控件/文本 → `dom_overlay`；脆皮 SCR-002 未标注元素（WebGL 本体不占 elements），无 webgl_scene 元素。
5. **family 新增开放值**：`game_board`（玩法场景/canvas 主体）——开放枚举按契约允许扩展；其余均落在 taxonomy 已知词表。
6. **诚实分级**：脆皮 PAT-003（手感预设 5 种清单未逐项交互验证）、PAT-008（多指提示文案可见但单指采集）→ `observationConfidence: "medium"`，observation 中显式说明局限；其余 22 条 `high`。

## 跨游戏聚合价值（迁移后 MCP 可检索）

| flowType | 跨游戏覆盖 |
| --- | --- |
| game_entry | 蚂蚁（每日关）+ 脆皮（开始游戏） |
| core_gameplay_loop | 脆皮（pointer 循环）+ plop（升级环） |
| navigation | 脆皮（返回）+ plop（玩具切换） |
| level_selection / interaction_feedback / settings / custom | 各 1，样本内独有 |

Pattern 侧可对比示例：蚂蚁 PAT-008（LOCKED 无引导，改进点）↔ plop PAT-002（门控即引导，正例）
——同一边界（禁用/锁定态）的两种处理，MCP 候选检索可直接配对。

## Validator 收紧（迁移完成即收紧）

- `design/patterns.json` 进入 REQUIRED_FILES（硬失败）
- `classification/technology/interaction` 缺失、Flow 缺 `flowType`、Element 缺 `family/layer`：
  全部由迁移期 warning 转为硬失败
- 迁移 warnings 机制退役（`warnings` 结构保留备用）；三包 PASS 且零 warning

## 验证结果

| 验证项 | 结果 |
| --- | --- |
| 全量测试 | **44/44 通过**（含真实 patterns.json 全量 ajv Schema 校验、三包基线 stats 断言 patterns=8） |
| Schema 校验 | 三包 manifest/screens/flows/exploration/actions/patterns 全部通过（ajv 编译 + 数据校验） |
| 交叉证据校验 | capture CLI 三包 PASS（迁移待办清零）：16/8/17 条证据 + 8 条 Pattern |
| 原始证据保护 | git diff 确认 `evidence/` 与截图零变更；screens.json 仅新增 family/layer 字段 |

## 遗留与衔接

- 4.1-C：MCP 15 工具实现——实体定位 / 证据引用 / 数据输出以本批次收口后的契约为准，可开工。
- 4.1-D：GameLamma 数据层对齐（ingest 接共享 validator、media 换 core 解析器、fingerprint 失效清理）。
- 知识库现状：3 包 / 12 Screen / 10 Flow / 62 元素 / 24 Pattern——已具备 A 级研究规模条件；
  按评审提醒，下一步重心转向 UI Research / Design Skill 与全新 UI 方案生成验证。
