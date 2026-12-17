# Batch 4.1-B.1 评审结论（归档）

> 评审日期：2026-12-17
> 评审基线：commit 7896dbc（同时核查 4a63502 契约修复）
> 评审性质：源码 / Schema / 迁移结果静态核查（未独立复跑 44 项测试，未重看全部截图）

## 裁决

| 项目 | 裁决 |
| --- | --- |
| 4.1-B.0 契约修复 | 通过 |
| 4.1-B.1 数据迁移 | 通过 |
| 4.1-C MCP 实现 | 允许开始 |
| 4.1-D GameLamma 数据层对齐 | 允许开始 |
| 第四个 Golden Sample | 暂缓 |
| 新增基础设施批次 | 不需要 |
| Research / Design Skill | 尽快推进 |

## 知识库现状（评审统计）

3 Golden Sample / 12 Screen / 10 Flow / 62 Element / 24 Pattern / 41 Action 证据。
Pattern 观察置信度：High 22 条（91.7%）、Medium 2 条（8.3%）。
已从截图采集发展为具备结构化查询、证据追溯、跨游戏设计研究基础的知识库。

## 三项后续验收问题（不阻塞工程开发）

1. **Pattern 操作证据未串联**：24 条均只有 Screen 引用，无 evidence.actions。
   动态行为模式建议补真实 ACT 引用（渐进破坏模型 / 门控即引导 / 专注模式 /
   LOCKED 无引导 / 自动切换跳过）。4.1-E 逐项抽查；**现有证据无法支持的细节明确标记
   未验证，不补造证据**。
2. **正反案例检索需真实测试**：蚂蚁 PAT-008（LOCKED 无引导）与 plop PAT-002（门控即引导）
   无共同标签，name/tag 匹配无法自动配对 → **增加共同标准主题标签 `unlock-guidance`**。
   MCP 返回候选正反案例，Research Skill 判断采用/调整/拒绝——比统计相同模式数量更有价值。
3. **采集 Skill 同步升级**：Validator 已收紧 v0.3，4.1-E 前需检查 game-design-capture 的
   产物规范 / SKILL.md / 模板，确保新采集直接产出合法 v0.3 资料包（不依赖迁移脚本）。
   另：ajv 校验目前主要在测试层，联合验收需确认正式注册与读取路径也能拒绝违反 Schema
   的新资料包，并覆盖资料包目录指向外部的 junction 异常。

## 4.1-C 重点（按使用场景分组，不按工具编号）

| 分组 | 工具 | 数量 |
| --- | --- | --- |
| 游戏检索 | list_games、get_game | 2 |
| 界面研究 | list_game_screens、search_screens、get_screen、get_screen_asset | 4 |
| 流程研究 | list_flows、get_flow、get_flow_games | 3 |
| 组件研究 | list_ui_elements、get_element_screens | 2 |
| 模式研究 | list_patterns、get_pattern | 2 |
| 研究收藏 | list_boards、get_board | 2 |

**必须验证的不是工具能运行，而是 AI 能使用**——至少 5 个真实研究任务
（解压游戏参考案例过滤 / 关卡与解锁机制正反案例 / 实时 HUD 对比 / 渐进操作反馈图片 /
核心玩法流程与证据状态），用现有 Pi Agent 或 OpenCode 真实连接 MCP 验证
（接收截图、理解画面、连续调用），而非仅 SDK 单元测试。

## 4.1-D 重点（只做数据层，不扩充网站产品范围）

Ingest 接共享 Validator；SQLite 支持新元数据 / flowType / family+layer；24 条 Pattern 查询展示；
Media 用共享路径解析器；Fingerprint 检测内容变化；删除/损坏资料包不再保留为有效检索记录；
Web 与 MCP 相同 ref 返回一致事实数据；原有页面回归通过。不重设计前端。

## 主线提醒

4.2 Research Skill → 4.3 Design Skill → 4.4 全新游戏 UI 方案生成（UI Design Package +
视觉原型 + AB Test）是核心业务验证。Workflow 编排与持久化不在 Batch 4 展开，先验证三个
Skill 的业务能力。

**资料库建设阶段开始收敛。下一阶段重心：验证 AI 能不能真正利用已有设计知识，
设计出更好的原创游戏 UI，而不是继续完善资料库本身。**
