# Batch 4.0 修订评审结论（归档）

> 评审日期：2026-12-17
> 评审对象：commit b721313 三份冻结设计文档（v0.2.0-draft）+ GameLamma 截至 85946ea（SQLite Schema / TypeScript 类型 / ingest / 查询层 / 媒体路由）
> 评审性质：实际仓库源码与文档的静态评审（未运行 GameLamma 或 MCP 测试）

## 裁决

| 项目 | 裁决 |
| --- | --- |
| Batch 4.0 | 通过 |
| Batch 4.1 | 允许开始 |
| GameLamma | 保留现有实现，逐步对齐共享契约 |
| 共享 Game Design Core | 纳入 4.1-A |
| SQLite | 保留为可重建的展示索引 |
| sceneObjects 扩展 | 继续暂缓 |
| 扩充更多 Golden Sample | 暂缓 |
| 全新 UI 设计闭环 | 最高业务优先级 |

## 一、整体架构确立

```
game-design-capture        游戏探索、截图采集、交互分析、设计模式提取
        │
        ▼
Game Research Packages     JSON + Markdown + 截图 + 操作证据唯一事实源
（game-research/）
        │
        ├──▶ GameLamma                    人类使用入口（SQLite 展示索引、浏览、跨游戏检索）
        └──▶ Game Design MCP              AI 使用入口（结构化工具调用、视觉证据）
                ├── Research Skill        决定研究什么、参考什么
                └── Design Skill          将研究成果转化为全新原创 UI 方案
                    │
                    ▼
             全新游戏 UI 设计方案（设计文档、视觉预览、设计 Tokens、需求追溯）
```

共享包 Game Design Core（`packages/game-design-core/`）：Schema / Validator / Repository / Ref / Taxonomy / Media，
GameLamma 与 MCP 共用同一套资料包判定与读取能力。各层是同一个生产体系，不是独立产品。

## 二、GameLamma 与冻结 SPEC 的差异清单（对齐目标）

| 检查项 | GameLamma 当前实现 | SPEC v0.2.0 要求 | 状态 |
| --- | --- | --- | --- |
| 游戏元数据 | 单一 genre 和 interaction_mode | 多维结构化元数据（classification/technology/interaction） | 待对齐 |
| Flow 分类 | 自由文本名称 | flowType 标准分类 | 待对齐 |
| Element 分类 | 按 type 聚合 | type / family / layer 三层 | 待对齐 |
| Pattern | design.md 原文及色板 | 独立 patterns.json | 待实现 |
| 数据校验 | ingest 自有解析逻辑（有 manifest.json 即导入，缺文件允许空数组） | 共享 validateGamePackage | 待统一 |
| 媒体安全 | resolve + 路径前缀检查（无 realpath） | ref 校验、realpath 防逃逸 | 需修复 |
| 原始证据 | 部分字段投影 | 完整证据及引用关系 | 待完善 |
| 数据事实源 | JSON 资料包 | JSON 资料包 | 一致 |
| 只读查询 | SQLite 只读连接 | MCP 只读检索 | 一致 |

对应源码：`GameLibrary/gamelamma/schema.sql`、`src/lib/types.ts`、`scripts/ingest.mts`、`src/lib/queries.ts`、`src/app/media/[...path]/route.ts`。

### 三个优先实际问题

1. **ingest 未复用 validator**：plop-toys 被 capture validator 判 FAIL（缺 flows/design/screens.md、metrics 不一致、孤立截图），但 GameLamma 照常导入展示。必须统一合法资料包判定标准。
2. **media 路由未完成符号链接逃逸防护**：现有 `path.resolve()` + 前缀判断，缺 `realpath()` 最终位置检查，未完全满足 M8。GameLamma 与 MCP 应共用媒体解析器。
3. **SQLite 投影过期数据风险**：单包先删后插，资料包被删除或损坏后旧记录仍保留。需增加 fingerprint 与失效记录清理机制。

## 三、冻结文档六处问题（F1~F6，4.1-A 收口）

| 编号 | 问题 | 修订 |
| --- | --- | --- |
| F1 | 工具表 14 个工具，get_screen_asset 未计入 | 正式定义为 15 个工具 |
| F2 | Pattern 的 confidence 语义未分离 | 分离观察可信度、适用性、泛化能力 |
| F3 | Research 文档开头 direct-file 证据弱化，与 R4 正文矛盾 | 统一为访问方式不同、证据质量相同 |
| F4 | 研究分级未覆盖 10 Screen / 2 游戏等边界 | A 优先判定，其次 B，其余 C |
| F5 | Design Only 不要求运行验证，但验收强制 Runtime Loop | 按 Mode A / B 分离验收 |
| F6 | TRACEABILITY DoD 强制 pattern/screen 引用，Schema 允许原创 | 统一 basis 类型，显式 screen 引用并允许原创 |

另：Board ID 加入 projectId 作用域（`<projectId>/BOARD-NNN`），避免跨项目 BOARD-001 冲突。

## 四、Batch 4.1 计划（评审建议版）

1. **4.1-A 共享数据契约冻结**：game-design-core、JSON Schema + TS 类型、taxonomy/ref/assetRef 统一、F1~F6 修复
2. **4.1-B Golden Sample 数据迁移**：补结构化元数据、16 条 Pattern 迁移、Flow/Element 分类补全，原始证据不动，新旧 Validator 回归
3. **4.1-C MCP 能力实现**：15 个只读工具、真实 Image Content、跨游戏检索/分页/关联推荐、证据状态透出
4. **4.1-D GameLamma 数据层对齐**：共用 Core Schema 与 Validator、SQLite 增量调整、flowType/family 聚合、Pattern 展示、统一媒体安全解析
5. **4.1-E 联合验收**：MCP 实际客户端连接、Web 与 MCP 结果一致性、损坏包/非法引用/路径逃逸测试、双 Golden Sample 回归、干净 checkout 安装运行

4.1-C 与 4.1-D 在契约冻结后可并行。

## 五、最终目标提醒

Batch 4.4 全新 UI 方案生成是最高业务优先级验证（候选：原创休闲解压游戏《海底珊瑚修复师》，
参考蚂蚁搬画关卡选择/教学 + 脆皮捏捏 HUD/拖动反馈/工具切换，海底主题原创）。
产出必须是完整 UI Design Package（含 previews/ 与 prototype/ 实际视觉交付物），
并建议做一组 AB Test（无知识库 AI 直接设计 vs MCP + Research + Design Skill）验证知识体系价值。

**评审核心提醒：不要再把大量时间投入采集完整度、数据库扩展或网站功能完善；两个 Golden Sample 已足以启动第一次设计能力验证。**
