---
name: game-design-capture
version: 0.3.0
display_name: 游戏设计资料采集
display_name_en: Game Design Capture
description: >
  Capture a runnable game (local build or URL) into a structured game-design
  research pack (screens, flows, elements, design patterns, Appllama-style).
  Use when the user wants to build a game reference library, record a game's UI
  screens and interaction flows, or turn a playable game into structured design
  assets for later spec generation.
description_zh: >-
  把可运行的游戏（本地构建或 URL）采集为结构化游戏设计资料包（screens 界面库、
  flows 交互流程、elements UI 元素、design 设计模式，Appllama 风格）。当用户需要
  建立游戏参考库、记录某款游戏的界面与交互流程、或将可玩的游戏转化为结构化设计
  资产时使用。
description_en: >-
  Capture a runnable game into a structured game-design research pack (screens,
  flows, elements, design patterns, Appllama-style). Use when building a game
  reference library, recording a game's UI screens and interaction flows, or
  turning a playable game into structured design assets.
---

# 游戏设计资料采集（Game Design Capture）

把一个可运行的游戏转化为 Appllama 风格的结构化设计资料包。核心价值：
资料库是 AI Agent 后续做竞品分析、生成需求文档的**证据层**——不是截图堆，
而是带触发条件的界面状态转换关系与可复用的设计模式。

## 能力边界

**负责**：
- 驱动浏览器运行游戏（本地构建或远程 URL）
- 采集界面截图并按规范命名、去重
- 分析界面的 UI 元素、配色、布局
- 提取交互流程（Screen 之间的状态转换，带触发条件）
- 按 `references/data-standards.md` 的目录与格式规范输出资料包
- 标记未探索、未验证的界面与流程

**不负责**：
- 游戏源码分析、功能需求提取、SDD 编写（这是 GAME_SPEC / 模板分析体系的事）
- 关卡内容全量采集（核心玩法只采样代表性关卡，资料库重点是 UI 与流程）
- 游戏的开发、修改、部署
- 资料库对外发布（产物含他人游戏截图，仅限内部参考）

## 输入

| 输入 | 必需 | 说明 |
| --- | --- | --- |
| 游戏入口 | 是 | 本地构建目录（自动起静态服务器）或可访问 URL |
| 游戏 ID | 是 | 资料包目录名，kebab-case（如 `antpixelpuzzle`） |
| 采集范围 | 否 | 指定重点流程/界面；缺省为主流程 + 关键分支 |

## 输出

`game-research/<game-id>/` 资料包，结构与各文件格式见
`references/data-standards.md`。完成后必须运行 `scripts/validate.mjs` 校验（v0.3 起硬校验：manifest 三块结构化元数据、
  Flow flowType、Element family/layer、design/patterns.json 均为必需——采集时直接产出，
  不要事后迁移）。

## 主流程

进入 `references/capture-flow.md`，按五阶段执行：
准备 → 探索采集（小闭环） → 界面分析 → 流程提取 → 设计提取与校验。
探索模式（DOM/Canvas）、判重三分与完成判定见 `references/exploration-rules.md`。

## 短规则（能力关键）

1. **浏览器操作一律用 ego-browser CLI**（`ego-browser nodejs <脚本>`，Windows 下写 UTF-8 .mjs 文件再用 `-e "await import('file:///...')"` 执行）；先跑 `ego-browser skill` 读最新用法指南。不引入 Playwright/Midscene 等外部依赖。页面必须在 ego lite 中打开（用户可同步浏览与接手操作），不用无头或脱离用户的浏览器；本约定同样适用于非采集场景（如预览 GameLamma 站点）。
2. **采集小闭环**：每个界面采集后立即持久化（截图 + screens.json 条目 +
   actions.jsonl + exploration.json 进度），不允许结束后批量补写——中断恢复依赖逐条落盘。
3. **判重三分**：分数变化/动画帧不新增；按钮禁用/特殊玩法状态存为 Screen 的
   state 变体；弹窗/结构变化新增 Screen（规则详见 exploration-rules.md）。
4. **Flow 不是截图排序**：每条转换必须带触发条件（`trigger`）与目标 Screen，
   已验证的转换引用 actions.jsonl 的操作证据。
5. **诚实标记**：未探索到的界面、未验证的流程必须在 exploration.json 与
   manifest 中显式标记，不得假装完整。
6. **代表性采样**：核心玩法过程只采代表性关卡样本（首关、典型中段、特殊
   机制关），并在 screens.md 标注采样策略。
7. 产物含他人游戏截图时，资料包根目录的 game.md 必须注明来源与仅限内部
   参考的用途声明。

## References

- [采集主流程](references/capture-flow.md) —— 五阶段执行流程、采集小闭环与边界处理
- [探索规则](references/exploration-rules.md) —— DOM/Canvas 双模式探索、入口状态机、完成判定
- [截图规范](references/capture-profile.md) —— viewport、裁剪、状态截图与坐标系统
- [数据标准](references/data-standards.md) —— 目录结构、screen/state/element/flow/design 格式定义
- [scripts/dedup.mjs](scripts/dedup.mjs) —— 截图 SHA-256 去重与尺寸读取
- [scripts/validate.mjs](scripts/validate.mjs) —— 资料包结构校验（完成后必跑）
