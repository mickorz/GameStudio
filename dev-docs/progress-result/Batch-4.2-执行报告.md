# Batch 4.2 执行报告（Game UI Research Skill）

> 完成日期：2026-12-17
> 依据：4.1-E 评审（立即开始 4.2 + 三个小问题随落地处理）

## 交付清单

### 1. Skill 全套（.pi/skills/game-ui-research/）

| 文件 | 内容 |
| --- | --- |
| SKILL.md | 六步工作流（目标拆解→自主检索→视觉/交互研究→跨游戏提炼→适用性分析→交付自检）、三场景入口、六条硬性规则（完整 ref / 三级区分 / 研究分级 / 知识库只读 / 禁 harvest / 不下设计决定） |
| references/mcp-tools.md | 15 工具按研究场景速查（含 crossGameSupport=null 语义、证据状态必须透出） |
| references/research-playbooks.md | A 从零设计 / B 改进界面 / C 专项研究 三 playbook |
| references/evidence-rules.md | **观察/推断/未验证三级区分**（含 E1「同帧同步」判例）、完整引用纪律、置信度语义、研究分级 A/B/C、只读边界 |
| references/output-contract.md | Research Package 结构 + 跨 Session 消费约定（Design Skill 只读该目录即恢复上下文） |
| templates/ | games.md / patterns.md / screens.md / board.json 骨架 |
| scripts/validate-research.mjs | 交付校验器（只读边界 / 必需文件 / 研究级别声明 / 引用实体存在性 / 裸 ELM id 拒收 / board 结构；exit 0/1/2） |

### 2. 三个评审小问题处理

1. **Agent 接入方式**：沿用 mcp-call.mts（真实 stdio 协议桥接）并在 Skill 中固化该调用方式；
   原生 MCP 工具注册属于宿主（pi/agentic-workflow）配置，4.2 验收以协议真实性为准
2. **MCP Schema $ref 内联**：`loadToolContracts()` 递归内联跨包外部 $ref（含 screen 定义所需
   definitions 挂载、$ref 同级注解保留）；tools/list 自包含——严格 Agent 解析器可独立解析
   全部 15 工具参数（集成测试新增断言：无 `../` 残留 + 内联枚举可读）
3. **研究轨迹与引用作用域**：E1 记录修正（17 次、同帧同步标推断、完整 Element ref 规则固化
   进 evidence-rules.md 与校验器裸 ELM 拒收）

### 3. 端到端实测（Skill 自检样例）

- 研究主题：「新手引导与教学序列」（专项研究 C 场景，自主选择蚂蚁搬画——唯一含完整教学
  序列证据的样本；plop/crispy 因并行重组临时缺席，按盲区如实记录而非强行引用）
- 工作流实跑：list_patterns → get_pattern ×2 → get_screen ×2 → get_screen_asset ×2 →
  视觉通道逐张读图（发现**新观察**：STATE-004-05 并非第 5 步弹窗而是「教学收尾转标记式
  引导」——控制权交还玩家的轻量收尾）
- 产出：`game-design/projects/research-selftest/research/`（games.md 研究级别 **C** 单样本
  局限显式 / 逐屏笔记 / patterns.md 3 条含适用性建议 / board ×1 含 counter-example 角色）
- validate-research.mjs：**PASS**（过程修复校验器 state 字段映射真 bug）；负例（坏 ref +
  裸 ELM id）正确 FAIL，退出码 1/0 验证 ✓
- 只读边界：game-research/ 零改动 ✓

## 过程发现（并行冲突的诚实处理）

- 执行期间并行会话在重组 crispy/plop/蚂蚁资料包（plop 曾 9 项校验失败、蚂蚁 patterns
  evidence 被改写、ELM id 重排）——研究主题因此从「锁定态对比」切换为「教学序列」
  （单游戏可支撑）；validate 拒绝不稳定引用属**系统正确行为**，已作为发现记录而非绕过
- E5 补链的蚂蚁 PAT-008 actions 证据在并行改写中丢失——待并行重组稳定后核对恢复
  （登记为遗留，不强行恢复以免写冲突）

## 测试汇总

| 套件 | 结果 |
| --- | --- |
| game-design-core | 45/45 |
| game-design-mcp | 17/17（churn-proof 重写：结构不变量严格 + 活跃包动态断言） |
| validate-research | 正例 PASS / 负例 FAIL / 退出码正确 |

## 验收要求对照（4.2 评审）

- [x] 三种研究场景支持（playbooks A/B/C）
- [x] 不依赖用户预先指定参考游戏及工具顺序（自检样例全程自主选择）
- [x] 每条研究结论可追溯（ref 强制 + 校验器实体存在性）
- [x] 明确记录研究级别及样本局限（games.md 声明 + 盲区；校验器检查声明存在）
- [x] 输出能在新 Session 中被 Design Skill 独立消费（纯文件化 + 引用可独立解析）
- [x] 不修改原始知识库（只读边界校验 + 实际零改动）
