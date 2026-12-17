# GAME_UI_RESEARCH_SKILL — 游戏设计研究 Skill 设计稿

> 版本：0.2.2（4.1-B.0 契约修正版；0.2.1 后按评审 F3/P1-1 收口）
> 落地形态：`.agents/skills/game-ui-research/`（Batch 4.2 编码时转正式 skill）
> 对标：Appllama `appllama-usage`（研究引擎）
> 依赖：GameStudio MCP（GAME_DESIGN_MCP_SPEC.md）；未连接 MCP 时以 direct-file
> 方式直接读 `game-research/` 目录——访问方式不同，证据质量相同（见第六节 R4），
> 纪律不弱化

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

选择顺序（无明确目标时的默认，明确目标时按下表动态调整权重）：
1. **玩法匹配**优先（puzzle / simulator / action...）——`list_games(filters)`
2. **交互方式**次之（click / pointer-drag-hold）——HUD 与反馈设计的相关性最高
3. **引擎**参考价值最低（视觉风格与引擎无关）——仅作背景信息
4. 已有 research boards 优先（`list_boards`——用户为任务预先策划的收藏）
5. 样本不足时诚实标注：见第四节置信度规范。

## 四、研究流程（方法 A 全流程，B/C 为子集）

### 步骤 1 · Shortlist
`list_games` → 按策略筛 3~5 个 → 写 `research/<topic>/games.md`
（每个游戏：名称/类型/Screen 数/Flow 数/入选理由/排除理由）。

### 检索权重动态调整（R1）

明确研究目标时，按目标调整检索优先级（先理解要研究的问题，再决定去哪找参考）：

| 研究目标 | 检索权重优先级 |
| --- | --- |
| 整体 UI 架构 | 玩法类型 → 游戏模式 → 渲染架构 |
| 单个 Screen | Screen 用途 → 信息层级 → 玩法类型 |
| Flow | Flow 类型（flowType） → 玩法机制 → 交互方式 |
| Element | 组件家族（family） → 交互方式 → 渲染方式 |
| 技术实现 | 引擎 → 渲染方式 → 输入系统 |

例：研究 3D 游戏的结算界面，最值得参考的可能是其他游戏中设计出色的
结算界面，而非同属 3D 模拟的产品。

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

## 五、置信度规范（R2）

区分两个概念：**观察事实是否可信** 与 **设计规律能否跨游戏泛化**。

| 指标 | 含义 |
| --- | --- |
| Observation Confidence | 观察事实的可信度（截图/DOM 证据 → high） |
| Cross-Game Support | 支持该模式的独立游戏数量（同一游戏的多个 Screen 不重复计数） |
| Applicability | 对当前目标游戏的适用程度（low/medium/high） |
| Generalization Confidence | 能否推广到其他游戏（≥3 游戏 → high；1~2 → low） |

示例：

```json
{
  "pattern": "工具栏动词化交互",
  "observationConfidence": "high",
  "supportingGames": 1,
  "generalizationConfidence": "low",
  "applicability": "medium"
}
```

注意：同一游戏的多个 Screen 不能当成多个独立游戏样本——它只证明该
游戏采用了某种设计方式，不证明该方式已被多个产品验证。

MCP 返回的 `relatedPatternRefs` 只是**候选相关**（按 name/tag 确定性检索，附
matchReasons）：标签重合不等于验证了同一设计规律。Research Skill 必须结合
实际截图、适用条件与操作证据逐条核查候选，确认后才计入 `crossGameSupport`；
相关性不等于设计规律已被验证（P1-1）。

## 六、产物契约

```text
game-design/projects/<new-game>/research/
├── games.md                shortlist：候选游戏、入选/排除理由
├── <gameId>/
│   ├── screens.md          逐屏研究笔记（id/name/flow/elements/colors）
│   └── img/                引用的截图（复制自 Golden Sample，文件名保留源 screenRef：SCR-xxx-*.png，来源关系见 boards）
├── patterns.md             跨游戏综合（含 ref 引用）
└── boards/
    └── <topic>.json        收藏板（board schema 见下）
```

**Board Schema（R3）**：boards/<topic>.json 保存 ref 与研究依据，不只存 ref。
`boardId` 格式为 `<projectId>/BOARD-NNN`（projectId 作用域，跨项目唯一，
避免不同设计项目都生成 BOARD-001 后无法唯一定位）：

```json
{
  "boardId": "coral-restoration/BOARD-001",
  "projectId": "coral-restoration",
  "topic": "3D Casual Game UI",
  "createdAt": "2026-12-16",
  "accessMethod": "mcp",
  "selection": {
    "strategy": "flow-first",
    "targetGameTypes": ["casual", "simulation"]
  },
  "references": [
    {
      "ref": "crispy-squishy-3d/SCR-002",
      "role": "primary",
      "reason": "包含实时交互与工具栏"
    }
  ],
  "limitations": ["目前只有一个相关 3D 样本"]
}
```

**访问方式语义（R4）**：MCP 未连接时直接读 `game-research/` 的 JSON 与
截图，标注 `accessMethod: direct-file`——不是降级：直接读取的仍是同一
份已验证的 Golden Sample，证据本身不变；MCP 是访问方式，不是证据质量
的决定因素。

## 七、规则

1. **研究先于设计**：本 Skill 的产出是 game-ui-design 的强制输入。
   没有研究报告就画界面 = 违反流程（对齐 Appllama 的
   study-before-you-draw 最高准则）。
2. **禁止 harvest**：不做与任务无关的全库扫荡（对齐 Appllama 条款）。
3. **引用可追溯**：每个结论必须带 screen_ref/pattern_ref；推断与观察
   分开标注（对齐 Golden Sample 的 confidence 规范）。
4. **样本不足要坦白**：按置信度规范区分观察事实与泛化能力，显式说明。
