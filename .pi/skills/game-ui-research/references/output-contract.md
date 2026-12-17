# Research Package 输出契约（Design Skill 的输入）

产出位置：`game-design/projects/<projectId>/research/`（projectId 即目标游戏 id）

```text
research/
├── games.md                短名单：候选游戏、入选/排除理由、研究级别（A/B/C）
├── <gameId>/
│   └── screens.md          逐屏研究笔记（含实读截图的关键观察，ref 齐全）
├── patterns.md             跨游戏综合：共性/差异/正反案例/适用性（采用|修改|拒绝+理由）
└── boards/
    └── <topic>.json        收藏板（board schema，见下）
```

## 文件要求

### games.md（必须含研究级别声明）

```markdown
# 研究短名单
- 研究问题：<从 GAME_BRIEF 拆解的问题清单>
- 研究级别：A|B|C（判定依据：<Screen 数 × 游戏数>）
- 入选：<gameId> —— <理由>
- 排除：<gameId> —— <理由>
```

### patterns.md（每条 pattern 的骨架）

```markdown
## <pattern 名称>
- 观察：<事实>（ref：<完整 ref>）
- 解读：<设计解读>（推断 | 观察）
- 正反案例：<正例 ref> vs <反例 ref>（如有）
- 适用性：采用 | 修改采用（<怎么改>） | 拒绝（<为什么>）
- 泛化置信度：high|medium|low（基于确认支持的独立游戏数）
```

### boards/<topic>.json

```json
{
  "boardId": "<projectId>/BOARD-001",
  "projectId": "<projectId>",
  "topic": "研究主题",
  "createdAt": "YYYY-MM-DD",
  "accessMethod": "mcp",
  "selection": { "strategy": "flow-first", "targetGameTypes": ["casual"] },
  "references": [
    { "ref": "<gameId>/SCR-001", "role": "primary", "reason": "..." }
  ],
  "limitations": ["样本局限说明"]
}
```

`role`：primary / supporting / counter-example（反例必须标 counter-example）。

## Design Skill 消费约定（跨 Session 交接）

- Research Package 是 game-ui-design 的**强制输入**：新 Session 只读本目录即可恢复全部研究上下文
- 引用必须能在知识库中独立解析（validate-research.mjs PASS 是交付门槛）
- `patterns.md` 的适用性结论 = Design Skill 的默认设计方向；推翻需写明理由
