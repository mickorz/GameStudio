# GAME_DESIGN_MCP_SPEC — GameStudio 设计资料 MCP 接口规范

> 版本：0.1.0-draft（Batch 4.0 设计评审稿，编码前需评审通过）
> 数据源：`game-research/<gameId>/` 资料包（game-design-capture 产物）
> 性质：**只读检索层**。不生成设计文档、不修改 Golden Sample 原始证据。

## 一、定位与边界

| 职责 | 不职责 |
| --- | --- |
| 提供游戏设计资料的结构化检索 | 设计决策（Research Skill 负责） |
| 稳定引用（ref）与交叉获取 | UI 实现（Design Skill 负责） |
| 跨游戏对比查询 | 采集（game-design-capture 负责） |
| 分页与过滤 | 资料包写入（capture 负责） |

借鉴 Appllama 的能力组织方式，但数据源是**本地 Golden Sample**：
无鉴权、无 credits、无媒体 URL 过期（本地文件不过期）——这是相对
Appllama 的结构性优势。

## 二、数据模型

MCP 读取的数据单元与来源文件：

| 实体 | 来源文件 | 引用格式（ref） |
| --- | --- | --- |
| Game | `<gameId>/manifest.json` + `game.md` | `gameId` |
| Screen | `<gameId>/screens/screens.json` 数组元素 | `{gameId}/{screenId}`（如 `antpixelpuzzle/SCR-002`） |
| State | Screen 的 `states[]` 元素 | `{gameId}/{screenId}/{stateId}` |
| Element | Screen 的 `elements[]` 元素 | `{gameId}/{screenId}/{elementId}` |
| Flow | `<gameId>/flows/flows.json` 数组元素 | `{gameId}/{flowId}` |
| Pattern | `<gameId>/design/patterns.json`（见下） | `{gameId}/{patternId}` |
| Action 证据 | `<gameId>/evidence/actions.jsonl` | `{gameId}/{actionId}` |
| Exploration | `<gameId>/exploration.json` | 随 Game 返回 |

**screen_ref 握手机制**（对齐 Appllama 的 `app_id/screen_id`）：
用户或 Agent 在任何上下文粘贴 `{gameId}/{screenId}`（如
`antpixelpuzzle/SCR-002`），`get_screen(screen_ref)` 直接定位，并附带
同类 Screen 推荐（相似度规则见第四节）。

## 三、数据缺口与迁移要求（编码前置任务）

当前 Golden Sample 存在两个 MCP 无法结构化检索的缺口，**编码前必须补**：

1. **patterns.json 缺失**：设计模式目前是 design.md 的 Markdown 散文。
   新增 `<gameId>/design/patterns.json`：

```json
[
  {
    "id": "PAT-001",
    "name": "颜色与功能三重绑定",
    "observation": "盒子颜色=蚂蚁色=像素色，三重一致",
    "interpretation": "颜色承担玩法识别功能，降低认知负担",
    "evidence": { "screens": ["SCR-002"], "elements": ["ELM-019"] },
    "confidence": "high"
  }
]
```

   迁移来源：两个 Golden Sample 的 design.md 设计模式节
   （蚂蚁搬画 8 条、脆皮捏捏 8 条）。design.md 保留人读视图。

2. **manifest.gameType 缺失**：检索需要游戏分类字段。manifest 增加
   `"gameType"`（如 `puzzle` / `action` / `simulator`）与
   `"engine"`（`dom-canvas` / `three-webgl` / `cocos` ...）、
   `"interactionModes": ["click", "pointer-drag-hold"]`。
   两个 Golden Sample 补：antpixelpuzzle = puzzle/dom-canvas/click；
   crispy-squishy-3d = simulator/three-webgl/pointer-drag-hold。

## 四、工具契约（v1 只读，13 个工具）

| 工具 | 输入 | 输出 | 对应 Appllama |
| --- | --- | --- | --- |
| `list_games` | `query?`, `filters?: {gameType, engine, interactionMode}`, `sort?`, `limit=10`, `offset=0` | 游戏摘要数组（gameId/名称/类型/引擎/Screen 数/Flow 数/Pattern 数）+ total | `search_apps` |
| `get_game` | `gameId` | Game 全量：manifest/game.md 摘要/screens 概要/flows/patterns 计数/unexplored | `get_app` |
| `list_game_screens` | `gameId`, `flow?`, `type?`, `limit=10`, `offset=0` | Screen 摘要（id/name/type/screenshot 路径/状态数/元素数），**按 Flow journey 顺序** | `list_app_screens` |
| `search_screens` | `query`, `mode: "keyword"`, `filters?: {gameId, type, element, state}` | 跨游戏 Screen 检索（匹配 name/元素名/采样说明） | `search_screens` |
| `get_screen` | `screen_ref` | Screen 全量（states/elements/colors/transitions/evidence 摘要）+ **至多 5 个同类 Screen**（type 相同的其他游戏 Screen）+ 其 states 与 flows | `get_screen` |
| `list_flows` | `gameId?` | Flow 分类（跨游戏聚合：flow 名/所属游戏数） | `list_flows` |
| `get_flow_games` | `flowName` | 包含该 Flow 的游戏列表 | `get_flow_apps` |
| `get_flow` | `flowRef` | Flow 全量 + 成员 Screen 摘要 | （Appllama 无，因 flow 与 app 强绑定） |
| `list_ui_elements` | 无 | 元素类型 taxonomy + 跨游戏计数 | `list_ui_elements` |
| `get_element_screens` | `elementType` 或 `elementName` | 使用该元素的 Screen 列表 | `get_element_screens` |
| `list_patterns` | `gameId?`, `confidence?` | Pattern 数组（id/name/observation/confidence/games） | （GameStudio 特色） |
| `get_pattern` | `patternRef` | Pattern 全量（含 evidence 与 interpret-ation） | （GameStudio 特色） |
| `list_boards` / `get_board` | — | 研究收藏板（`game-design/projects/*/research/boards/`；v1 可为空） | `list_my_boards` / `get_board` |

**不做**（v1 明确排除）：写操作、语义向量检索（v1 为关键词匹配 +
字段过滤，语义检索标注为 v2 方向）、Golden Sample 的修改、设计文档生成。

## 五、查询规则

1. **关键词匹配**：`query` 对 name / 元素名 / samplingNote / flow 名做
   不区分大小写的包含匹配；多词 AND。v1 无分词、无语义。
2. **过滤**：全部过滤器为精确枚举匹配（gameType/engine/interactionMode/
   type/status）。
3. **排序**：默认按 gameId + Screen 序号（采集顺序）；`sort` 支持
   `screens`（Screen 数降序）/ `patterns`（Pattern 数降序）。**无商业
   排序字段**（Golden Sample 无下载量/收入数据），诚实标注。
4. **分页**：`limit`（默认 10，最大 50）+ `offset`。返回体带
   `{ total, offset, limit, items }`。（Appllama 用 cursor 是因为云端
   数据集变动；本地静态目录 offset 更简单可靠——有意偏离。）
5. **引用完整性**：所有返回的实体带 `ref` 字段；`get_screen` 返回的
   transitions 中 `evidence` 的 ACT id 附带 `actions` 原文摘录。
6. **verified 语义**：检索结果必须透出 `verified` / `status` / `confidence`
   字段——未经证实的资料不得伪装成已验证。

## 六、实现要点（Batch 4.1 约束）

- 传输：stdio MCP server（`@modelcontextprotocol/sdk`），Node.js ESM。
- 数据读取：直接读 `game-research/` 目录，**无缓存层**（本地文件读取
  毫秒级）；每次调用实时读盘，保证与资料包同步。
- 资料包注册：`game-research/` 下存在合法 `manifest.json` 的目录自动
  发现（validate.mjs PASS 的资料包才可注册——复用校验逻辑）。
- 错误信息写成可执行的指令（对齐 Appllama"错误即指令"）：如
  `"gameId 'xxx' 不存在。可用: antpixelpuzzle, crispy-squishy-3d"`。
- 测试：两个 Golden Sample 全工具遍历冒烟 + 空目录/非法 ref 反例。

## 七、验收标准（Batch 4.1）

- [ ] 13 个工具全部实现并对两个 Golden Sample 可用
- [ ] screen_ref 握手：粘贴 `crispy-squishy-3d/SCR-002` 可直接获取全量
- [ ] get_screen 返回的同类推荐合理（type 匹配）
- [ ] patterns.json 迁移完成（16 条 Pattern：蚂蚁搬画 8 + 脆皮捏捏 8）
- [ ] 全部返回体带 ref 与 verified/status 语义
- [ ] 反例：非法 gameId / 越界 offset / 空资料包，错误信息可执行
