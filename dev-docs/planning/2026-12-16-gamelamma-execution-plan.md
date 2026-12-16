# GameLamma 实施执行计划（P0 详细分解）

- 日期：2026-12-16
- 依据：dev-docs/design/2026-12-16-appllama-replica-game-research-portal.md（方案已确认）
- 范围：P0 全任务（文件级分解）+ P1~P3 概要
- 执行目录：`GameLibrary/gamelamma/`（新建工程，不动 game-research 原始文件）

---

## 一、目标与验收

### P0 最终验收（一句话）

`docker compose up` 起单容器，浏览器打开 `localhost:3000`：
1. 首页看到 2 个游戏卡片（蚂蚁搬画、crispy-squishy-3d），可排序可点进；
2. 详情页看到指标卡、flow 标签、按 flow 分组的全量截图（图来自挂载卷，非拷贝）；
3. 重启容器，数据库重建不报错（幂等）。

### 本地开发验收（Windows）

`npm run ingest && npm run dev`，同上两条在 `localhost:3000` 可复现（媒体路径指向本地 game-research）。

## 二、类比理解

把 GameLamma 想成一家**门店**：

| 角色 | 对应物 | 特点 |
| --- | --- | --- |
| 原料仓库 | `game-research/` 资料包 | 唯一事实源，只读，永不搬动 |
| 上货员 | ingest 脚本 | 开门（容器启动）时把原料摆上货架，摆错重摆（幂等先删后插） |
| 货架 | SQLite（6 张表） | 只是陈列投影，仓库没了货可重上，货架丢了可重建 |
| 店面 | Next.js SSR | 只看货架不看仓库（查询），挂图直接从仓库墙上调（media 路由零拷贝） |
| 顾客 | 浏览器 | 只读，不碰仓库不碰货架 |

**核心纪律：唯一写入方是上货员（ingest），店面永不写库。**

## 三、P0 任务分解（T1~T8）

### T1 工程脚手架（规模 S）

**做什么**：手动初始化（不用 create-next-app，避免模板噪音）Next.js 15 App Router + TypeScript + Tailwind 工程。

**产出**：

```text
GameLibrary/gamelamma/
├── package.json              next / react / react-dom / tailwindcss / better-sqlite3 / marked
├── tsconfig.json             strict
├── next.config.ts            output: 'standalone'（Docker 用）
├── tailwind.config + 全局 css
├── src/app/layout.tsx        根布局（T5 填导航）
├── src/app/page.tsx          首页占位
├── .gitignore                node_modules / .next / data/*.db
└── .dockerignore
```

**验收**：`npm run dev` 出占位页，`npm run build` 通过。

### T2 数据层：schema + db 访问（规模 S）

**做什么**：建表 DDL、只读 DB 连接、类型定义。

**产出**：
- `schema.sql` —— 6 张表（games / screens / elements / flows / explorations / design_docs）+ 4 个索引，DDL 以设计文档 8.2 节为准
- `src/lib/db.ts` —— better-sqlite3 单例：库文件不存在时先执行 schema.sql；对外只导出 `getDb()`（readonly 打开）与 `initDb()`（ingest 用）
- `src/lib/types.ts` —— TS 类型（所有资料包可选字段一律 optional：`states[]`、`overlayOf` 可空）

**验收**：`initDb()` 空库建表成功；`getDb()` 只读打开不报错。

### T3 ingest 导库脚本（规模 L，P0 核心）

**做什么**：扫描 `game-research/*/`（有 manifest.json 即资料包），全量解析入 6 张表。

**产出**：`scripts/ingest.mjs`，CLI：

```bash
node scripts/ingest.mjs [--dry-run] [--root <path>]   # 默认 root 从 GAME_RESEARCH_ROOT 环境变量取
```

**处理逻辑**：

| 源文件 | 目标表 | 转换要点 |
| --- | --- | --- |
| manifest.json | games | coverage 计算：屏幕数/流程数/元素数/explored·skipped 计数，存 coverage_json |
| game.md | games.doc_md | 首行 `# 标题`、`类型`行、`采集日期`行正则抽取 title/genre |
| screens/screens.json | screens + elements | elements[] 拆行入库；image_path 换算为页面地址 `/media/<gameId>/screens/img/<file>` |
| flows/flows.json | flows | 原样字段映射 |
| exploration.json | explorations | entries[] 拆行；note/reason 可空 |
| design/design.md | design_docs | 原文 + 调色板表格正则提取为 palette_json（`\| 用途 \| HEX \| 界面 \|` 表） |

**幂等**：单包事务内 `DELETE FROM 各表 WHERE game_id=?` 再 INSERT。

**容错与校验**（关键）：
- 单包解析失败：日志记 error，跳过该包，不阻断其他包，exit code 仍 0（有失败包时打印 WARN 汇总）
- **路径校验**：每张截图 `screenshot` 字段指向的文件用 fs 校验存在性；不存在记 WARN（Windows 开发不敏感、Linux 容器大小写敏感，这里提前暴露）
- `--dry-run`：只解析与校验，不写库，输出统计报告（每包几屏几流几元素、缺失文件清单）

**测试脚本（按项目规范随脚本编写）**：`scripts/ingestExample.mjs` —— 以真实两个资料包跑 ingest 后断言不变量：games=2、每包 screens 数 = manifest.screens 长度、elements 总数 > 0、flows 均有 entry 屏。`node scripts/ingestExample.mjs` 全绿即通过。

**验收**：对现有 2 包跑完无 error；`ingestExample.mjs` 断言全过；重复跑两遍结果一致（幂等）。

### T4 media 媒体路由（规模 S）

**做什么**：`src/app/media/[...path]/route.ts`，把页面地址映射回卷内真实文件。

**产出**：
- 环境变量 `GAME_RESEARCH_ROOT`（compose 里 `/data/game-research`，本地 `../../game-research`）
- route handler：`path.join` + `path.resolve` 后**必须以 ROOT 开头**（防 `..` 逃逸）；MIME 表（png/jpg/jpeg/webp/svg/mp4）；`Cache-Control: public, max-age=3600`
- 404 处理：文件不存在返回 404 JSON

**验收**：`/media/antpixelpuzzle/screens/img/SCR-001-home.png` 返回 200 图片；`/media/../package.json` 拒绝。

### T5 布局与设计 token（规模 M）

**做什么**：从 appllama 归档 CSS 抄设计 token，建全站布局。

**产出**：
- `tailwind.config` 语义色（实测归档值）：`ink 13 13 13`（页面底）、`ink-soft 25 25 25`（卡片）、`brand 240 220 200`（羊驼米色强调）、`label-primary 247 247 247`、`label-secondary 174 174 174`、`label-tertiary 115 115 115`、`border 240 220 200 14%`
- `src/app/layout.tsx`：顶部导航（GameLamma logo + 游戏库 / 界面 / 流程 / 设计模式 / 搜索占位）+ footer（内部研究声明：内容仅限内部参考）
- 通用组件：`GameCard`、`StatCard`（指标卡）、`TagNav`（flow 标签条）——本任务只建组件骨架与样式，数据接入在 T6/T7

**验收**：占位页呈现 appllama 观感的深色导航骨架；token 与归档一致。

### T6 首页卡片网格（规模 M）

**做什么**：`src/app/page.tsx` 服务端读库渲染。

**功能**（对齐清单 A2/A3/A4/A5）：
- Hero：GameLamma + 一句话定位 + 统计（N 个游戏 · N 屏 · N 流程）
- 类型标签条：`SELECT genre, COUNT(*) FROM games GROUP BY genre`
- 排序（searchParams 驱动，无客户端 JS）：最近采集（默认）/ 最多界面 / 最多流程 / A→Z
- 卡片：首屏截图缩略（media 地址）+ 标题 + 类型 + 屏幕数/流程数/元素数 + 覆盖率

**验收**：两个包的卡片正确渲染，四种排序可切换（URL 参数）。

### T7 游戏详情页（规模 L）

**做什么**：`src/app/games/[gameId]/page.tsx` + 子路由。

**页面结构**（对齐 B2/B3/B4/B8，自上而下）：
1. 面包屑（类型）+ 标题 + 副标题
2. 指标卡 7 张：界面数 / 流程数 / 元素标注数 / 探索覆盖率 / 采集工具 / 交互模式 / 采集日期（StatCard 复用）
3. flow 标签导航（All + 各 flow；锚点定位到对应分组）
4. 资产流：screens 按 flow 分组网格，卡片 = 截图 + 名称 + 类型徽章 + 元素数；点击进 `/games/[gameId]/screens/[screenId]`（P0 先做单屏基础页：图 + 元素表格，为 P1 叠层留位）
5. unexplored 提示条（unexplored_json 渲染：入口 + 原因）
6. game.md 原文渲染（marked 转 HTML，内容为自有 skill 产出、可信源，直接注入）

**验收**：两包详情页全量截图可见；flow 标签正确分组过滤；game.md 正常渲染。

### T8 Docker 化（规模 M）

**做什么**：单容器交付。

**产出**：
- `Dockerfile`（多阶段：deps → build → runner）
  - 基镜像 **node:22-slim**（不用 alpine：better-sqlite3 在 musl 下需源码编译，slim 有 glibc prebuilt）
  - build 阶段 `next build`（standalone 输出）；runner 只带 `.next/standalone` + `.next/static` + `public` + `scripts/ingest.mjs` + `schema.sql` + node_modules 中的原生模块
- `docker-entrypoint.sh`：`node scripts/ingest.mjs --root /data/game-research && node server.js`
- `docker-compose.yml`：端口 3000；卷 `../../game-research:/data/game-research:ro` + `gamelamma-db:/data/db`

**验收**（即 P0 总验收）：`docker compose up --build` 后完成第一节 3 条验收；`docker compose restart` 幂等重建通过。

## 四、P1~P3 概要

| 阶段 | 任务 | 内容 | 规模 |
| --- | --- | --- | --- |
| P1 | T9 元素标注叠层 | 客户端组件：SVG absolute overlay 按 bounds 画框；hover 高亮 + 侧栏元素列表；点击元素卡片高亮对应框 | M |
| P1 | T10 流程图视图 | `/games/[id]/flows`：SVG 有向图（节点=屏幕、边=explorations 交互），节点点击跳对应屏 | L |
| P1 | T11 设计规范页 | `/games/[id]/design`：design.md 渲染 + palette_json 色板卡片（点击复制 HEX） | S |
| P2 | T12 全局聚合页 | `/screens`（全站界面流）、`/flows`（跨包同名流程对比）、`/elements`（按 type 聚合） | M |
| P2 | T13 搜索 | LIKE 起步（游戏名/类型/屏名），量上来后升 FTS5 | S |
| P3 | T14 打磨 | row/grid 切换、收藏（localStorage）、About 页、evidence 溯源（actions.jsonl 入库） | M |

## 五、依赖关系

```mermaid
flowchart TD
    T1[工程脚手架] --> T2[schema 与 db 访问]
    T2 --> T3[ingest 导库脚本]
    T3 --> T3E[ingestExample 测试]
    T3 --> T4[media 媒体路由]
    T1 --> T5[布局与设计 token]
    T5 --> T6[首页卡片网格]
    T3 --> T7[游戏详情页]
    T6 --> T8[Docker 化]
    T7 --> T8
    T8 --> P1[P1 三大独有视图]
    P1 --> P2[P2 全局聚合页与搜索]
    P2 --> P3[P3 打磨]

    subgraph 并行机会
        T5[T5 布局可与 T3 ingest 并行]
    end
```

关键路径：T1 → T2 → T3 → T7 → T8（ingest 数据没落地前，T6/T7 只能写查询占位）。

## 六、风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| better-sqlite3 在 alpine 编译失败 | 容器起不来 | 用 node:22-slim（glibc prebuilt）；Dockerfile 里锁 node 版本 |
| 截图文件名大小写（Windows 开发 / Linux 容器） | 容器内 404 | T3 ingest 做存在性校验提前暴露；media 路由 404 带明确日志 |
| 资料包字段演进（states/overlayOf 可空） | 页面崩溃 | 类型全 optional；详情页渲染做逐字段判空（显式空态，不吞错） |
| md 渲染 XSS | 内部工具风险低 | 内容来自自有 skill 产出（可信源）；后续对外开放前换 sanitize |
| Next.js 15 App Router 缓存读旧库 | 数据更新后页面不刷新 | 页面全部 `export const dynamic = 'force-dynamic'`（数据量小，无需缓存调优） |
| 服务器部署无公网域名/HTTPS | 访问方式 | compose 端口暴露即可，反代由服务器侧统一处理（不在本计划范围） |

## 七、提交策略与进度记录

- 每完成一个 T 任务一个 commit（`feat(gamelamma): T3 ingest 导库脚本` 风格），P0 完成打 tag `gamelamma-p0`。
- 进度记录：`dev-docs/progress/执行进度.md` 建表跟踪 T1~T14；P0 完成后在 `dev-docs/progress-result/` 写《P0-执行报告.md》（交付清单、验收结果、遗留问题）。
- 方案级变更回填设计文档，任务级偏差在本文档记录。

## 八、引用

- 设计方案：dev-docs/design/2026-12-16-appllama-replica-game-research-portal.md（SQLite schema 见其 8.2 节）
- appllama 归档设计 token 实测来源：thirdparties/appllama/archive-appllama/files/appllama.io/_next/static/css/（bg-ink 13 13 13、brand 240 220 200 等语义变量）
- 资料包契约样例：game-research/antpixelpuzzle/（manifest.json、screens/screens.json、flows/flows.json、exploration.json、design/design.md）
- Next.js standalone Docker 官方指引：https://nextjs.org/docs/app/building-your-application/deploying#docker
- better-sqlite3 prebuilt 二进制说明：https://github.com/WiseLibs/better-sqlite3/tree/master/docs
- SQLite JSON 函数：https://www.sqlite.org/json1.html
