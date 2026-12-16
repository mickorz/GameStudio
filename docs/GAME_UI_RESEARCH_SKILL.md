# GAME_UI_RESEARCH_SKILL — 游戏设计研究 Skill 设计稿

> 版本：0.1.0-draft（Batch 4.0 设计评审稿）
> 落地形态：`.agents/skills/game-ui-research/`（Batch 4.2 编码时转正式 skill）
> 对标：Appllama `appllama-usage`（研究引擎）
> 依赖：GameStudio MCP（GAME_DESIGN_MCP_SPEC.md），未连接 MCP 时降级为
> 直接读 `game-research/` 目录（证据基础弱化，纪律不弱化）

## 一、能力陈述

本 Skill 在**需要为新游戏设计收集参考资料**时使用：跨多个 Golden Sample
检索、对比、提炼设计模式，产出结构化研究报告（research boards），供
game-ui-design Skill 消费。

一句话：**研究决定参考什么；设计决定如何构建；MCP 提供检索能力。**

## 二、三种研究方法（对齐 Appllama 三 playbook）

| 方法 | 触发 | 产出 |
| --- | --- | --- |
| **A · 从零设计新游戏** | "做一个 X 类型的游戏" | 参考游戏 shortlist + 关键 Screen 研究笔记 + 跨游戏 patterns + 设计建议清单 |
| **B · 改进已有界面** | "把这个界面做得更好" | 该界面类型的跨游戏对照研究 + 当前界面差距分析 + 具体改进建议 |
| **C · 专项研究（Flow / Element）** | "研究结算界面的设计模式" / "研究 HUD 进度表达" | 该 Flow/Element 的跨游戏实例汇编 + 共性与差异 + 采用建议 |

## 三、参考游戏选择策略（跨游戏对照，非单游戏）

对齐 Appllama 的核心原则：**研究 3~5 个同类产品，找共性、差异和机会**，
而不是只看一个。

选择顺序：
1. **玩法匹配**优先（puzzle / simulator / action...）——`list_games(filters.gameType)`
2. **交互方式**次之（click / pointer-drag-hold）——HUD 与反馈设计的相关性最高
3. **引擎**参考价值最低（视觉风格与引擎无关）——仅作背景信息
4. 已有 research boards 优先（`list_boards`——用户为任务预先策划的收藏）
5. 样本不足时诚实标注：`n<3` 时报告"参考样本不足，结论置信度降低"，
   不伪造跨游戏对照。

## 四、研究流程（方法 A 全流程，B/C 为子集）

### 步骤 1 · Shortlist
`list_games` → 按策略筛 3~5 个 → 写 `research/<topic>/apps.md`
（每个游戏：名称/类型/Screen 数/Flow 数/入选理由/排除理由）。

### 步骤 2 · 深入研究关键 Screen
`list_game_screens` + `get_screen` 逐屏研究（含 states 变体）：
- 界面用途、布局骨架、信息层级
- **提取 pattern，不照搬像素**：布局骨架、控制选择、间距节奏、主 CTA
  位置、进度表达方式、反馈机制
- 逐屏笔记写入 `research/<topic>/<game>/screens.md`

### 步骤 3 · Flow 对照
`list_flows` + `get_flow`：同一 Flow 在不同游戏中的步骤序列对比
（如"核心玩法循环"在蚂蚁搬画 vs 脆皮捏捏中的状态差异）。

### 步骤 4 · Element 对照
`list_ui_elements` + `get_element_screens`：同一 UI 组件家族在不同
游戏中的实现差异（HUD 进度条的三种表达）。

### 步骤 5 · 跨游戏综合
写 `research/<topic>/patterns.md`：共性（多数游戏采用）/ 差异（分歧点
及各自的理由推断）/ 机会（当前样本未覆盖的方案）。
每条 pattern 带来源引用（screen_ref / pattern_ref）。

### 步骤 6 · 交付
研究报告 + boards 归档（`game-design/projects/<new-game>/research/`），
显式列出：采用了哪些 pattern（附 ref）、拒绝了哪些 pattern（附理由）、
样本未覆盖的盲区。

## 五、产物契约

```text
game-design/projects/<new-game>/research/
├── apps.md                 shortlist：候选游戏、入选/排除理由
├── <gameId>/
│   ├── screens.md          逐屏研究笔记（id/name/flow/elements/colors）
│   └── img/                研究过程引用的截图（复制自 Golden Sample）
├── patterns.md             跨游戏综合（含 ref 引用）
└── boards/
    └── <topic>.json        收藏板（ref 数组 + 研究结论）
```

**降级模式**（MCP 未连接）：直接读 `game-research/` 的 JSON 与截图，
其余流程不变；产出标注"基于直接文件读取，未经 MCP 检索"。

## 六、规则

1. **研究先于设计**：本 Skill 的产出是 game-ui-design 的强制输入。
   没有研究报告就画界面 = 违反流程（对齐 Appllama 的
   study-before-you-draw 最高准则）。
2. **禁止 harvest**：不做与任务无关的全库扫荡（对齐 Appllama 条款）。
3. **引用可追溯**：每个结论必须带 screen_ref/pattern_ref；推断与观察
   分开标注（对齐 Golden Sample 的 confidence 规范）。
4. **样本不足要坦白**：n<3 时降低结论置信度并显式说明。
