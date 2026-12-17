# 数据标准（Data Standards）

资料包目录结构与 screen / state / element / flow / exploration / evidence
六类数据的格式定义。**JSON 是事实源，Markdown 是人读视图**，两者必须一致。

## 目录结构

```text
game-research/<game-id>/
├── game.md                游戏基本信息与用途声明
├── manifest.json          采集清单、版本、采集环境
├── exploration.json       探索进度与入口状态机
├── screens/
│   ├── screens.md         逐屏人读笔记（含状态变体）
│   ├── screens.json       机器可读界面数据（数组）
│   └── img/               主截图 + 状态变体截图
├── flows/
│   ├── flows.json         机器可读流程
│   └── flows.md           交互流程（人读版，含状态转换图）
├── design/
│   ├── design.md          设计规范与模式总结（人读版）
│   └── patterns.json      设计模式（v0.3 必需，机器可读，见下节）
└── evidence/
    ├── actions.jsonl      操作事件记录（JSONL）
    ├── shots/             辅助证据截图（转换验证、状态确认；不进 screens 索引）
    └── snapshots/         DOM 观测记录（DOM 游戏适用，Canvas 游戏可省略）
```

**图片归属规则**：`screens/img/` 只放正式 Screen/State 截图（必须全部被
screens.json 引用，validate 会检查孤立图片）；验证过程的辅助截图放
`evidence/shots/` 并以 ACT id 命名。

## manifest.json

```json
{
  "gameId": "antpixelpuzzle",
  "source": "E:/path/to/build 或 https://...",
  "capturedAt": "2026-12-16",
  "tool": "ego-browser",
  "interactionMode": "hybrid",
  "environment": { "viewport": { "width": 390, "height": 844 }, "dpr": 1 },
  "screens": ["SCR-001", "SCR-002"],
  "flows": ["FLOW-001"],
  "unexplored": [
    { "entry": "商店入口", "reason": "需要付费解锁" }
  ]
}
```

`environment` 记录采集时的 viewport 与 DPR（截图规范见 capture-profile.md）。
`tool` 固定为 `ego-browser`。
`interactionMode`：dom / canvas / hybrid——决定校验时是否要求 evidence/snapshots/
（dom 与 hybrid 至少一个 .txt 观测记录，canvas 可省略）。**v0.3 必需保留**（采集观测模式，
与 inputModes 语义正交，不得省略）。

**v0.3 新增三块结构化元数据（必需，缺失会被 validator 硬拒）**：

```json
{
  "classification": { "genre": ["casual"], "gameplay": ["squishy-interaction"] },
  "technology": { "engine": "unknown", "renderers": ["dom", "canvas2d"], "platform": ["web"] },
  "interaction": { "inputModes": ["pointer-click", "pointer-drag"] }
}
```

- `genre` / `gameplay` / `inputModes` 均为数组（开放枚举，游戏可同时具备多特征）
- `engine`："unknown" 合法——禁止从 Canvas 推断引擎
- `renderers` 闭枚举：dom / canvas2d / webgl（呈现技术，与输入无关）

## exploration.json

探索进度与入口状态机（中断恢复的依据）：

```json
{
  "entryScreen": "SCR-001",
  "entries": [
    { "id": "ENT-001", "screen": "SCR-001", "element": "开始游戏",
      "status": "explored", "result": "SCR-002" },
    { "id": "ENT-002", "screen": "SCR-001", "element": "设置",
      "status": "pending" },
    { "id": "ENT-003", "screen": "SCR-001", "element": "商店",
      "status": "blocked", "reason": "需要登录" }
  ],
  "metrics": {
    "explorationCoverage": 0.67,
    "successRate": 0.33
  }
}
```

状态枚举：`pending` / `explored` / `blocked` / `skipped` / `failed`。
`explored` 必填 `result`；`blocked` 与 `skipped` 必填 `reason`。
`metrics` 由 Agent 计算写入（探索覆盖率与成功采集率，定义见
exploration-rules.md）。

## Screen 格式（screens.json 数组元素）

```json
{
  "id": "SCR-003",
  "name": "Gameplay",
  "type": "gameplay",
  "screenshot": "img/SCR-003-gameplay-default.png",
  "viewport": { "width": 390, "height": 844, "dpr": 1 },
  "overlayOf": null,
  "flows": ["FLOW-001"],
  "states": [
    { "stateId": "STATE-003-01", "state": "disabled", "label": "道具耗尽",
      "sequence": 1, "screenshot": "img/SCR-003-gameplay-disabled.png",
      "note": "道具耗尽状态" }
  ],
  "elements": [
    {
      "id": "ELM-001",
      "type": "button",
      "name": "开始游戏",
      "position": "bottom-center",
      "bounds": { "x": 0.2, "y": 0.75, "width": 0.6, "height": 0.08 },
      "style": { "backgroundColor": "#7CB342", "textColor": "#FFFFFF", "shape": "rounded" },
      "interaction": { "type": "click", "target": "SCR-002" },
      "source": "visual"
    }
  ],
  "colors": { "primary": "#7cb342", "accent": "#ffb300", "background": "#211811" },
  "transitions": [
    { "trigger": "level_complete", "target": "SCR-004", "verified": true, "evidence": ["ACT-001"] },
    { "trigger": "level_failed", "target": "UNKNOWN", "verified": false }
  ],
  "samplingNote": "核心玩法样本取第 1 关；第 2~720 关未逐一采集"
}
```

字段规则：
- `id`：`SCR-` 三位序号，全局唯一，顺序即采集顺序。
- `type`：`home` / `menu` / `gameplay` / `result-win` / `result-lose` /
  `shop` / `settings` / `onboarding` / `overlay` / `other`。
- `overlayOf`：浮层状态指向底层 Screen 的 id，否则 null。
- `screenshot`：默认状态截图；状态变体放 `states` 数组，不新增 Screen。
- `states[].stateId`：`STATE-<screen序号>-<两位序号>`，Screen 内唯一。
- `states[].state` 枚举：`default` / `disabled` / `warning` / `empty` /
  `special` / `success` / `failure`。
- `states[].label`：人读状态名（多步序列必须写明第几步与内容）。
- `states[].sequence`：多步序列的顺序号（如教学弹窗第 N 步）。
- `transitions`：每条必须含 `trigger` 与 `target`；未验证的转换 `target`
  用 `"UNKNOWN"` 且必须 `"verified": false`；已验证的转换通过 `evidence`
  引用 actions.jsonl 的操作记录。
- 无法准确观察的 bounds/style 标记 `"source": "estimated"`，不得编造精确值。

## Element 格式（screens.json 内嵌，不建独立数据库）

- `id`：`ELM-` 三位序号，**Screen 内唯一**（跨 Screen 允许重号）。
- `type`：`button` / `text` / `image` / `progress` / `dialog` / `input` /
  `ad` / `list` / `toggle` / `other`。
- `position`：`vertical-horizontal` 组合（如 `top-left` / `bottom-center`）。
- `bounds`：相对坐标 0~1（x/y 为左上角，width/height 为宽高，相对游戏
  有效渲染区域），由 DOM `getBoundingClientRect()` 或截图视觉测量得出；
  视觉测量标 `"source": "visual"`，估算标 `"estimated"`。
- `interaction`：交互类型（click/drag/hold/key）与目标 Screen。
- `family`（v0.3 必需）：设计组件家族，推荐词表 primary_action / secondary_action /
  navigation / hud / floating_toolbar / progress_indicator / world_label / inventory_slot /
  dialog / stats_panel / tutorial_hint / advertisement / decoration / settings_control /
  game_board（场景/canvas 主体）；开放枚举可扩展。
- `layer`（v0.3 必需）：渲染层闭枚举 dom_overlay / webgl_scene / canvas2d / hybrid。
- `note`：标注备注（采集期观察说明）。

## Flow 格式（flows.json 数组元素）

```json
{
  "id": "FLOW-001",
  "name": "核心游戏流程",
  "entry": "SCR-001",
  "exits": ["SCR-004", "SCR-005"],
  "screens": ["SCR-001", "SCR-002", "SCR-003", "SCR-004", "SCR-005"],
  "status": "partially_verified"
}
```

- `flowType`（v0.3 必需）：标准分类，闭枚举 game_entry / core_gameplay_loop /
  level_selection / tutorial / pause_resume / result / retry / settings / navigation /
  interaction_feedback / custom（不强行归类时用 custom）。跨游戏聚合按此字段查询。
- `status`：`verified` / `partially_verified` / `unverified`。
- `note`：流程备注（未验证边界、例外情况）。
- 转换细节**只在 screens.json 的 transitions 中维护**（事实源单一），
  flows.json 只描述流程级摘要。

## actions.jsonl

操作事件流水，一行一条 JSON，`id` 全局唯一：

```json
{ "id": "ACT-001", "ts": "2026-12-16T11:20:33Z", "fromScreen": "SCR-001",
  "action": "click", "target": "ELM-001",
  "coordinate": { "x": 0.5, "y": 0.8 },
  "resultScreen": "SCR-002", "status": "success" }
```

- `action` 枚举：`click` / `type` / `drag` / `hold` / `key` / `scroll` /
  `wait` / `screenshot` / `back`。
- `coordinate` 为相对坐标（0~1）；canvas 游戏的键鼠操作也换算成相对坐标。
- `status`：`success` / `failed` / `uncertain` / `blocked`
  （blocked = 操作被游戏状态阻止，如 disabled 按钮——探索结论仍有效）。
- `backfilled`：true 表示该记录为事后补录（当时未记），必须保留此标记。
- Screen 的 `transitions[].evidence` 引用本文件的 `id`，说明哪些交互是
  实际操作验证过的。validate.mjs 做交叉校验：evidence 必须存在于本文件、
  fromScreen 必须与 transition 所属 Screen 一致、resultScreen 必须与
  target 一致。verified Flow 要求全部转换有有效证据。

## flows.md 与 screens.md

人读视图：flows.md 每个 Flow 一节（名称、进入条件、状态转换图、分支、
验证状态），screens.md 逐屏笔记（用途、元素、配色、状态变体、采样说明、
与其他界面的关系）。内容从 JSON 转写，**不得与 JSON 冲突**。

## patterns.json（v0.3 必需，design/ 下）

设计模式机器可读数组，由 design.md「设计模式」节结构化而来（design.md 保留人读版）：

```json
[
  {
    "id": "PAT-001",
    "name": "颜色即功能",
    "observation": "观察到的事实描述（与解读分开）",
    "interpretation": "设计解读（推断，可省略）",
    "evidence": {
      "screens": ["SCR-002"],
      "elements": ["SCR-002/ELM-019"],
      "actions": ["ACT-005"]
    },
    "observationConfidence": "high",
    "tags": ["color-coding", "core-mechanic"]
  }
]
```

- `id`：`PAT-` 三位序号。
- `observationConfidence`：high / medium / low——只表达**观察事实可信度**；
  跨游戏泛化能力由 Research Skill 研究期判定，不得混入此字段。
- `evidence.elements` 用 screen 作用域局部引用（`SCR-NNN/ELM-NNN`，同一 ELM id
  可跨 Screen 重号）。
- 动态行为模式必须补 `evidence.actions`（真实 ACT id）；静态视觉模式 screens 即可。
- 采集期允许缺省 patterns.json 之后再补吗？**不允许**——validator 已收紧为必需文件。

## design.md 结构

```markdown
# <游戏名> 设计规范

## 调色板
| 用途 | HEX | 出现界面 |
| --- | --- | --- |

## 字体与排版
（观察到的字号层级、字体风格）

## 布局网格
（区域划分规律：顶栏/主区/底栏、安全区、按钮热区大小）

## 动效观察
（转场方式、反馈动效、加载表现）

## 设计模式
（跨界面复用的模式，每条注明出现的界面）
```

## 校验

`scripts/validate.mjs <game-research-dir>` 采用两遍扫描（先收集全部 ID 再
检查引用），校验：必需文件、screens.json 类型与非空、id/引用合法性、
截图 PNG 有效性、路径边界、states/elements/bounds 范围、transition 的
UNKNOWN↔verified 约束、exploration 状态枚举、flows 引用、manifest 一致性。
