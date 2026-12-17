# Batch 4.1-A 执行报告（共享数据契约冻结）

> 完成日期：2026-12-17
> 依据：Batch 4.0 评审通过裁决 + Batch 4.1 执行计划（4.1-A 部分）

## 交付清单

### 1. 冻结文档收口（docs/，0.2.0-draft → 0.2.1）

| 项 | 文件 | 落点 |
| --- | --- | --- |
| F1 工具计数 14→15 | GAME_DESIGN_MCP_SPEC.md | 第四节标题、工具表新增 #15 get_screen_asset、第九节验收 |
| F2 confidence 语义分离 | GAME_DESIGN_MCP_SPEC.md | M4 Pattern Schema：observationConfidence（采集期）/ crossGameSupport（MCP 聚合）/ applicability+generalizationConfidence（研究期），废弃单一 confidence 与包内 games 字段 |
| F3 direct-file 表述矛盾 | GAME_UI_RESEARCH_SKILL.md | 头部与 R4 对齐：访问方式不同，证据质量相同 |
| F4 研究分级边界 | GAME_UI_DESIGN_SKILL.md | 九 DoD 改顺序判定：A（≥10 屏且 ≥3 游戏）→ B（≥5 屏且 ≥2 游戏）→ 其余 C；10 屏/2 游戏归 B |
| F5 验收与 Mode 矛盾 | GAME_UI_DESIGN_SKILL.md | 十一节拆分为 Mode A 验收 + Mode B 追加验收（Runtime loop 归 B） |
| F6 TRACEABILITY 一致性 | GAME_UI_DESIGN_SKILL.md | basis[].type 增加显式 screen 类型；DoD 按 disposition 分级要求引用（original/assumption 引 requirement/constraint/tech-limit/research-note） |
| Board ID 作用域 | GAME_UI_RESEARCH_SKILL.md + MCP_SPEC | boardId = `<projectId>/BOARD-NNN`，跨项目唯一 |
| 批次引用修正 | GAME_DESIGN_MCP_SPEC.md | 第九节 4.1-D → 4.1-C 实现 / 4.1-E 联合验收（批次重排） |

### 2. packages/game-design-core（新建）

```
schemas/        8 个 JSON Schema（common/manifest/screen/flow/exploration/action/pattern/board）
types/          TypeScript 类型（与 schemas 对应）
taxonomy/       FLOW_TYPES 11 值、ELEMENT_LAYERS 闭枚举、RENDERERS 闭枚举、开放词表
references/     ref 生成/解析（完整 ID 格式严格校验）/boardRef 作用域
media/          四层防护（段校验/gameId 格式/resolve 前缀/realpath 防链接逃逸）+ assetRef 解析
repository/     discoverPackages（PASS 才注册，FAIL 携带原因）/loadGame/实体定位/evidenceStatus 聚合/paginate/computeFingerprint
validator/      validateGamePackage()（迁移自 capture validate.mjs + v0.3 迁移期 warnings）
tests/          23 个测试（node:test 零依赖）
```

### 3. packages/game-design-mcp/schemas/tools（新建，15 文件）

15 个只读工具的输入/输出 JSON Schema 契约文件（list_games / get_game / list_game_screens /
search_screens / get_screen / list_flows / get_flow / get_flow_games / list_ui_elements /
get_element_screens / list_patterns / get_pattern / list_boards / get_board / get_screen_asset）。
server 实现按计划在 4.1-C。

### 4. 过程文档

- 评审归档：`dev-docs/meeting/2026-12-17-batch4-0-review-verdict.md`
- 执行计划：`dev-docs/planning/2026-12-17-batch4-1-execution-plan.md`
- 经验沉淀：`dev-docs/experience/parallel-session-baseline-drift.md`

## 验证结果

| 验证项 | 结果 |
| --- | --- |
| core 测试（node --test） | 23/23 通过 |
| 真实包回归 | antpixelpuzzle / crispy-squishy-3d / plop-toys 三包 validateGamePackage 全 PASS（stats 与采集记录一致：4/2/6 屏） |
| 损坏包反例 | 缺必需文件、非法 flowType/layer、废弃 confidence、evidence 断链 → 全部进 errors；v0.3 字段缺失 → warnings |
| 媒体安全 | ../ 逃逸、路径分隔符段、隐藏段、非法扩展名、junction/symlink 逃逸（realpath 落点包外）全部拒绝 |
| 合法最小包（v0.3 字段齐全） | ok=true 且零 warning |
| 15 个 MCP 工具 schema | JSON 全部合法 |
| 包导出冒烟 | 40 个符号，五能力模块入口可用 |

## 遗留与衔接

- 4.1-B：三包补 classification/technology/interaction、flowType、element.family/layer、
  patterns.json（蚂蚁搬画 8 + 脆皮捏捏 8 逐条核对 evidence；plop-toys 已完整入库按同规则处理）；
  warnings 清零后将 patterns.json 等收紧为必需。
- 4.1-C：按冻结 schema 实现 stdio MCP server（@modelcontextprotocol/sdk），真实 Image Content。
- 4.1-D：GameLamma ingest 切换共用 validateGamePackage（含 warnings 透出）、media 路由换用
  core resolveMedia（获得 realpath 防护）、games 表加 fingerprint 列 + 失效包清理。
- 并行提醒（评审原话）：共享契约与 MCP 完成后尽快落地两个 Skill，验证全新 UI 方案生成；
  两个（现在三个）Golden Sample 已足以启动第一次设计能力验证。
