---
name: game-ui-research
version: 0.1.0
display_name: 游戏 UI 研究研究
display_name_en: Game UI Research
description: >
  Research game design knowledge for new or existing game UI work. Given a
  GAME_BRIEF (or a specific research question), autonomously query the
  GameStudio MCP, read real screenshots/states/flows, extract design patterns
  with traceable evidence, and produce a file-based Research Package that a
  Design Skill can consume in a fresh session.
description_zh: >-
  为新游戏或已有界面的 UI 工作研究设计知识。给定 GAME_BRIEF（或具体研究问题），
  自主调用 GameStudio MCP 检索，实读截图/状态/流程，提炼带可追溯证据的设计模式，
  产出文件化 Research Package（可在新 Session 中被 game-ui-design Skill 独立消费）。
  当用户要为新游戏 UI 找参考、做竞品对照研究、或研究某个 Flow/Element 的设计模式时使用。
---

# 游戏 UI 研究（Game UI Research）

把「设计知识库」转化为「可追溯的研究结论」。核心纪律：**研究先于设计**——
没有 Research Package 就画界面 = 违反流程。本 Skill 只读知识库，**绝不修改
`game-research/` 原始资料包**（validator 会拒绝任何结构变化，且这属于采集 Skill 职责）。

## 工作流（六步，工具顺序由你按研究需要自主决定）

1. **研究目标拆解**：读 GAME_BRIEF.md（或用户问题），拆出研究问题清单
   （界面架构 / 核心玩法 / 交互反馈 / 组件家族 / 锁定与引导等），写进研究报告开头。
2. **参考案例检索**：自主调用 MCP（见 references/mcp-tools.md）。按 playbook（A/B/C）
   选择入口工具；**禁止预设工具调用顺序，也禁止把已知答案当检索目标**。
3. **视觉与交互研究**：对关键 Screen 调 get_screen（含 states）与 get_screen_asset
   实际读图；区分**观察 / 推断 / 未验证**（见 references/evidence-rules.md）。
4. **跨游戏知识提炼**：共性 / 差异 / 正反案例 / 适用条件；每条结论带完整 ref。
5. **目标游戏适用性分析**：对每条 pattern 给出 采用 / 修改采用 / 拒绝 + 理由。
6. **交付**：按 references/output-contract.md 写 Research Package，运行
   `scripts/validate-research.mjs` 校验引用完整性，PASS 后交付。

## 三种研究场景（playbook 详见 references/research-playbooks.md）

| 场景 | 触发 | 入口 |
| --- | --- | --- |
| A · 从零设计新游戏 | 「做一个 X 类型的游戏」 | list_games 分类过滤 → 短名单 → 逐屏研究 |
| B · 改进已有界面 | 「把这个界面做得更好」 | search_screens 同类界面 → 差距分析 |
| C · 专项研究 | 「研究结算界面 / HUD / 解锁引导」 | list_patterns / list_flows / list_ui_elements 定向检索 |

## 硬性规则

1. **引用完整**：Element 引用必须三段全写 `{gameId}/{screenId}/{elementId}`
   （裸 ELM id 跨屏重号有歧义）；每条结论至少一个 ref。
2. **三级区分**：观察（截图/DOM 可证）/ 推断（inference，标注「推断」）/ 未验证
   （unverified，标注原因）。离散截图**不能证明**「同帧同步」类运行时行为——那是推断。
3. **研究分级**：结论标注 A/B/C 级（见 evidence-rules.md）；样本不足要坦白，不凑数。
4. **知识库只读**：不改 game-research/ 任何文件；不走采集流程。
5. **禁止 harvest**：不做与任务无关的全库扫荡。
6. **不下设计决定**：Research 给知识 + 建议；设计决策归 game-ui-design Skill。

## 交付与自检

产出目录（默认）：`game-design/projects/<projectId>/research/`
交付前必跑：`node --experimental-strip-types scripts/validate-research.mjs <package-dir>`
（校验 ref 格式与实体存在性、board 结构、研究级别声明、只读边界）。PASS 才算完成。
