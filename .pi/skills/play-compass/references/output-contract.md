# 输出契约（Classification Contract）

单游戏分类结果 JSON。字段如下（`scripts/taxonomy.mjs validate` 校验）。

```json
{
  "gameId": "breakline",
  "title": "飞越陆家嘴",
  "source": "https://github.com/... (可选：资料出处/商店页)",
  "primary": {
    "categoryId": "parkour",
    "confidence": "high",
    "evidence": "绳索摆荡移动是核心循环（README 玩法 + 实机）"
  },
  "secondary": [
    { "categoryId": "racing", "reason": "以飞行距离/计时评定挑战星级" }
  ],
  "mechanics": [
    {
      "categoryId": "parkour",
      "mechanics": ["钩索摆荡", "踩点加速"],
      "evidence": "flight.js 绳索拉力/增速；trials.js 计时挑战"
    }
  ],
  "themes": ["上海陆家嘴城市地标"],
  "mode": ["single-player", "time-trial"],
  "classifier": {
    "method": "ai",
    "reviewed": false,
    "date": "2026-12-30"
  },
  "notes": "可选：边界情形、清单未覆盖的机制、待复核点"
}
```

## 字段规则

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| `gameId` | 是 | 字母/数字/中文/下划线/连字符（不含空格/路径分隔符），同一目录内唯一。默认取 manifest/package 名或目录名 |
| `title` | 是 | 显示名 |
| `primary.categoryId` | 是 | 必须是 36 类 ID 之一 |
| `primary.confidence` | 是 | `high` / `medium` / `low` |
| `primary.evidence` | 是 | 非空，说明核心循环依据 |
| `secondary[]` | 否 | 每项 `categoryId` + `reason`；不得与 primary 重复 |
| `mechanics[]` | **是** | 至少一条属于 `primary`；`categoryId` + `mechanics[]`（必须属于该类的 8 项）+ `evidence` |
| `themes[]` | 否 | 主题标签（海底/武侠/校园…），不是大类 |
| `mode[]` | 否 | 单机/多人/合作/计时/关卡制…（自由文本） |
| `classifier.reviewed` | 否 | 布尔；AI 初判 `false`，人工复核后 `true`。批量结果建议保留复核状态 |
| `notes` | 否 | 边界说明、清单未覆盖机制、置信度理由 |

## 批量

- 一个游戏一个 `<gameId>.json`，放在同一目录
- 或一个数组文件（每项同样结构）
- `node scripts/taxonomy.mjs catalog <dir>` → 按大类统计 + 清单表
- 校验：`node scripts/taxonomy.mjs validate <dir>/<gameId>.json`
