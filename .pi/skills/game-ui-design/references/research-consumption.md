# Research Package 消费规则

## 强制输入

- `GAME_BRIEF.md`：游戏需求（玩法/用户/平台/体验目标）——**不含参考提示**
  （参考什么由本 Skill 自主研究得出；BRIEF 中的参考暗示属于实验污染）
- `game-design/projects/<projectId>/research/`：Research Skill 产物，**只读**

## 消费流程

1. **完整性确认**：research/ 含 games.md（研究级别声明）、patterns.md、boards/
2. **逐条 triage**：patterns.md 的每条 pattern → 决策 ∈ {adopted, modified, rejected}
   - adopted：按观察采用其骨架
   - modified：采用骨架 + 本作修改（写明怎么改）
   - rejected：明确不用（写明理由——拒绝也是研究产出）
   - 决策全部落入 TRACEABILITY（basis.type = pattern / screen + ref）
3. **盲区处理**：research 声明的「未覆盖」直接成为本作设计的 assumption /
   open-question（标记，不猜）
4. **原创空间声明**：研究未涉及的部分（如美术语言、主题）= 本 Skill 的原创职责，
   来源标 `invention`

## 只读与追溯

- 不得修改 Research Package 任何文件（validate-design 会做哈希对比登记）
- TRACEABILITY 的 basis 允许类型：pattern / screen / requirement / constraint /
  tech-limit / research-note / invention（原创决策独立来源）
- 拒绝参考必须写 rationale——证明研究了但不用，与没研究区分
