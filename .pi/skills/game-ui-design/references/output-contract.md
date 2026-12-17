# UI Design Package 输出契约

产出位置：`game-design/projects/<projectId>/`（projectId = 目标游戏 id）

```text
<projectId>/
├── GAME_BRIEF.md              需求（输入，只读）
├── research/                  Research Package（输入，只读）
├── ART_DIRECTION.md           原创美术方向（主题/色彩体系/材质/字体/形状语言，先于界面设计）
├── UI_ARCHITECTURE.md         界面结构、导航、HUD 分层、状态与流程
├── SCREEN_LIST.md             全部 Screen 及状态矩阵（含未实现标记）
├── SCREEN_DESIGN.md           逐屏：布局、元素、bounds（相对坐标）、配色、动效
├── COMPONENT_SPEC.md          可复用组件规格（props/状态/行为）
├── INTERACTION_SPEC.md        输入归属表、pointer 生命周期、穿透规则
├── DESIGN_TOKENS.json         机器可读设计变量（与原型实际值一一对应）
├── TRACEABILITY.json          决策 → 证据链（无孤儿决策）
├── VALIDATION_REPORT.md       Runtime Validation Loop 记录（截图引用 + finding + 修正）
├── previews/                  L1/L2 视觉稿（每目标 Screen ≥1 张）
└── prototype/
    └── index.html             L3 可交互原型（单文件 HTML+CSS+JS）
```

## 一致性矩阵（validate-design.mjs 机检）

| 检查 | 规则 |
| --- | --- |
| 文档齐全 | 上表 ART_DIRECTION~VALIDATION_REPORT 全存在 |
| SCREEN_LIST ↔ SCREEN_DESIGN | SCREEN_LIST 每屏在 SCREEN_DESIGN 有对应小节 |
| SCREEN_LIST ↔ previews | 已实现屏在 previews/ 有同名视觉稿 |
| DESIGN_TOKENS ↔ prototype | prototype 引用的颜色/间距/圆角值与 tokens 一致（抽取比对） |
| TRACEABILITY 无孤儿 | 每个 decisionId 唯一且含 target + ≥1 basis；target 是 SCREEN_LIST 内屏或全局 |
| 输入只读 | research/ 与 GAME_BRIEF.md 的哈希在 VALIDATION_REPORT 登记，交付时复算一致 |
| 模糊内容标记 | 文档中 assumption/open-question/needs-confirm 显式标记（允许存在，不允许未标记） |

## 交开发 Agent 消费约定

- DESIGN_TOKENS.json 是颜色的唯一事实源（原型只是应用）
- COMPONENT_SPEC + prototype 一起读：规格定义行为，原型演示行为
- INTERACTION_SPEC 的输入归属表是开发实现事件绑定的顺序依据
