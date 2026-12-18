# 研究短名单 · 珊瑚修复站（coral-restoration）

## 研究问题（从 GAME_BRIEF 拆解）

1. **主界面架构**：休闲游戏的 Home 承担什么职责（品牌 / 入口 / 模式选择）？信息层级如何组织？
2. **关卡选择与进度**：选关界面如何表达进度、解锁状态与引导？锁定卡如何设计？
3. **核心玩法 HUD**：场景（canvas/webgl）与 UI 的分层关系？资源/状态 HUD 的组织方式？工具栏怎么排？
4. **新手教学**：渐进式引导有哪些形态（强制弹窗序列 / 引导气泡 / 自解释控件）？如何选择与转换？
5. **结算与仪式感**：完成事件的反馈与奖励如何呈现？长线目标如何维持吸引力？
6. **输入与反馈**：触控词汇（click/drag/hold）与即时反馈如何映射？
7. **反模式避坑**：知识库标注了哪些「可改进点」？

## 研究级别：B

- 判定依据：9 Screen × 3 游戏（antpixelpuzzle 4 + plop-toys 3 + crispy-squishy-3d 2；State 截图不计独立 Screen）。
- 未达 A 级线（≥10 Screen）：知识库总量即 9 屏，属全集研究而非抽样，但样本基数小，泛化结论均按 medium 置信对齐。

## 入选（全集 3 包，全部入选）

- **antpixelpuzzle** —— 唯一带「关卡选择网格 + 锁定卡 + 教学弹窗序列」的包，直接对应界面 1/2/4；verified；盲区：结算界面、提示消耗、第 2 关后机制（manifest unexplored 明示）。
- **crispy-squishy-3d** —— 唯一 hybrid 渲染（WebGL 场景 + DOM overlay）包，HUD 分层、统计面板、恢复工具栏证据最全，对应界面 3；verified；盲区：制作流程内页、收藏库内页。
- **plop-toys** —— 解锁链 / 升级环 / 进度指示 / 模式切换（zen / night）证据，对应界面 2 的进度表达与界面 5 的仪式感线索；partially_verified（竖屏部分状态未命中，横屏归档）。

## 排除

- 无（知识库全部 3 包均与本任务玩法/交互相关，无低相关包凑数问题）。

## 关键盲区（如实声明，不凑数）

1. **结算界面零覆盖**：antpixelpuzzle unexplored 明示「关卡完成/失败结算界面，需要实际通关第 1 关，本次采集未到达」；plop-toys「Garden 终局竖屏画面依赖 L5 达成」未采集。→ 界面 5 的研究输入仅来自升级/解锁旁证，主设计来源将是 requirement + invention（见 patterns.md P8）。
2. **倒计时类资源 HUD 未覆盖**：参考样本的 HUD 均为计数/百分比型（蚂蚁盒数、破损%），无氧气条这类随时间消耗的资源条。→ 界面 3 资源条设计为修改采用（见 patterns.md P3）。
3. **水下主题零覆盖**：三款参考分别为像素工坊 / 3D 工坊 / 明亮花园，无水下场景。→ 美术语言整体属 invention（设计 Skill 职责）。
4. **plop-toys 部分Pattern 名称与 observation 错位**（PAT-001 与 PAT-004 名称与正文不符，observationConfidence medium）：按 observation 正文采信，名称仅作索引；已在 patterns.md 标注。
5. 离散截图不能证明同帧同步类运行时行为：涉及「数值与操作同帧」的结论一律标推断。
