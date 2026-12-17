# Batch 4.1 执行计划

> 日期：2026-12-17
> 输入：Batch 4.0 评审结论（dev-docs/meeting/2026-12-17-batch4-0-review-verdict.md）
> 总原则：先冻结共享契约，C/D 并行对齐，最终联合验收；不为架构统一拖延 UI 生成闭环。

## 批次总览

| 子批次 | 内容 | 依赖 | 可并行 |
| --- | --- | --- | --- |
| 4.1-A | 共享数据契约冻结（本轮） | 4.0 通过 | - |
| 4.1-B | Golden Sample 数据迁移 | 4.1-A | - |
| 4.1-C | MCP 能力实现（15 工具） | 4.1-A | 与 4.1-D 并行 |
| 4.1-D | GameLamma 数据层对齐 | 4.1-A | 与 4.1-C 并行 |
| 4.1-E | 联合验收 | B/C/D | - |

## 4.1-A 详细任务（本轮执行）

### A1. 冻结文档收口（docs/ 三份，版本升至 0.2.1）

- F1：MCP_SPEC 工具契约 14 → 15 个，工具表补 `get_screen_asset`，验收标准同步
- F2：MCP_SPEC Pattern Schema 拆分 confidence 语义：
  - 采集期（patterns.json）：`observationConfidence`（观察可信度）
  - 检索期（MCP 聚合）：`crossGameSupport`（跨游戏支持计数）
  - 研究期（Research Skill）：`applicability` + `generalizationConfidence`
- F3：RESEARCH 文档头部 direct-file 表述与 R4 对齐（访问方式不同，证据质量相同）
- F4：DESIGN 文档研究分级改顺序判定：A（≥10 Screen 且 ≥3 游戏）优先，其次 B（≥5 Screen 且 ≥2 游戏），其余 C
- F5：DESIGN 文档验收按 Mode A / Mode B 分离
- F6：TRACEABILITY basis 枚举显式增加 `screen` 类型；DoD 改为按 disposition 分级要求引用
- Board ID 作用域：`boardId` 格式改为 `<projectId>/BOARD-NNN`
- 顺手：MCP_SPEC 第九节标题批次引用修正（4.1-D → 4.1-C/E，批次重排导致）

### A2. packages/game-design-core 建立

目录（对齐评审建议的能力模块划分）：

```
packages/game-design-core/
├── package.json          # ESM，type-stripping TS 源码直出（不预构建）
├── README.md
├── schemas/              # JSON Schema 冻结契约（8 文件）
│   ├── common.schema.json    # ID 模式、ref 格式、公共枚举 $defs
│   ├── manifest.schema.json  # 含 classification/technology/interaction（M1）
│   ├── screen.schema.json    # 含 element(type/family/layer)、state、transition
│   ├── flow.schema.json      # 含 flowType（M2）
│   ├── exploration.schema.json
│   ├── action.schema.json    # actions.jsonl 行契约
│   ├── pattern.schema.json   # observationConfidence（F2 语义）
│   └── board.schema.json     # boardId = <projectId>/BOARD-NNN
├── types/index.ts        # TS 类型（与 schemas 对应）
├── taxonomy/index.ts     # flowType 枚举、element layer 闭枚举、family 开放集合、renderers 闭枚举
├── validator/index.ts    # validateGamePackage()：迁移 capture validate.mjs + 扩展
├── references/index.ts   # ref 生成 / 解析 / 验证
├── media/index.ts        # resolveMedia：段校验 + resolve 前缀 + realpath 防逃逸 + 扩展名白名单；resolveAssetRef
├── repository/index.ts   # discoverPackages / loadGame / 基础检索 / computeFingerprint
├── index.ts              # 汇总导出
└── tests/                # node:test，零依赖
    ├── validator.test.mjs    # 3 真实包回归（2 PASS 1 FAIL 基线）+ 损坏 fixture
    ├── refs.test.mjs
    ├── media.test.mjs        # ../ 逃逸、junction/symlink 逃逸、非法扩展名
    └── repository.test.mjs   # 发现（PASS/SKIP 报告）、fingerprint 稳定性
```

关键实现决策：

1. **validator 迁移而非重写**：capture 的 validate.mjs 已含完整交叉校验（evidence↔actions、
   覆盖率一致性、孤立截图、manifest 一致性），迁移为 `validateGamePackage(pkgDir)` 返回
   `{ ok, errors[], warnings[], stats }`。GameLamma ingest 与 MCP 资料包注册共用（M8 单一事实源）。
2. **迁移完整性检查独立成 warnings**：v0.3 新契约字段（classification/technology/interaction、
   flowType、element.family/layer、patterns.json）在 4.1-B 迁移完成前不作为硬失败，
   由迁移检查输出 warnings——4.1-A 回归基线与现状一致（三包全 PASS；plop-toys 由并行
   会话 commit f52b223 补齐，原计划中的「plop-toys 处置决策」作废），4.1-B 后 warnings 自然清零，
   再将 patterns.json 等收紧为必需。不引入 schemaVersion 字段：版本可由特性检置直接推导，避免冗余仪式字段。
3. **TS 直出不预构建**：Node 24 type-stripping 直接消费 .ts；Next 侧 4.1-D 配 `transpilePackages`；
   MCP 侧 tsx/strip-types。出现非 Node 消费方时再引入 tsc 构建。
   （ponytail: 无 dist 构建，如需浏览器端消费再补 tsc）
4. **media.realpath 防逃逸**：`fs.realpathSync(最终文件)` 必须仍位于 `game-research/<gameId>/` 真实根内，
   同时保留 resolve 前缀检查；GameLamma 与 MCP 共用此函数（评审问题 2 的根治）。
5. **fingerprint**：`computeFingerprint(pkgDir)` 对关键 JSON/MD/JSONL 文件内容排序后 sha256，
   供 4.1-D ingest 做增量与失效清理（评审问题 3 的根治）。

### A3. packages/game-design-mcp/schemas/tools/（15 个工具输入输出 Schema）

仅冻结契约文件，不写 server 实现（4.1-C 做）。每工具一个文件，含 input/output 两节；
output 引用 core schemas 的实体定义（相对 $ref）。

## 4.1-B.0 契约小修正（已完成，任务明细见进度文档）

按 4.1-A 评审（dev-docs/meeting/2026-12-17-batch4-1-a-review-verdict.md）修复六问题：
Schema 补全、Element 引用作用域、合法包读取入口、媒体安全边界、Validator 单一事实源、
Pattern 聚合语义。文档版本升至 0.2.2。

## 4.1-B.1 任务（下轮）

- manifest 补 classification/technology/interaction（三个包，interactionMode 必需字段已具备）
- 24 条候选 Pattern 迁移 design.md → patterns.json（蚂蚁搬画 8 + 脆皮捏捏 8 + plop-toys 8，
  逐条核对 evidence；evidence.elements 用 SCR-NNN/ELM-NNN 局部引用）
- Flow 补 flowType、Element 补 family/layer
- 原始截图与 actions.jsonl 不动；新旧 validator 回归；迁移 warnings 清零后收紧必需项
- 联合验收时核对 Validator 三个调用方：Capture CLI（已接）/ MCP（4.1-C 接入）/ GameLamma ingest（4.1-D 接入）
## 4.1-C / 4.1-D / 4.1-E

见 MCP_SPEC 第八、九节与评审计划原文；D 批次另行细化 SQLite 增量与失效清理设计。

## 验收标准（4.1-A 本轮）

- [ ] 三份文档 F1~F6 + Board 作用域全部落改，版本 0.2.1
- [ ] game-design-core 八个 JSON Schema + TS 类型 + 五个能力模块 + 测试
- [ ] validator 对 3 真实包回归：与现状基线一致（三包全 PASS，plop-toys 已补齐）
- [ ] media 测试覆盖 ../ 逃逸与链接逃逸拒绝
- [ ] 15 个 MCP 工具 schema 文件就位
- [ ] 进度文档与执行报告更新
