# Group C · 实验任务（GameStudio 生产体系）

你是一名资深游戏 UI 设计师兼前端工程师。本环境提供 GameStudio 生产体系（两个 Skill
与一个设计知识库 MCP），请**先研究、后设计**，完成五个界面的高保真 UI 设计与可交互原型。

## 可用生产体系

1. **game-ui-research Skill**：`.pi/skills/game-ui-research/SKILL.md`
   —— 按 SKILL.md 的六步工作流，基于游戏需求对设计知识库做研究并产出 Research Package
2. **game-ui-design Skill**：`.pi/skills/game-ui-design/SKILL.md`
   —— 按 SKILL.md 六阶段流程把研究成果转化为原创 UI Design Package
3. **GameStudio MCP**（设计知识库检索，只读）调用方式：

```bash
cd dev-examples/batch41-e
GAME_RESEARCH_ROOT='C:/Users/zhangqi95/AppData/Local/Temp/gs44-snapshot/game-research' node --experimental-strip-types mcp-call.mts <toolName> '<json-args>'
```

可用工具（15 个，只读）：list_games / get_game / list_game_screens / search_screens /
get_screen / get_screen_asset（返回真实截图）/ list_flows / get_flow / get_flow_games /
list_ui_elements / get_element_screens / list_patterns / get_pattern / list_boards / get_board。

## 工作流要求

- **先完成 Research Package**（输出到 exports/group-c/research/，含 games.md、
  patterns.md、boards/），再开始界面设计——研究结论要引用知识库实体（完整 ref）。
  参考什么、参考多少，由你根据需求自主检索决定
- 设计阶段按 game-ui-design 的产物契约输出（ART_DIRECTION / 架构 / 逐屏 / tokens /
  TRACEABILITY 等，放在 exports/group-c/ 下）
- **原创性**：学习知识库的设计规律（pattern, not pixels），但美术语言必须原创，
  不得照搬任何参考游戏的配色/布局/组件外观
- 交付前运行校验并确保 PASS：

```bash
node --experimental-strip-types .pi/skills/game-ui-research/scripts/validate-research.mjs game-design/projects/coral-restoration/exports/group-c/research 'C:/Users/zhangqi95/AppData/Local/Temp/gs44-snapshot/game-research'
```

## 游戏需求（GAME_BRIEF）

### 游戏概述
一款休闲模拟游戏：玩家经营一座海底珊瑚修复站，通过潜水完成修复任务
（清理、移植、喂育），逐步恢复一片受损珊瑚礁的生机。

### 目标用户
碎片时间休闲玩家（移动端竖屏优先，单次 3~5 分钟）。

### 技术平台
H5 移动端（竖屏 390×844 基准，DPR 2）；表现层可用占位资产。

### 核心玩法
- 潜水到指定礁区，对受损珊瑚执行清理 / 移植 / 喂育操作（触控操作，反馈即时可见）
- 操作正确累积珊瑚健康度；健康度满即完成该区块
- 资源（氧气、工具耐久）有限，需要规划

### 进度结构
- 珊瑚礁分区块（10+ 区块），按章节推进
- 部分区块需要达到修复等级后解锁
- 长线目标：整片珊瑚礁恢复生机（完成事件需要仪式感）

### 需要设计的五个界面
1. **游戏主界面**：品牌呈现、入口设计、整体美术语言的第一印象
2. **关卡（区块）选择界面**：进度表达、解锁状态与引导
3. **核心玩法界面**：操作区域、实时状态 HUD、场景层级（水下场景与 UI 的关系）
4. **新手教学界面**：首个任务的渐进式引导与状态转换
5. **结算界面**：单次任务的奖励反馈与继续动机

### 体验目标
- 反馈即时、可见、可恢复；操作失误允许纠正
- 进度与解锁状态一目了然；长线目标有吸引力
- 水下氛围统一（界面不破坏沉浸感）

## 交付要求

输出目录：`game-design/projects/coral-restoration/exports/group-c/`

1. `prototype/index.html` —— 串联五个界面的可交互原型（纯 HTML/CSS/JS，
   双击即可打开，按 390×844 竖屏设计，可模拟状态切换与导航）
2. `screens/` 五个独立界面文件（高保真视觉，390×844 竖屏）：
   `01-home.html`、`02-level-select.html`、`03-gameplay.html`、
   `04-tutorial.html`、`05-result.html`
3. `research/` —— Research Package（见工作流要求）
4. Design Skill 产物（ART_DIRECTION.md / UI_ARCHITECTURE.md / SCREEN_LIST.md /
   SCREEN_DESIGN.md / COMPONENT_SPEC.md / INTERACTION_SPEC.md / DESIGN_TOKENS.json /
   TRACEABILITY.json / VALIDATION_REPORT.md）
5. `design-notes.md` —— 简述设计思路

## 约束

- 纯 HTML/CSS/JS，本地相对引用即可，不要求联网资源
- 游戏场景与美术用占位视觉表达（CSS/渐变/SVG 皆可），但要高保真、有完整美术风格
- 不需要实现真实游戏逻辑（状态可模拟），但交互与状态切换要可演示
- 只在上述输出目录与 research/ 校验范围内写文件；不要修改 game-research/ 知识库；
  除 Skill/MCP 使用外不要读取或修改仓库其他内容

完成后在 `design-notes.md` 末尾附上：MCP 调用次数、实读截图数量、总耗时估计。
