# 数据标准（Data Standards）

资料包目录结构与 screen / flow / element / design 四类数据的格式定义。
机器可读数据用 JSON，人读笔记用 Markdown，两者必须保持一致。

## 目录结构

```text
game-research/<game-id>/
├── game.md               游戏基本信息与用途声明
├── manifest.json         采集清单与索引
├── screens/
│   ├── screens.md        逐屏人读笔记
│   ├── screens.json      机器可读界面数据（数组）
│   └── img/              SCR-<序号>-<slug>.png
├── flows/
│   └── flows.md          交互流程（人读版，含状态转换图）
├── design/
│   └── design.md         设计规范与模式总结
└── evidence/
    └── actions.jsonl     采集时的操作记录（一行一条 JSON）
```

## manifest.json

```json
{
  "gameId": "antpixelpuzzle",
  "source": "E:/path/to/build 或 https://...",
  "capturedAt": "2026-12-16",
  "tool": "pi-browser",
  "screens": ["SCR-001", "SCR-002"],
  "flows": ["FLOW-001", "FLOW-002"],
  "unexplored": [
    { "entry": "商店入口", "reason": "需要付费解锁" }
  ]
}
```

## Screen 格式（screens.json 数组元素）

```json
{
  "id": "SCR-003",
  "name": "Gameplay",
  "type": "gameplay",
  "screenshot": "img/SCR-003-gameplay.png",
  "viewport": { "width": 390, "height": 844 },
  "overlayOf": null,
  "flows": ["FLOW-001"],
  "elements": [
    { "id": "ELM-001", "type": "button", "name": "开始", "position": "bottom-center" },
    { "id": "ELM-002", "type": "progress", "name": "关卡进度", "position": "top-left" }
  ],
  "colors": { "primary": "#7cb342", "accent": "#ffb300", "background": "#211811" },
  "transitions": [
    { "trigger": "level_complete", "target": "SCR-004" },
    { "trigger": "level_failed", "target": "SCR-005" }
  ],
  "samplingNote": "核心玩法样本取第 1 关；第 2~720 关未逐一采集"
}
```

字段规则：
- `id`：`SCR-` 三位序号，全局唯一，顺序即采集顺序。
- `type`：`home` / `menu` / `gameplay` / `result-win` / `result-lose` /
  `shop` / `settings` / `onboarding` / `overlay` / `other`。
- `overlayOf`：浮层状态时指向底层 Screen 的 id，否则 null。
- `colors`：从截图视觉提取的代表性颜色（HEX，不带 alpha）。
- `transitions`：每条必须含 `trigger` 与 `target`；未验证的转换
  `target` 用 `"UNKNOWN"` 并加 `"verified": false`。

## Flow 格式（flows.md 每节）

```markdown
## FLOW-001 · 核心游戏流程

**进入条件**：从首页点击"开始"（SCR-001）
**分支**：胜利 → 结算；失败 → 重试

SCR-001 ──click_play──▶ SCR-002 ──select_level──▶ SCR-003
SCR-003 ──level_complete──▶ SCR-004
SCR-003 ──level_failed──▶ SCR-005 ──retry──▶ SCR-003
```

规则：
- 每个 Flow 一节，编号 `FLOW-` 三位序号。
- 转换箭头上的标签即 trigger，必须与 screens.json 的 transitions 一致。
- 未验证的转换标注 `[未验证]`。

## Element 格式（screens.json 内嵌）

```json
{ "id": "ELM-001", "type": "button", "name": "开始", "position": "bottom-center" }
```

`type` 枚举：`button` / `text` / `image` / `progress` / `dialog` /
`input` / `ad` / `list` / `toggle` / `other`。
`position` 用 `vertical-horizontal` 组合（如 `top-left` / `bottom-center`）。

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
（跨界面复用的模式：如"结算三连：全屏遮罩 + 星级 + 继续按钮"、
"每日入口红点"、奖励节奏等，每条注明出现的界面）
```

## actions.jsonl

采集时的操作流水，一行一条 JSON：

```json
{ "ts": "2026-12-16T11:20:33Z", "action": "click", "target": "开始按钮", "resultScreen": "SCR-002" }
{ "ts": "2026-12-16T11:21:02Z", "action": "screenshot", "target": "SCR-002", "resultScreen": "SCR-002" }
```

用途：还原探索路径、定位漏采的入口。`action` 枚举：
`click` / `type` / `scroll` / `wait` / `screenshot` / `back`。

## 校验

`scripts/validate.mjs <game-research-dir>` 检查：
- 必需文件存在（game.md / manifest.json / screens/screens.json / flows/flows.md / design/design.md）
- screens.json 是合法 JSON 数组，每项含 id/name/type/screenshot
- 每个 screenshot 指向存在的 img 文件
- transitions 的 target 均为已存在的 Screen id 或 "UNKNOWN"
- manifest 的 screens/flows 列表与实际条目一致

校验全部通过输出 `PASS`，否则逐条列出问题并以非零码退出。
