# Batch 4.1-A 评审结论（归档）

> 评审日期：2026-12-17
> 评审对象：commit 10963cf（Core 源码 / Schema / 测试 / plop-toys 资料包）
> 评审性质：指定 commit 源码静态核查（未独立复跑 23 项测试）

## 裁决

**Batch 4.1-A 原则通过，不返工整体架构；六个问题纳入 4.1-B.0，在数据迁移和下游契约实现前完成。**

| 检查项 | 评审结果 |
| --- | --- |
| 15 个 MCP 工具契约 | 通过 |
| 共享 Core Package 架构 | 通过 |
| 置信度语义分离 | 通过 |
| Board 项目作用域 | 通过 |
| Design Only 与 Runtime 验收分离 | 通过 |
| Schema 与实际资料包一致性 | 待修复 |
| Repository 注册与读取一致性 | 待修复 |
| 媒体安全边界 | 部分完成 |
| 跨游戏 Pattern 聚合语义 | 需调整 |

## 六个问题（4.1-B.0 修复清单）

### P0-1 Schema 遗漏已有采集字段
screen.samplingNote / element.interaction / element.note 存在于真实资料包但 Schema 未定义；
additionalProperties:false 会导致原本合法的资料包无法通过 Schema 校验。
修复要求：以真实资料包为基准补全 Schema 和 TS Types；不允许删字段适配 Schema；
23 个 Schema 需实际编译、解析 $ref 并执行数据校验；三包同时通过 Schema 校验与交叉证据校验。

### P0-2 plop-toys 暴露 Element 引用歧义
plop-toys 中同一 ELM-NNN 出现在多个 Screen。getElement(game, elementId) 遍历返回首个匹配，
可能指向错误界面；Pattern evidence.elements 只记录 ELM ID 有同样歧义。
修复：getElement(game, screenId, elementId)；Pattern 内部局部证据引用 "SCR-001/ELM-001"；
MCP 对外返回完整引用 {gameId}/{screenId}/{elementId}；保留原始采集数据不改 ID；
validator 保证同一 Screen 内 Element ID 唯一。

### P0-3 loadGame 可绕过合法资料包校验
discoverPackages 校验注册，loadGame 只看 manifest.json 存在——损坏包仍可被 get_game 读取。
修复：统一读取入口（gameId/ref → Validated Package Resolver → 合法包 → loadGame）；
校验 manifest.gameId 与目录名一致。

### P0-4 媒体安全两个边界
1. 未检查资料包真实根目录是否处于 researchRoot 内（整个游戏目录为外部 junction 时可逃逸）；
2. resolveAssetRef 在校验 gameId 前就读了 screens.json；validator checkShot 仍用旧前缀检查而非共享安全解析器。
修复：统一根目录 + realpath 校验，先校验后读取。

### P1-1 跨游戏 Pattern 聚合不能仅靠标签
共享 tag ≠ 验证同一设计规律。区分：relatedPatternRefs（候选）/ matchReasons（相关原因）/
crossGameSupport（确认支持同一规律的独立游戏数）/ generalizationConfidence（研究期判断）。
MCP 只负责检索候选，Research Skill 判断是否真正支持同一规律。相关性不等于已验证。

### P1-2 真正实现 Validator 单一事实源
Capture CLI 未接入共享 Core Validator，存在两份校验逻辑。4.1-B 联合验收核对三个调用方
（Capture CLI / MCP / GameLamma ingest）均调用共享 validateGamePackage。
同时 interactionMode 旧采集模式语义保留（dom/hybrid 驱动 DOM snapshot 证据要求），不能由 inputModes 简单替代。

## 第三个 Golden Sample 的价值确认

plop-toys 验证出前两个样本未暴露的数据模型问题（Element ID 跨屏复用）。
三包合计 12 Screen / 10 Flow；Pattern 迁移候选 24 条（蚂蚁 8 + 脆皮 8 + plop 8，含 1 条可改进点）。
知识库首次具备达到 A 级研究的规模条件；具体研究任务仍按实际相关性判断，不为凑 A 级强行引用。

## 执行顺序调整

不新增独立大批次，修复纳入 4.1-B：
- **4.1-B.0 契约小修正**（本轮）：Schema 补全、Element 引用、合法包读取、安全边界、Validator 统一
- **4.1-B.1 三包数据迁移**：v0.3 元数据、24 条候选 Pattern、严格校验、原始证据保留
- 4.1-C / 4.1-D 工程骨架可先行，但实体定位、证据引用、数据输出等 4.1-B.0 收口后再实现

## 范围控制

| 工作内容 | 决策 |
| --- | --- |
| 三包数据迁移 | 立即执行 |
| 已发现契约问题修复 | 立即执行 |
| MCP 15 工具 | 按计划实现 |
| GameLamma 数据层对齐 | 按计划执行 |
| 第四个 Golden Sample | 暂缓 |
| 向量检索、语义搜索 | 暂缓 |
| sceneObjects 扩展 | 暂缓 |
| GameLamma 更多页面功能 | 暂缓 |
| UI Research / Design Skill | 优先推进 |
| 全新 UI 设计 AB Test | 最终核心目标 |

**评审最终期望：输入一个全新的游戏需求，AI 能自主检索相关设计案例、研究交互模式，
生成一套具有原创视觉风格、完整界面流程和工程可实现性的游戏 UI 方案。**
