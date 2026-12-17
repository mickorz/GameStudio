# Batch 4.2 评审结论（归档）

> 评审日期：2026-12-17
> 评审基线：GitHub commit b1573db（源码 / Research Skill / 产物契约 / 校验脚本 / 端到端样例）
> 性质：实际源码及交付文件静态评审（未独立复跑测试）

## 裁决

| 阶段 | 状态 |
| --- | --- |
| Batch 4.2 Research Skill | **通过，停止功能扩展** |
| Batch 4.3 Design Skill | 立即开始（视觉设计稿与交互原型为必需产物） |
| Batch 4.4 原创 UI 三组对照实验 | 4.3 完成后直接执行 |

## 成果评估

Skill 独立运行 ✓ / MCP 自主检索 ✓ / 三场景契约完成（C 已实测）/ 图片理解 ✓ /
观察·推断·未验证区分规则建立 ✓ / 样本不足诚实降级 ✓ / Research Package 文件化 ✓ /
跨 Session 独立消费 → 待 4.3 实测。

**本轮最有价值的发现**：AI 通过实际读图识别出教学最后一个状态不是普通弹窗，
而是回到游戏操作场景中的标记式引导——Research Skill 有机会从现有资料中发现
**新的设计知识**，而不只是复述 patterns.json 已有内容。

## 四个源码细节（4.3 开始时处理，不另开批次）

| 问题 | 实际发现 | 建议 |
| --- | --- | --- |
| Ref 校验遗漏 | REF_RE 优先匹配 Screen 前缀，完整 Element/State 引用可能只校验到 Screen 层 | 增加不存在的 Element/State 负例（**引用校验必须在 Design Skill 消费前修复**） |
| 研究结论矛盾 | 样例先称 5 步均为模态教学，随后指出最后一步不是弹窗 | 统一为「5 个采样状态，区分已观察的模态和场内引导」 |
| 泛化置信度 | 单游戏样例最后一条 Pattern 标 medium，与规则不符 | 单样本泛化置信度保持 low |
| 测试基线漂移 | 部分 MCP 测试在资料包不可用时直接 return，仍可能计为 PASS | 显式记录 SKIP 数量，区分真实执行与跳过 |

## Batch 4.3 实施要点（六阶段生产流程）

GAME_BRIEF + Research Package → ①需求与研究成果综合 → ②原创美术方向（ART_DIRECTION.md）
→ ③UI 架构（UI_ARCHITECTURE.md · SCREEN_LIST.md）→ ④详细设计（SCREEN_DESIGN.md ·
COMPONENT_SPEC.md · INTERACTION_SPEC.md · DESIGN_TOKENS.json）→ ⑤视觉设计稿与原型
（previews/ · prototype/，HTML/CSS/TS 实现；游戏场景用原创占位资产与模拟状态数据，
**不要求实现完整游戏核心玩法**）→ ⑥评审与修正（TRACEABILITY.json · VALIDATION_REPORT.md）。

三层视觉交付：L1 结构线框 → L2 高保真设计稿 → L3 交互原型。

**Runtime Validation Loop 是核心**：不能只生成文档自评——必须生成真正视觉结果并检查。

## 验收标准 D1~D10

D1 新 Session 读取 GAME_BRIEF 与 Research Package / D2 原创美术方向 / D3 文档齐全一致 /
D4 每目标 Screen 有实际视觉预览 / D5 核心 UI 流程可交互原型 / D6 Tokens 与原型一致 /
D7 决策可追溯（原创决策允许独立来源）/ D8 实际视觉及交互验证至少一轮 /
D9 不修改 Research Package 或知识库 / D10 产物可交独立开发 Agent 消费。

## 4.4 数据基线条款（新增）

并行开发多次导致 Golden Sample 重组 → 4.4 正式开始时**使用固定 Git commit 的知识库
快照**供 C 组研究，记录资料包指纹，不引用持续变化的工作目录（现有 Git checkout 即可，
无需新快照系统）。三组独立 Session、不预设参考游戏、统一预算与工具、盲评；
场景 A 实测放入 4.4，场景 B 后补不阻塞。
