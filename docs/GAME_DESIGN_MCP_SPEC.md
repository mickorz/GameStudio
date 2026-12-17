# GAME_DESIGN_MCP_SPEC — GameStudio 设计资料 MCP 接口规范

> 版本：0.2.2（4.1-B.0 契约修正版；0.2.1 后按 4.1-A 评审 P0-1/P0-2/P1-1/P1-2 收口）
> 数据源：`game-research/<gameId>/` 资料包（game-design-capture 产物）
> 性质：**只读检索层**。不生成设计文档、不修改 Golden Sample 原始证据、不承担设计决策。

## 零、数据模型（M1/M2/M3/M4）

### Game 元数据：四维度独立建模（M1）

不再用单一 `gameType`/`interactionMode` 混合维度承担分类。manifest 新增 `classification` /
`technology` / `interaction` 三个独立块（`interactionMode` 保留为必需的采集观测模式字段，
语义见下方规则；不再是唯一的交互描述）：

```json
{
  "gameId": "crispy-squishy-3d",
  "classification": {
    "genre": ["casual", "simulation"],
    "gameplay": ["creative-sandbox", "squishy-interaction"]
  },
  "technology": {
    "engine": "three.js",
    "renderers": ["dom", "webgl"],
    "platform": ["web"]
  },
  "interaction": {
    "inputModes": ["pointer-click", "pointer-drag", "pointer-hold"]
  }
}
```

规则：
- `genre` / `gameplay` / `inputModes` 均为**数组**（游戏可同时具备多特征）。
- `engine: "unknown"` 是合法值——**禁止从 Canvas 推断引擎**（蚂蚁搬画示例）。
- `renderers` 描述呈现技术（dom/canvas2d/webgl），与玩家输入无关。
- `interactionMode`（dom/canvas/hybrid）是**必需的采集观测模式字段**（P1-2）：
  语义与 `interaction.inputModes`（玩家输入方式）正交，不得互相替代——
  dom/hybrid 模式驱动 DOM snapshot 证据要求（见 game-design-capture 采集契约），
  迁移到结构化元数据后仍须保留，否则证据要求会被绕过。

### Flow 标准分类（M2）

flows.json 每个 Flow 增加 `flowType` 字段（保留原始 `name`）：

| flowType | 含义 |
| --- | --- |
| `game_entry` | 进入游戏 |
| `core_gameplay_loop` | 核心玩法循环 |
| `level_selection` | 关卡选择 |
| `tutorial` | 新手教学 |
| `pause_resume` | 暂停与恢复 |
| `result` | 结算 |
| `retry` | 重试 |
| `settings` | 设置 |
| `navigation` | 页面导航 |
| `interaction_feedback` | 单次交互反馈 |
| `custom` | 不属于以上（允许，不强行归类） |

跨游戏 Flow 聚合（`get_flow_games`）按 `flowType` 查询，不按名称字符串。

### Element 分类（M3）

Element 三字段分层，不把 HUD 与 button 混成同级：

```json
{
  "id": "ELM-001",
  "type": "button",
  "family": "primary_action",
  "layer": "dom_overlay",
  "name": "开始游戏"
}
```

- `type`：实际元素类型（button/progress/dialog/canvas-region/...）。
- `family`：设计组件家族（primary_action/hud/floating_toolbar/
  progress_indicator/world_label/inventory_slot/...，开放枚举）。
- `layer`：渲染层（dom_overlay/webgl-scene/canvas2d/hybrid）。

**sceneObjects 扩展点**：Three.js 可交互 3D 物体暂不引入 Element
（Batch 3 实战确认的表达力缺口）。Schema 预留顶层实体
`sceneObjects[]`（object/name/screenProjectBounds/interactions），
v1 不实现，数据结构文档中标注 reserved。

### Pattern Schema（M4）

`<gameId>/design/patterns.json`（新必需文件，4.1-B 完成迁移后强制）：

```json
[
  {
    "id": "PAT-001",
    "name": "颜色与功能三重绑定",
    "observation": "盒子颜色=蚂蚁色=像素色，三重一致",
    "interpretation": "颜色承担玩法识别功能，降低认知负担",
    "evidence": { "screens": ["SCR-002"], "elements": ["SCR-002/ELM-019"] },
    "observationConfidence": "high",
    "tags": ["color-coding", "onboarding"]
  }
]
```

可信度语义分离（F2）——观察可信度、适用性、泛化能力是三个不同阶段的概念，
不得合并为一个 `confidence` 字段：

| 字段 | 所属阶段 | 含义 |
| --- | --- | --- |
| `observationConfidence` | 采集期（patterns.json，本包内） | 观察事实可信度（截图/DOM 证据充分 → high） |
| `relatedPatternRefs` + `matchReasons` | 检索期（MCP `get_pattern` 返回） | 候选相关模式及判定原因（按 name/tag 确定性检索；**标签重合只是候选相关，不代表同一规律已验证**） |
| `crossGameSupport` | 研究期确认后回填 | 确认支持同一设计规律的独立游戏数（Research Skill 结合截图、适用条件与操作证据核查候选后填写；未确认时 MCP 返回 null） |
| `applicability` / `generalizationConfidence` | 研究期（Research Skill 产出） | 对当前目标游戏的适用程度 / 跨游戏泛化能力（≥3 独立游戏 → high） |

patterns.json 是单游戏包内文件，**不再携带 `games` 字段**（跨游戏归属由 MCP 聚合层
计算并随检索结果透出）；`tags` 为可选开放标签。`evidence.elements` 使用
**screen 作用域局部引用**（`SCR-NNN/ELM-NNN`，P0-2）——同一 ELM id 可能出现在多个
Screen，裸 ELM id 有歧义；MCP 对外返回完整引用 `{gameId}/{screenId}/{elementId}`。

编码前置迁移任务：两个 Golden Sample 的 design.md 模式节 →
patterns.json（蚂蚁搬画 8 条 + 脆皮捏捏 8 条），逐条核对 evidence。
design.md 保留人读视图。

## 一、定位与边界

| 职责 | 不职责 |
| --- | --- |
| 提供游戏设计资料的结构化检索 | 设计决策（Research Skill 负责） |
| 稳定引用（ref）与交叉获取 | UI 实现（Design Skill 负责） |
| 跨游戏对比查询 | 采集（game-design-capture 负责） |
| 分页与过滤、媒体读取 | 资料包写入（capture 负责） |

本地资料作为唯一事实源；无鉴权、无 credits、无媒体 URL 过期。

## 二、引用机制（ref）

| 实体 | ref 格式 |
| --- | --- |
| Game | `{gameId}` |
| Screen | `{gameId}/{screenId}` |
| State | `{gameId}/{screenId}/{stateId}` |
| Element | `{gameId}/{screenId}/{elementId}` |
| Flow | `{gameId}/{flowId}` |
| Pattern | `{gameId}/{patternId}` |
| Action 证据 | `{gameId}/{actionId}` |

screen_ref 握手：用户/Agent 粘贴 `crispy-squishy-3d/SCR-002` →
`get_screen(screen_ref)` 直接定位。

## 三、媒体读取机制（M5）

Research 的核心依赖视觉分析，MCP 必须让 Agent **真正看到截图**：

1. `get_screen` 返回元数据 + 主截图（MCP Image Content，base64 PNG）。
2. State / 变体截图通过稳定 `assetRef` 获取：
   `get_screen_asset(assetRef = "{gameId}/{screenId}/{stateId}/screenshot")`。
3. 图片以 MCP Image Content 返回（不返回本机绝对路径——本机路径对
   远程 Agent 无意义）。
4. 所有资产读取限制在 `game-research/<gameId>/` 内（见第八节安全边界）。

## 四、工具契约（15 个只读工具，M7；F1 正式计数）

每个工具的输入/输出 JSON Schema 在 Batch 4.1-A（数据模型冻结）中
以独立 schema 文件交付。此处为契约摘要。

| # | 工具 | 输入摘要 | 输出摘要 |
| --- | --- | --- | --- |
| 1 | `list_games` | `query?`, `filters?: {genre, gameplay, engine, renderer, inputMode}`, `sort?: "screens"\|"patterns"`, `limit=10`, `offset=0` | `{ items: GameSummary[], total, limit, offset }` |
| 2 | `get_game` | `gameId` | `{ ref, data: { manifest, gameMd, counts, unexplored }, evidenceStatus }` |
| 3 | `list_game_screens` | `gameId`, `flowId?`, `type?`, `limit=10`, `offset=0` | journey 顺序 Screen 摘要 + 分页 |
| 4 | `search_screens` | `query`, `filters?: {gameId, type, elementFamily, state}`, `limit`, `offset` | 跨游戏 Screen 检索 |
| 5 | `get_screen` | `screenRef` | `{ ref, data: Screen 全量, relatedScreens: RelatedScreen[], evidenceStatus }` |
| 6 | `list_flows` | `gameId?`, `flowType?` | Flow 分类聚合（含跨游戏计数） |
| 7 | `get_flow` | `flowRef` | `{ ref, data: Flow 全量, memberScreens }` |
| 8 | `get_flow_games` | `flowType` | 含该 flowType 的游戏列表（**按类型聚合，非名称匹配**） |
| 9 | `list_ui_elements` | 无 | Element type/family taxonomy + 跨游戏计数 |
| 10 | `get_element_screens` | `family` 或 `type` | 使用该元素的 Screen 列表 |
| 11 | `list_patterns` | `gameId?`, `confidence?` | Pattern 摘要数组 |
| 12 | `get_pattern` | `patternRef` | Pattern 全量（observation/interpretation/evidence/confidence） |
| 13 | `list_boards` | 无 | 研究收藏板列表（`game-design/projects/*/research/boards/`） |
| 14 | `get_board` | `boardId`（`<projectId>/BOARD-NNN`） | Board 全量 |
| 15 | `get_screen_asset` | `assetRef`（`{gameId}/{screenId}/[/{stateId}]/screenshot`） | 截图资产（MCP Image Content，base64） |

**统一返回结构**：
- 列表：`{ items: [], total, limit, offset }`
- 单实体：`{ ref, data: {}, evidenceStatus }`——`evidenceStatus` 为
  `verified / partially_verified / unverified` 的聚合表达；底层保留原始
  `status` / `verified` / `confidence` 字段，不合并模糊。
- 空结果：`{ items: [], total: 0, ... }`（非错误）。
- 错误：**错误信息必须可执行**（如 `"gameId 'xxx' 不存在。可用:
  antpixelpuzzle, crispy-squishy-3d"`）。

## 五、relatedScreens 可解释匹配（M6）

`get_screen` 的同类推荐改为确定性多维度匹配（v1 不用向量检索）：

| 匹配维度 | 优先级 | 数据来源 |
| --- | --- | --- |
| Flow 用途相同（flowType） | 高 | flows.json |
| Element Family 相似 | 高 | screens.json elements |
| 游戏玩法相似（gameplay） | 高 | manifest.classification |
| 输入方式相似（inputModes） | 中 | manifest.interaction |
| 渲染方式相似（renderers） | 中 | manifest.technology |
| Screen type 相同 | 低 | screens.json type |

返回每条附 `matchReasons: ["core_gameplay_loop", "floating_toolbar", ...]`。
**无足够相似资料返回空数组**，不为凑数推荐低相关页面。

## 六、查询规则

1. 关键词匹配：name / 元素名 / samplingNote / flow 名，不分大小写包含
   匹配，多词 AND。v1 无分词、无语义检索（标注 v2 方向）。
2. 过滤：枚举精确匹配（genre/gameplay/engine/renderer/inputMode/type/
   family/status）。
3. 排序：默认 gameId + 采集顺序；`sort: "screens"|"patterns"` 按数量
   降序。**无商业表现排序**（无下载量数据，诚实标注）。
4. 分页：`limit`（默认 10，最大 50）+ `offset`。返回体带
   `{ total, offset, limit, items }`。
5. **verified/status/confidence 语义透出**：检索结果不得隐藏证据状态。

## 七、安全边界（M8）

```
GAMESTUDIO_ROOT
    └── game-research/
         ├── antpixelpuzzle/
         └── crispy-squishy-3d/
```

- 所有工具仅通过合法 `gameId` 和已验证 ref 访问数据。
- 禁止 `../` 路径穿越与绝对路径注入；resolve 后必须位于
  `GAMESTUDIO_ROOT/game-research/` 内。
- 不跟随逃逸到根目录外的符号链接。
- MCP 参数不接受任意文件路径（媒体读取走 assetRef）。
- 资料包注册复用 `validateGamePackage()`（与 CLI validate.mjs 同一校验
  函数，单一事实源）；**无效资料包跳过并报告原因**，不阻塞整个 MCP。

## 八、实现要点（Batch 4.1-C 约束）

- 传输：stdio MCP（`@modelcontextprotocol/sdk`），Node.js ESM。
- 数据读取：实时读盘（无缓存层），与资料包同步。
- 资料包自动发现：`game-research/` 下 validateGamePackage() PASS 的目录。
- 启动报告：可用 gameId 列表 + 跳过的损坏资料包及原因。

## 九、验收标准（Batch 4.1-C 实现，4.1-E 联合验收）

- [ ] 15 个工具实现，两个 Golden Sample 全工具遍历可用
- [ ] screen_ref 握手 + assetRef 媒体读取（Image Content 实际可看）
- [ ] relatedScreens 带可解释 matchReasons
- [ ] patterns.json 迁移完成（16 条，逐条核对 evidence）
- [ ] manifests 补齐四维元数据
- [ ] 路径穿越 / 非法 ref / 损坏资料包反例测试
- [ ] 全部返回体带 ref 与 evidenceStatus
