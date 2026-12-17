# Batch 4.1-E 评审结论（归档）

> 评审日期：2026-12-17
> 评审基线：GitHub commit 9191a2c（源码、联合验收报告、E1 研究轨迹、E5 证据抽查、4.4 对照方案均已在远程核查）
> 性质：实际仓库源码及验收记录静态评审（未独立复跑测试或 Docker）

## 裁决

| 阶段 | 状态 |
| --- | --- |
| Batch 4.1 基础设施 | **正式收口** |
| Batch 4.2 Research Skill | 立即开始 |
| Batch 4.3 Design Skill | 4.2 完成后执行 |
| Batch 4.4 原创 UI 对照实验 | 第一业务优先级 |
| 更多 Golden Sample | 冻结 |
| MCP / GameLamma 扩展 | 冻结 |
| Workflow 编排及持久化 | 后续阶段 |

## 本轮最有价值的成果

AI 不仅能够检索资料，还能根据研究目标选择工具、发现正反案例、读取真实图片，
并区分已验证与未验证的交互行为——证明借鉴 Appllama MCP 架构的方向具备可行性。

## 三个小问题（不新增修复批次，4.2 落地时一并处理）

1. **Agent 接入方式**：E1 通过 mcp-call.mts CLI 桥接真实 MCP，而非 Agent 原生 MCP 工具注册——
   允许作为有效研究验证；4.2 实测确认最终使用的 Agent 接入方式。
2. **MCP Schema**：loadToolContracts() 直接暴露 inputSchema，部分外部 $ref 尚未内联——
   确认真实 Agent 能正确解析全部 15 个工具参数。
3. **研究轨迹**：E1 记录为 17 次调用，汇总报告写 18 次；部分 Element ref 缺 Screen 作用域——
   修正文档统计，Research Skill 强制完整引用。

另：E1 渐进反馈实验的结论「每次咔嚓同帧同步」**超出离散截图能够证明的范围**——
Research Skill 应当将这种结论标记为推断（inference），而不是已验证事实。

以上均不影响进入下一阶段。

## Batch 4.2 要求（不只是 MCP 使用说明，要可独立运行的业务工作流）

输入 GAME_BRIEF.md（玩法/用户/平台/体验目标）→ 六步工作流：
研究目标拆解 → 参考案例检索（自主调用 MCP）→ 视觉与交互研究（区分观察/推断/未验证）→
跨游戏知识提炼（共性/差异/正反案例/适用条件）→ 目标游戏适用性分析（采用/修改/拒绝）→
文件化 Research Package 交付（校验引用完整性）。

建议目录（以仓库实际 Skill 路径为准）：
`.pi/skills/game-ui-research/`（SKILL.md + references 四件 + templates + scripts/validate-research.mjs）

验收要求：
- 支持从零设计 / 已有界面改进 / 专项研究三种场景
- 不依赖用户预先指定参考游戏及工具调用顺序
- 每条研究结论可追溯
- 明确记录研究级别及样本局限
- 输出能在**新 Session 中被 Design Skill 独立消费**
- 不修改原始知识库

## Batch 4.3 提示

视觉交付物为必需产物（ART_DIRECTION.md / previews/ / prototype/ 建议明确补充）；
**Design Skill 必须先确定自己的美术语言再做界面设计**，否则容易变成竞品改版。
Research Skill 提供设计知识；Design Skill 负责原创设计表达。

## Batch 4.4 三组对照的三个控制条件（追加锁定）

1. **独立 Session**：A/B/C 三组不共享对话历史，避免研究结果泄漏
2. **相同生成预算**：统一模型、时间或 Token 预算、视觉生成工具与交付范围；记录实际消耗
3. **盲评**：先匿名比较设计稿与原型，再查设计文档与 TRACEABILITY

**GAME_BRIEF 本身不得包含「某项参考蚂蚁搬画/脆皮捏捏」类提示**——这些只能作为
C 组自主研究后可能得出的结论，否则无法验证自主研究价值。
