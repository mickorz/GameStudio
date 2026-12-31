---
name: play-compass
version: 0.2.0
display_name: 玩法罗盘
display_name_en: Play Compass
description: >
  Classify the games inside a directory with a 36-category × 8-mechanic play
  taxonomy. Accepts one game folder, a library of game folders, or a repo with
  games/*, scans it for evidence, then produces one classification per game
  (primary category, optional secondary, mechanics, evidence, confidence) plus a
  catalog report. Use when cataloguing a game library, analyzing a new game
  brief, comparing templates, or finding mechanical gaps. Do not use when the
  request is to capture, build, or review the quality of a game—this skill only
  classifies play mechanics.
description_en: >
  Classify games in a directory using a 36-category × 8-mechanic play taxonomy.
  Supports a single game folder, a multi-game library, or a repo with games/*.
  Use when cataloguing a game library, analyzing a new game brief, comparing
  templates, or finding mechanical gaps. Do not use for capturing, building, or
  quality-reviewing a game.
description_zh: >-
  对一个目录里的游戏按「36 大类 × 8 玩法机制」分类：支持单个游戏目录、游戏库
  多游戏目录、或含 games/* 的仓库；先扫描目录收集证据，再逐款产出分类结果
  （唯一主类、可选次类、机制切片、证据、置信度）并汇总成目录报告。
  当需要整理游戏库、分析新游戏立项、对比模板或寻找玩法空白时使用。
---

# 玩法罗盘（play-compass）

给**一个目录**里的游戏分类：目录里可以是 1 个游戏，也可以是多个游戏。按**玩家反复做的事**
（核心循环）判定大类，按**具体机制切片**判定小类；主题皮肤、2D/3D、营销词不算大类。

## 何时使用

- 整理游戏库 / 模板库：一批游戏统一打标签
- 新游戏立项：判断它落在哪些玩法大类、可借鉴哪些邻近机制
- 竞品对比：同一主类下的机制差异
- 找机会：哪些「大类 + 机制」组合在样本中缺失

**不用于**：执行游戏本身的采集/开发，或评价游戏质量；只做分类判断。

## 输入

| 输入 | 说明 |
| --- | --- |
| `<目录>`（必填） | 三种形态：① 单个游戏目录；② 多游戏父目录（子目录是游戏）；③ 含 `games/*` 的仓库 |
| `<out>`（推荐） | 输出目录（默认建议 `<目录>/taxonomy-out`；不要写进游戏源码目录） |

游戏目录的识别信号：`README.md` / `game.md` / `package.json` / `manifest.json` /
`cover.webp` / `screenshots/` / `index.html` 之一。

## 执行流程

```bash
# 1) 扫描目录：识别 1..N 个游戏，输出证据清单
node scripts/scan-games.mjs <目录> --out <out>/games-manifest.json

# 2) 逐条读证据（excerpt / README / 截图 / 源码），写分类结果
#    <out>/classifications/<gameId>.json（契约见 [output-contract.md](references/output-contract.md)）

# 3) 校验（目录或文件都行）
node scripts/taxonomy.mjs validate <out>

# 4) 汇总大类分布 + 清单
node scripts/taxonomy.mjs catalog <out> > <out>/catalog.md
```

产物：

```text
<out>/
├── games-manifest.json     扫描结果（mode=single|multiple；每游戏证据摘要）
├── classifications/
│   └── <gameId>.json       每游戏一条分类（主类 + 次类 + 机制 + 证据 + 置信度）
└── catalog.md              按大类统计 + 清单
```

规则：

- 以 `scan-games.mjs` 发现的游戏清单为准，不漏不多；`gameId` 在同一目录内唯一。
- 单个游戏目录：manifest 只有 1 条，产物同样结构（分类写 `classifications/<gameId>.json`）。
- 证据不足时降低 `confidence` 并在 `notes` 说明；不要用猜测补全机制。

## 判断步骤（每款游戏）

1. **收集证据**：README/game.md、商店页、实机截图/视频、可玩版本或源码。
2. **定主类（唯一）**：问「玩家大部分时间在重复什么动作/决策」。
3. **定次类（可选）**：第二个真正影响玩法的体系才写；装饰性玩法不写。
4. **抽机制（小类）**：从主类（及次类）的 8 个机制里选实际存在的项，每项附证据。
   清单未覆盖的重要机制写进 `notes`（标注「机制待扩展」），不要自造。
5. **标置信度**：可玩/实机/源码确认 → `high`；官方图文/多张截图 → `medium`；
   仅标题或单一描述 → `low`。

规则细节（主题≠玩法、边界情形、反例）见 [classification-rules.md](references/classification-rules.md)。

## 分类体系

36 大类 × 8 机制：[taxonomy.md](references/taxonomy.md)（完整清单），数据源
`scripts/taxonomy-data.mjs`（脚本校验与它同源）。

## 输出契约

每条游戏一个 JSON，关键字段：

```json
{
  "gameId": "breakline",
  "title": "飞越陆家嘴",
  "primary": { "categoryId": "parkour", "confidence": "high", "evidence": "挂索摆荡是核心移动循环" },
  "secondary": [{ "categoryId": "racing", "reason": "按飞行距离/计时评星" }],
  "mechanics": [
    { "categoryId": "parkour", "mechanics": ["钩索摆荡", "踩点加速"], "evidence": "flight.js 拉力/增速；trials.js 计时" }
  ],
  "themes": ["上海陆家嘴城市地标"],
  "classifier": { "method": "ai", "reviewed": false, "date": "2026-12-30" }
}
```

- `mechanics` **必填且至少一条属于主类**（小类分析不可省略）。
- `classifier.reviewed: false` 表示 AI 初判；人工复核后改 `true`。
- 完整字段与校验规则：[output-contract.md](references/output-contract.md)。

## 命令

```bash
node scripts/scan-games.mjs <目录> --out <file>   # 扫描：单个/多个游戏 + 证据摘要
node scripts/taxonomy.mjs list                    # 36 类 + 机制
node scripts/taxonomy.mjs search 摆荡              # 按机制/大类搜索
node scripts/taxonomy.mjs validate <文件|目录>     # 校验（目录自动找 classifications/）
node scripts/taxonomy.mjs catalog <目录>           # 汇总（支持含 classifications/ 的目录）
```

## 完成标准

- [ ] `games-manifest.json` 的 `count` 与目录中实际游戏数一致
- [ ] 每款游戏有 `classifications/<gameId>.json`，`validate` 全部 PASS
- [ ] 每条有唯一主类 + ≥1 条主类机制 + 证据；置信度合理
- [ ] `catalog.md` 已生成，缺失大类可作为后续调研输入
- [ ] 未修改任何游戏源码/资料包

## 参考

- [taxonomy.md](references/taxonomy.md) — 36 大类 × 8 机制清单
- [classification-rules.md](references/classification-rules.md) — 主类/次类、证据、置信度与边界情形
- [output-contract.md](references/output-contract.md) — 分类 JSON 契约
- [classification.json](templates/classification.json) — 单条分类起点模板
