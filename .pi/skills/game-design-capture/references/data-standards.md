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
│   └── design.md          设计规范与模式总结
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
（dom 与 hybrid 至少一个 .txt 观测记录，canvas 可省略）。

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

- `status`：`verified` / `partially_verified` / `unverified`。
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
