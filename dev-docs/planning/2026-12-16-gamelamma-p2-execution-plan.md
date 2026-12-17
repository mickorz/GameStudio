# GameLamma P2 执行计划（全局聚合页与搜索）

- 日期：2026-12-16
- 前置：P1 已完成（tag `gamelamma-p1`）
- 依据：dev-docs/design/2026-12-16-appllama-replica-game-research-portal.md 清单 C1~C3 + 搜索

---

## 一、目标与验收（一句话）

导航四个入口全部可用：`/screens` 全站界面流、`/flows` 全站流程索引、`/elements` 元素族浏览、搜索框可搜游戏/屏幕/元素；样式对齐检查每阶段 11/11 PASS。

## 二、任务分解

### T12a /screens 全站界面流（规模 M）

- `queries.ts` 增 `listAllScreens(limit)`：screens JOIN games 扁平聚合 + 元素计数
- 替换占位页：卡片网格（截图 + 游戏名 + 屏名 + 类型徽章 + 元素数），点击进单屏页
- 顶部游戏筛选（复用首游戏标签模式，searchParams ?game=）
- 验收：全站 6 屏（4+2）全部渲染、筛选可用、卡片点击跳转正确

### T12b /flows 全站流程索引（规模 S）

- `queries.ts` 增 `listAllFlows()`：flows JOIN games
- 替换占位页：流程卡片（游戏 + 流程名 + 屏序列 SCR-xxx 链 + verified 徽章），点击跳该游戏 flows 页
- **范围说明**：appllama 的跨游戏同名流程对比依赖标准化 flow slug（welcome-screen 等）；本站流程名为自由中文文本，无标准 slug，跨游戏同名对比暂不可行——按「全站流程索引 + 跳转」落地，跨游戏对比登记为数据标准化后的后续项（不建表，等采集 skill 支持 flow slug）
- 验收：全站 6 流程（3+3）渲染、跳转正确

### T12c /elements 元素族浏览（规模 M）

- `queries.ts` 增 `elementTypeStats()`（GROUP BY type 计数）与 `listElementsByType(type, limit)`
- 替换占位页：类型卡（type + 计数）点击展开该族元素列表（元素名 + 所属游戏/屏，行内跳单屏页）
- 验收：antpixelpuzzle 29 元素按 type 分组正确；行点击跳对应单屏页

### T13 搜索（规模 M）

- `queries.ts` 增 `search(q)`：games.title/genre、screens.name、elements.name 三组 LIKE，各限 10 条
- 新增 `/search` 页（SSR，searchParams ?q=）；导航搜索框解除 disabled 接 form GET
- 验收：搜「蚂蚁」命中游戏与屏幕；空结果显示引导文案

## 三、执行顺序与检查

T12a → T12b → T12c → T13，每任务一个 commit + push；**每阶段跑 `style-align-check.mts`（11 规则）**；进度同步 `dev-docs/progress/执行进度.md`；P2 完成打 tag `gamelamma-p2` + 成稿 P2 执行报告。

## 四、风险与对策

| 风险 | 对策 |
| --- | --- |
| 元素族列表过大无分页卡顿 | 当前两包 ≤40 元素，LIMIT 200 兜底；数据量上来再分页 |
| LIKE 中文大小写 | SQLite LIKE 对 ASCII 大小写不敏感、对中文逐字匹配，符合需求 |
| 跨游戏流程对比不可用 | 已登记原因（无 flow slug），不硬造聚合 |

## 五、引用

- 设计依据：dev-docs/design/2026-12-16-appllama-replica-game-research-portal.md（清单 C1~C3）
- P1 报告：dev-docs/progress-result/P1-执行报告.md
- 样式对齐流程：scripts/style-align-check.mts（每阶段必跑）
