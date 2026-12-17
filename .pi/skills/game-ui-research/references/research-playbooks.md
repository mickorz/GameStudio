# 研究 Playbook（三种场景）

> 通用前置：读 GAME_BRIEF.md → 拆研究问题 → 按 playbook 入口开始。工具顺序自主决定。

## Playbook A · 从零设计新游戏

**触发**：「做一个 X 类型的游戏」类需求（GAME_BRIEF 存在）。

1. `list_games`：按 GAME_BRIEF 的玩法/交互标签过滤候选（2~5 个）；少于 3 个时如实记录
   「候选不足」并放宽过滤再试一次。
2. `get_game` 逐候选：看 counts / unexplored / evidenceStatus，剔除证据盲区过大的包，
   写 `games.md` 短名单（含入选/排除理由）。
3. 逐包研究：`list_game_screens` → 关键屏 `get_screen`（HUD/主操作/状态机）→
   主截图与关键 State **实际读图**（`get_screen_asset`）。
4. 流程对照：`list_flows`（无 gameId）→ 找共性 flowType → `get_flow` 抽 2~3 个对比屏序列。
5. 模式收集：全程记录 pattern 候选（观察 + 解读 + evidence），正反案例都要。
6. 交付：patterns.md（跨游戏综合）+ boards 收藏 + 适用性分析。

## Playbook B · 改进已有界面

**触发**：「把这个界面做得更好」+ 已有界面截图/描述。

1. `search_screens`：用界面关键词找同类屏（跨游戏 ≥2 个为佳）。
2. `get_screen` 深读每个同类屏：信息层级 / 主操作 / 状态覆盖 / 反馈机制。
3. 对照目标界面（用户提供）逐项找差距；**每个差距引用一个参考 ref**。
4. `list_patterns` 交叉检查是否有已沉淀 pattern 可直接引用。
5. 交付：差距清单 + 改进建议（每条带 ref）+ 未覆盖盲区。

## Playbook C · 专项研究（Flow / Element / 主题）

**触发**：「研究 X 界面 / Y 流程 / Z 组件的设计模式」。

1. 按对象选定向入口：Flow → `list_flows`(flowType)；Element → `list_ui_elements` +
   `get_element_screens`；主题（如解锁引导）→ `list_patterns` 扫名称/tag。
2. `get_pattern` 展开候选（related 的 matchReasons 是线索，不是结论）。
3. 对每个候选屏/模式 `get_screen` + `get_screen_asset` 实读。
4. 交付：该对象的跨游戏实例汇编 + 共性/差异 + 采用建议（含正反案例配对）。

## 通用纪律（对齐 Appllama study-before-you-draw）

- **pattern, not pixels**：提炼布局骨架 / 信息层级 / 控制选择 / 进度表达 / 反馈机制；
  不照搬配色与像素。
- 同一游戏的多个 Screen 不算独立样本（泛化计数按游戏数）。
- 正例与反例同样重要：知识库中的「可改进点」Pattern 是设计避坑清单。
- 每个研究问题都要有结局：有结论（带 ref）、或明确「样本未覆盖」（盲区）。
