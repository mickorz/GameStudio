# E5 · 24 条 Pattern 证据与置信度抽查记录

> 抽查日期：2026-12-17
> 方法：逐条核对 evidence 引用存在性（validator 交叉校验全过）；对评审点名的 5 个动态行为模式
> 逐一核对 actions.jsonl 真实记录；**证据无法支持的细节标记未验证，未补造任何证据**

## 置信度分布复核

- high 22 条 / medium 2 条（脆皮 PAT-003 手感预设、PAT-008 多指支持——均为文案可见但未逐项交互验证，medium 判定维持）
- observationConfidence 语义抽查：全部 24 条均为「观察事实可信度」，无与泛化能力混用 ✓

## 动态行为模式 actions 证据补链（本轮新增，均引真实 ACT 记录）

| Pattern | 补充 evidence.actions | 证据内容 |
| --- | --- | --- |
| crispy-squishy-3d/PAT-005 渐进破坏模型 | ACT-002, ACT-005, ACT-006 | ACT-002 按压落空（负对照：未命中物体无统计变化）；ACT-005 揉捏后破损 17%/脱壳 6 片/咔嚓 32（视觉证据 STATE-002-04）；ACT-006 揉捏 12s 至 destroyed 25%/7 片/48 次 |
| plop-toys/PAT-002 门控即引导 | ACT-005, ACT-006, ACT-007 | 三次 sealed pick 点击 blocked，每次弹 discovery 提示（Jelly After Clover / Meadow After Jelly / Slice After Meadow） |
| plop-toys/PAT-005 专注模式的克制 | ACT-003 | Focus mode 点击 → zen state 变体 |
| antpixelpuzzle/PAT-008 LOCKED 无解锁引导 | ACT-013, ACT-014 | 点击 NO.02 LOCKED 被 disabled 阻止（blocked）+ LOCKED disabled 状态确认截图 |
| plop-toys/PAT-008 自动切换跳过玩具 | ACT-008, ACT-009, ACT-015 | 解锁 Jelly 后 Level 2 自动切 Meadow（Jelly 被跳过）；lap 完成窗口手动抢切 Jelly 放行 |

补链后 validator 交叉校验三包全 PASS（evidence.actions 引用全部存在于 actions.jsonl）。

## 明确标记未验证（不补造）

| Pattern/细节 | 未验证内容 |
| --- | --- |
| crispy PAT-003 手感预设 | 5 种手感清单未逐项交互验证（入口文案可见） |
| crispy PAT-008 多指支持 | 「多指自由揉捏」为提示文案宣称，采集为单指操作 |
| crispy FLOW-002 | burst（爆浆/流心）分支未出现，其余手感与物体变体 unexplored |
| antpixelpuzzle PAT-007 | 720 关（宣传文案）vs 840 关（DOM 实测）来源差异 unverified |
| 全部 Pattern | crossGameSupport 均为 null——按 P1-1 契约由 Research Skill 研究期确认后回填，MCP 不自动计数 |

## 静态视觉模式（19 条）

screens 引用合理，无需 actions；evidence.screens/elements 存在性已由 validator 全量校验。
