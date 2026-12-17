# 证据纪律（Evidence Rules）

> 来源教训：4.1-E 实测中「每次咔嚓同帧同步」结论超出离散截图可证明范围（4.2 评审修正）。
> 本文件把这类边界固化为规则。

## 三级区分（每条结论必须归属其一级）

| 级别 | 定义 | 标注方式 |
| --- | --- | --- |
| **观察（observed）** | 截图 / DOM 记录 / actions.jsonl 操作证据可直接支撑 | 直接陈述 + ref |
| **推断（inference）** | 从观察出发的合理推测，但无直接证据 | 句尾标 **（推断）** |
| **未验证（unverified）** | 资料包明示缺失 / 采集未覆盖 / 宣称未实测 | 标 **（未验证）** + 原因 |

判例：
- 三张状态截图显示破损 0%→15%→25% 与壳片剥落 → **观察**
- 「每次咔嚓音效与 HUD 数值同帧同步」→ **推断**（离散截图无法证明同帧性，
  需运行时逐帧验证）
- 「多指自由揉捏」宣称 → **未验证**（提示文案可见，采集为单指操作）

## 引用纪律

1. **完整 ref**：
   - Element：`{gameId}/{screenId}/{elementId}`（三段全写——裸 ELM id 跨屏重号有歧义）
   - Screen / Flow / Pattern / Action：`{gameId}/{SCR|FLOW|PAT|ACT}-...`
   - 局部证据引用（patterns.json 内）：`SCR-NNN/ELM-NNN`
2. **每条结论至少一个 ref**；无 ref 的句子只能是研究问题或盲区声明。
3. **引用不得凭记忆**：写之前必须在本会话内用 MCP 调用过该实体。

## 置信度语义（不得混用）

| 字段 | 阶段 | 含义 |
| --- | --- | --- |
| observationConfidence | 采集期（知识库已固化） | 观察事实可信度 |
| crossGameSupport | 研究期确认后回填 | 确认支持同一规律的独立游戏数（**MCP 候选 ≠ 已确认**） |
| applicability / generalizationConfidence | 研究期（本 Skill 产出） | 对目标游戏的适用度 / 泛化能力（≥3 独立游戏 → high） |

**相关性不等于已验证**：get_pattern 的 related 候选只是检索线索，必须结合实际截图、
适用条件与操作证据逐条核查后才能采信。

## 研究分级（结论必须标注级别）

顺序判定（先 A 再 B，其余 C）：
- **A 级**：≥10 Screen 且 ≥3 游戏（跨游戏充分）
- **B 级**：≥5 Screen 且 ≥2 游戏（有限对照，如 10 屏/2 游戏归 B）
- **C 级**：其余（单样本参考，显式标注局限）

State 截图不重复计为独立 Screen。样本不足时写明盲区，**不引入低相关资料凑数**。

## 只读边界

- 禁止修改 `game-research/` 任何文件（含 patterns.json 补写——那是采集 Skill 职责）
- 研究产出只写入 `game-design/projects/<projectId>/research/`
- 交付前跑 `scripts/validate-research.mjs` 校验（会检查引用存在性与只读边界）
