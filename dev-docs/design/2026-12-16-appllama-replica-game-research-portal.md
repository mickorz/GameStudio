# appllama 复刻与 game-research 前端展示分析

- 日期：2026-12-16
- 状态：待评审（复刻清单待勾选）
- 参考：appllama 站点归档（junction：`thirdparties/appllama`，源 `webbuild-kb/workspace/appllama`）
- 目标：复刻 appllama 的站点形态，把 `game-research/` 采集资料包结构化后在新的前端网站上展示

---

## 一、结论先行

1. appllama 的产品形态是「**App Store 顶级游戏的设计分析库**」：以 app 为入口，按 **flow（用户流程）** 分组展示截图/视频资产，每个资产带 AI 分析标注（UI 元素、色板、字体）。它卖的是"设计分析"本身。
2. `game-research/` 资料包与之**高度同源**：一个资料包 ≈ 一个 app 条目；`flows.json` ≈ appllama 的 flow；`screens.json`（截图 + 元素级标注）≈ appllama 的 section/assets + meta。**复刻可行，且数据模型几乎一一对应。**
3. 方向性差异：appllama 的数据来自 App Store 抓取（营收/排名/评分），我们的数据来自**实机交互采集**（元素坐标、交互探索图、设计规范提炼）。复刻时**网站骨架照搬，数据卡片换成我们的分析维度**——这恰好是我们更强的地方（bounds 坐标、探索路径、design.md 设计模式是 appllama 付费墙里的东西）。
4. 建议技术路线：**静态站点生成（SSG），构建期直读资料包 JSON，不引入数据库、不引入后端**。

## 二、appllama 站点剖析（实测归档）

### 2.1 路由全集

| 路由 | 作用 | 归档状态 |
| --- | --- | --- |
| `/` | Hero slogan + 分类标签 + 排序器 + app 卡片网格（grid/row 双视图） | 已采集 |
| `/explore` | 浏览器（同首页网格） | 已采集 |
| `/apps/<id>/<slug>` | **详情页**：指标卡 + flow 标签导航 + 资产流（含 Pro 付费墙） | 21 个已采集 |
| `/screens` | 全站截图瀑布流（跨 app 的屏幕浏览） | 已采集 |
| `/flows` + `/flows/<flow>` | 流程维度浏览（同名 flow 跨 app 对比，如 welcome-screen） | 已采集 |
| `/elements` + `/elements/<family>` | UI 元素族浏览（buttons-ctas、splash-launch 等 family 归类） | 已采集 |
| `/pricing`、`/mcp`、`/copyright`、`/privacy`、`/terms`、`/refund`、`/company/*` | 商业化与法务 | 已采集 |

### 2.2 数据模型（来自 `/api/v1/public/apps/<id>.json`）

```
app
├─ 元数据: external_app_id / slug / name / subtitle / full_description
│          publisher_name / categories[] / languages[] / top_countries[]
├─ 指标:   average_rating / total_ratings / ratings_breakdown(五星分布)
│          revenue_display(月营收估算) / downloads_display / category_rank
│          current_version / *_release_date / last_updated_date
├─ 媒体:   store_screenshots[] / cover(video+poster) / captures[]
│          screens_count / images_count / videos_count
└─ 分析:   flows[](flow 名 + count + locked)          ← 付费维度
           sections[] (section_id/label/assets[])
             └─ assets[]: kind(video|image) / url / slot / flow
                          is_primary
                          meta.ui_elements[] / meta.colors[]
                          meta.fonts[] / meta.timestamps{}
                          meta.ui_element_refs[](label→family)
```

### 2.3 技术栈

- Next.js App Router（React RSC，`_rsc` 路由预取、SSR HTML）
- Tailwind CSS，语义化设计 token（`bg-ink`、`text-label-primary`、`font-sans`）
- Cloudflare CDN + `/cdn-cgi/image` 图片优化
- 回放归档由 UIForge replay server（serve.mjs）还原为 `https://appllama.localhost` 本地站点，**21 条路由全部可回放访问**（体检报告：全部路由渲染正常）

### 2.4 详情页版式（自上而下）

1. 面包屑（分类）+ 收藏按钮 + US 排名
2. 标题 + 副标题
3. 指标卡 7 张：Revenue（Pro 锁）/ Downloads / Rating / Price / Shipped / Updated / Publisher
4. **flow 标签导航**（All / Welcome / Onboarding / Paywall / Gameplay… / Others）
5. 资产流：按 flow 分组的截图/视频序列，每项带分析标注（如 "Publisher Splash"、"Terms of Use Consent"），部分 Pro 锁定
6. "N flows, screen by screen" 收尾 + 相似推荐（`/similar.json`）

## 三、game-research 资料包剖析

两个资料包（antpixelpuzzle、crispy-squishy-3d）结构完全一致，由 `game-design-capture` skill 产出：

| 文件 | 内容 | 结构化程度 |
| --- | --- | --- |
| `manifest.json` | 包级元数据：gameId、source、capturedAt、tool、viewport、screens[]、flows[]、**unexplored[]**（未探索入口 + 原因）、interactionMode | 高 |
| `game.md` | 人工总览：类型、来源、用途声明（仅限内部参考） | 文本 |
| `exploration.json` | **交互探索图**：entries[]（element → resultScreen 的交互边、status、note）、coverage 指标 | 高 |
| `screens/screens.json` | **界面库**：每屏 id/name/type/screenshot/viewport/overlayOf/flows 关联/states[]/**elements[]**（type、name、position、归一化 bounds、style 色彩形状、source visual/dom） | 高 |
| `screens/screens.md`、`screens/img/` | 人工标注文档 + 截图资产 | 文本+图片 |
| `flows/flows.json` | 流程图：entry、exits、screens 序列、verified 状态 | 高 |
| `design/design.md` | **设计规范提炼**：调色板表、字体排版、布局网格、动效观察、设计模式清单 | 文本 |
| `evidence/` | actions.jsonl（操作日志）、shots/、snapshots/（DOM 证据） | 原始证据 |

## 四、模型映射与缺口

### 4.1 映射表（appllama → game-research）

| appllama 概念 | game-research 对应 | 说明 |
| --- | --- | --- |
| app 条目 | 资料包（manifest.json） | gameId ↔ slug |
| `flows[]` | `flows/flows.json` + `exploration.json` | 我们是**有向交互图**，更强 |
| `sections[].assets[]` | `screens/screens.json` 每屏 + `screens/img/` | 每屏带元素标注 |
| `asset.meta.ui_elements` | `screens[].elements[]`（type/name） | 一致 |
| `asset.meta.colors / fonts` | `design.md` 调色板 + `elements[].style` | 一致，我们更精确 |
| `asset.meta.timestamps`（视频） | 暂无视频资产 | 缺口（可后补 mp4 录制） |
| 指标卡（营收/排名/评分） | 暂无 App Store 元数据 | 缺口（可选后补） |
| 相似推荐 similar | 暂无 | 可按类型标签聚合 |
| Pro 付费墙 | 无付费概念 | **删除**（内部工具） |

### 4.2 我们独有、appllama 没有的（展示上的机会）

1. **元素级 bounds 坐标**：`elements[].bounds` 是归一化坐标——可在截图上做**元素标注叠层**（hover 高亮、点选查看），appllama 只有文字标签。
2. **交互探索图**：`exploration.json` + `flows.json` 是真实操作验证过的有向图——可做**流程图可视化**（点击屏幕节点跳转对应截图），appllama 只有线性资产流。
3. **design.md 设计模式**：人工提炼的调色板/排版/动效/模式分析——做**设计规范页**（色板卡片可复制 HEX），appllama 把这类分析锁在 Pro 付费墙后。
4. **unexplored 清单**：未探索入口及原因——展示采集覆盖率，诚实标注边界。
5. **evidence 链**：actions.jsonl 操作日志 + DOM 快照——可做"证据溯源"（点击结论跳原始证据），提升资料包可信度。

### 4.3 数据结构化方案

不改动资料包原始文件（它们是采集产物，应保持 skill 产出契约），**构建期聚合**：

```text
资料包 JSON 原样读取 → 聚合脚本（Node）→ 站点类型化数据 → SSG 生成页面
```

聚合产物（`content/index.json`）：

```text
site index
├─ games[]                     每个资料包一条
│   ├─ gameId / title / genre / source / capturedAt / interactionMode
│   ├─ coverage: { screens, flows, elements, explored, unexplored[] }
│   ├─ screens[]: id / name / type / image / elements[] / flows[]
│   ├─ flows[]:   id / name / entry / exits / screens[] / status
│   ├─ design:    { palette[] / typography / layout / motion / patterns[] }   ← 从 design.md 结构化或整页渲染
│   ├─ evidence:  { actions[] / snapshots }
│   └─ docs:     game.md 原文渲染
└─ facets: types[] / flowsByName[] / elementFamilies[]   ← 供 /flows /elements 页面
```

`design.md` 是自由文本，两个方案：a) 整页原样渲染（零成本）；b) 提取调色板表格转为可交互色板（建议做，量小收益大）。**建议 a 起步 + b 增强。**

### 4.4 页面 → 数据对应（新站路由规划）

| 新站路由 | 数据源 | 对标 appllama |
| --- | --- | --- |
| `/` | site index（games 卡片 + facets） | 首页卡片网格 |
| `/games/<gameId>` | 单包聚合数据 | `/apps/<id>/<slug>` 详情页 |
| `/games/<gameId>/screens/<screenId>` | screens.json 单屏 | 资产流单项（我们独立成页，带元素标注） |
| `/games/<gameId>/flows` | flows.json + exploration.json | flow 标签导航（我们升级为流程图视图） |
| `/games/<gameId>/design` | design.md + 聚合色板 | （appllama Pro 内容，我们免费全量） |
| `/screens` | 全站 screens 扁平流 | `/screens` |
| `/flows`、`/elements` | facets 聚合 | 同名页面 |
| `/about`（用途声明、采集方法） | — | 对标 pricing/copyright 的位置，换成研究声明 |

## 五、复刻清单（请逐项勾选：保留 / 修改 / 删除）

> 勾选说明：每项给出我的建议，你确认或改。✔=建议保留原样，✎=保留但按我们的数据改，✘=建议不做。

### 5.1 全站框架

| # | 项 | 建议 | 说明 |
| --- | --- | --- | --- |
| A1 | 顶部导航：Apps / Explore / Screens / Flows / UI Elements / Search | ✎ 改为「游戏库 / 界面 / 流程 / 设计模式 / 搜索」 | 六项骨架照搬，命名换我们的领域 |
| A2 | 首页 Hero（slogan + "N 个游戏，逐屏拆解" + 主 CTA） | ✔ | 文案换成我们的定位 |
| A3 | 分类标签条（横向滚动） | ✎ | App Store 分类 → 游戏类型（像素解谜 / 解压休闲 / …） |
| A4 | 排序器（Recently added / Top revenue / … / A→Z） | ✎ | 删营收排序，保留：最近采集 / 最多界面 / 最多流程 / A→Z |
| A5 | app 卡片网格（icon + 名称 + screens 数 + 指标 + grid/row 切换） | ✎ | icon→首屏截图，screens 数→界面数，营收→覆盖率 |
| A6 | grid/row 双视图切换 | ✔ | 纯 UI，照搬 |
| A7 | 深色 ink 底 + 语义化设计 token（bg-ink / text-label-primary） | ✔ | 归档里可直接参考其样式体系 |
| A8 | 搜索 | ✔ | 构建期生成静态索引，前端过滤即可 |

### 5.2 详情页

| # | 项 | 建议 | 说明 |
| --- | --- | --- | --- |
| B1 | 头部：分类面包屑 + 收藏 + 排名徽章 | ✎ | 排名→采集日期/工具；收藏可保留（localStorage） |
| B2 | 指标卡 × 7（营收/下载/评分/价格/上线/更新/发行商） | ✎ | 换成：界面数 / 流程数 / 元素标注数 / 探索覆盖率 / 采集工具 / 交互模式 / 来源 |
| B3 | flow 标签导航（横向 tab） | ✔ | 直接映射 flows.json |
| B4 | 资产流（按 flow 分组的截图序列 + 每项分析标注） | ✔ | 我们的数据更细：标注=元素列表 |
| B5 | **元素标注叠层**（截图上 hover 显示 bounds 框 + 元素名） | ➕ 新增 | 我们的独有数据，appllama 没有 |
| B6 | **流程图视图**（exploration 交互图可视化，节点=屏幕，边=交互） | ➕ 新增 | 替代 appllama 线性流的升级项 |
| B7 | **设计规范页**（调色板可复制 / 排版 / 布局 / 动效 / 模式清单） | ➕ 新增 | design.md 的结构化展示 |
| B8 | unexplored 提示条（未探索入口 + 原因） | ➕ 新增 | 覆盖率诚实标注 |
| B9 | evidence 溯源（结论 → 原始操作日志/快照） | ➕ 新增（可后置） | 优先级低于 B5~B7 |
| B10 | 相似推荐（similar apps） | ✘ 暂缓 | 资料包少（2 个），凑不出推荐；类型标签聚合替代 |
| B11 | Pro 付费墙 / Unlock 提示 | ✘ | 内部工具无付费概念 |
| B12 | 视频资产（cover/video） | ✘ 暂缓 | 资料包暂无视频；采集 skill 后续支持后接入 |

### 5.3 全局浏览维度

| # | 项 | 建议 | 说明 |
| --- | --- | --- | --- |
| C1 | `/screens` 全站界面瀑布流 | ✔ | 所有资料包 screens.json 扁平聚合 |
| C2 | `/flows` 流程列表 + `/flows/<name>` 跨游戏同名流程对比 | ✔ | welcome-screen 式对比在竞品研究里价值高 |
| C3 | `/elements` UI 元素族浏览（family 归类） | ✎ | 从 elements[].type 归类（text/ad/button/image…） |
| C4 | Explore 页 | ✎ | 与首页网格合并，导航少一项（或保留独立路由复用组件） |

### 5.4 非核心（appllama 有、我们基本不要）

| # | 项 | 建议 | 说明 |
| --- | --- | --- | --- |
| D1 | Pricing / Go Pro / Get started | ✘ | 无商业化 |
| D2 | MCP 页 | ✘ 暂缓 |appllama 卖 MCP 数据服务；我们若做 skill-MCP 集成再说 |
| D3 | 公司页 / 法务页（copyright/privacy/terms/refund） | ✘ → 一页 About | 换成"用途声明：仅限内部竞品研究"（资料包本身的要求） |
| D4 | 登录态 / 账号体系 | ✘ | 内部静态站，无需账号 |
| D5 | 多用户收藏云同步 | ✘ | 收藏用 localStorage 即可（若 B1 保留） |

### 5.5 已决策记录（2026-12-16 用户确认）

| 决策点 | 结论 |
| --- | --- |
| 站内名称 | **GameLamma**（导航 logo 位） |
| 部署形态 | **Docker 容器部署到服务器** |
| 数据存储 | **SQLite**：ingest 脚本把资料包结构化入库（含页面地址），网站运行时读库显示 |

> 技术栈与架构随决策更新，见第八节《GameLamma 结构化与 SQLite 设计》。

## 六、技术方案

| 决策点 | 结论 | 理由 |
| --- | --- | --- |
| 框架 | **Next.js（App Router）+ TypeScript + Tailwind** | appllama 同款技术栈，复刻形态最直接；SSR 读库渲染，同时负责页面、媒体路由、API |
| 数据库 | **SQLite + better-sqlite3** | 单文件、同步 API、零运维，Docker 单容器即可跑；数据量级（几十个资料包）远不到换 PG 的阈值 |
| 导库 | ingest 脚本（Node）扫 `game-research/*/` → 建表写入，幂等重跑 | 资料包仍是唯一事实源，DB 是展示投影 |
| 样式 | Tailwind + 从 appllama 归档抄设计 token（色板/间距/字体比例） | 归档 HTML 里 class 可直接参考 |
| 交互岛屿 | 仅 2 个：元素标注叠层（B5）、流程图视图（B6） | 其余服务端渲染 |
| 新增目录 | `GameLibrary/gamelamma/`（站点工程），遵循一游戏一目录惯例 | 不动 game-research 原始文件 |

```mermaid
flowchart LR
    A[game research 资料包] --> B[ingest 导库脚本]
    B --> C[SQLite 数据库]
    C --> D[Next js 服务端渲染]
    E[资料包截图文件] --> F[media 媒体路由读卷]
    D --> G[首页卡片网格]
    D --> H[游戏详情页]
    D --> I[界面浏览与标注叠层]
    D --> J[流程图视图]
    D --> K[设计规范页]
    F --> I
    D --> L[Docker 容器对外服务]
    F --> L
```

## 七、实施路线（草案）

1. **P0 复刻骨架**：SQLite schema + ingest 脚本（读 2 个资料包）+ Next.js 工程 + 首页网格 + 详情页（指标卡 + flow 标签 + 资产流），数据全部来自 DB。验收：`docker compose up` 后能浏览两个资料包全量截图。
2. **P1 三大独有视图**：元素标注叠层（B5）→ 流程图视图（B6）→ 设计规范页（B7）。
3. **P2 全局维度**：/screens、/flows、/elements 聚合页 + 搜索（SQLite LIKE 或 FTS5）。
4. **P3 打磨**：row/grid 切换、收藏、unexplored 条、About 页、（可选）evidence 溯源。

每步产出进 `dev-docs/progress/`，方案变更回填本文档。

## 八、GameLamma 结构化与 SQLite 设计

### 8.1 总体架构

```text
game-research/（只读事实源，Docker 卷挂载）
        │
        ▼ 容器启动时执行（幂等）
  ingest 脚本：扫 manifest / exploration / screens.json / flows.json / design.md / game.md
        │
        ▼
  /data/db/gamelamma.db（SQLite，持久化卷）
        │
        ▼ 运行时
  Next.js（SSR 读库 + media 路由按页面地址回卷读文件）
```

职责划分：
- **资料包 = 唯一事实源**，SQLite 是它的展示投影（可随时删库重建）。
- **ingest = 唯一写入方**，站点只读。
- **截图文件不进库不进镜像**：DB 存「页面地址」（站点 URL），media 路由映射回挂载卷里的真实文件。

### 8.2 SQLite Schema（6 表）

```sql
-- 游戏条目：一个资料包一行
CREATE TABLE games (
  id              INTEGER PRIMARY KEY,
  game_id         TEXT NOT NULL UNIQUE,       -- antpixelpuzzle
  title           TEXT NOT NULL,              -- 蚂蚁搬画（取自 game.md 首行标题）
  genre           TEXT,                       -- 像素解谜（game.md 类型行）
  source          TEXT,                       -- manifest.source
  captured_at     TEXT,                       -- manifest.capturedAt
  tool            TEXT,                       -- manifest.tool
  interaction_mode TEXT,                      -- manifest.interactionMode
  environment_json TEXT,                      -- viewport / dpr
  unexplored_json TEXT,                       -- 未探索入口 [{entry, reason}]
  coverage_json   TEXT,                       -- 首页卡片冗余指标 {screens, flows, elements, explored, skipped}
  doc_md          TEXT                        -- game.md 原文（详情页渲染）
);

-- 屏幕：screens.json 一条一行
CREATE TABLE screens (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL REFERENCES games(game_id),
  screen_id   TEXT NOT NULL,                  -- SCR-001
  name        TEXT NOT NULL,                  -- Home / Level Select
  type        TEXT,                           -- home / gameplay / modal
  image_path  TEXT NOT NULL,                  -- 页面地址 /media/antpixelpuzzle/screens/img/SCR-001-home.png
  overlay_of  TEXT,                           -- 弹窗所覆盖的屏幕
  states_json TEXT,                           -- 屏幕状态
  flows_json  TEXT,                           -- 关联 flow 列表（冗余，免 join）
  UNIQUE(game_id, screen_id)
);

-- 元素标注：从 screens.elements[] 拆行，供叠层与元素族聚合页
CREATE TABLE elements (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL,
  screen_id   TEXT NOT NULL REFERENCES screens(screen_id),  -- 组合键见索引
  element_id  TEXT NOT NULL,                  -- ELM-001
  type        TEXT,                           -- text / ad / image / button
  name        TEXT,                           -- ANT PIXEL PUZZLE 像素点阵主标题
  position    TEXT,                           -- top-left
  bounds_json TEXT,                           -- {x,y,width,height} 归一化 0~1
  style_json  TEXT,                           -- {textColor, backgroundColor, shape}
  source      TEXT                            -- visual / dom
);

-- 流程：flows.json 一条一行
CREATE TABLE flows (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL REFERENCES games(game_id),
  flow_id     TEXT NOT NULL,                  -- FLOW-001
  name        TEXT NOT NULL,                  -- 关卡选择 → 核心玩法 → 返回
  entry       TEXT,                           -- SCR-001
  exits_json  TEXT,
  screens_json TEXT,                          -- [SCR-001, SCR-002]
  status      TEXT,                           -- verified
  UNIQUE(game_id, flow_id)
);

-- 探索记录：exploration.json entries[] 拆行（交互边）
CREATE TABLE explorations (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL REFERENCES games(game_id),
  entry_id    TEXT NOT NULL,                  -- ENT-001
  screen      TEXT,                           -- 起点
  element     TEXT,                           -- 触发元素描述
  status      TEXT,                           -- explored / skipped
  result      TEXT,                           -- 终点屏幕
  note        TEXT,
  reason      TEXT,                           -- skipped 原因
  UNIQUE(game_id, entry_id)
);

-- 设计规范：design.md 原文 + 结构化色板
CREATE TABLE design_docs (
  id           INTEGER PRIMARY KEY,
  game_id      TEXT NOT NULL UNIQUE REFERENCES games(game_id),
  doc_md       TEXT NOT NULL,                 -- design.md 原文
  palette_json TEXT                            -- 从调色板表格提取 [{purpose, hex, scenes}]
);

CREATE INDEX idx_screens_game ON screens(game_id);
CREATE INDEX idx_elements_game_type ON elements(game_id, type);
CREATE INDEX idx_flows_game ON flows(game_id);
CREATE INDEX idx_explorations_game ON explorations(game_id);
```

设计取舍：
- **elements 拆表**：/elements 元素族聚合页与 B5 叠层都按元素查询，拆表比 JSON 内嵌好查；渲染叠层时按 screen_id 一次取回。
- **screens.flows_json 冗余**：资料包里 screens 与 flows 是多对多且源数据已冗余，入库时原样保留，避免运行时 join。
- **coverage_json 冗余**：首页卡片指标若逐包 COUNT 每次都要解析 JSON 表，ingest 时算好存 JSON。
- **evidence（actions.jsonl / snapshots）不入库**：P3 溯源功能启动时再加表，现在 YAGNI。

### 8.3 ingest 流程与幂等

```text
扫描 game-research/*/ 目录（有 manifest.json 即视为资料包）
  → 读 manifest.json / game.md / exploration.json / screens/screens.json
    / flows/flows.json / design/design.md
  → 计算 coverage、解析 design.md 调色板表格
  → 事务内：按 game_id DELETE 旧数据再 INSERT（全量替换，幂等）
  → 输出摘要日志（每包几屏几流几元素，跳过原因）
```

- 触发时机：容器 entrypoint 先 `node scripts/ingest.mjs` 再 `next start`；本地开发 `npm run ingest` 手动触发。
- 幂等性：同包重复导入先删后插，结果一致；新资料包放入目录重启容器即出现。
- 容错：单包解析失败跳过并留日志，不阻断其他包导入。

### 8.4 页面地址与媒体映射

| 层 | 地址 |
| --- | --- |
| DB 存的页面地址 | `/media/<game_id>/screens/img/SCR-001-home.png` |
| Next.js media 路由 | `/media/[...path]/route.ts`：拼 `/data/game-research/<path>` 读文件流返回（带 Cache-Control 与 MIME） |
| 真实文件 | Docker 卷 `game-research/:/data/game-research:ro` |

安全约束：media 路由做路径规范化（拒绝 `..`），只允许读挂载卷内的文件。零拷贝：资料包图片原位置直接被站点服务，git 仓库与镜像都不膨胀。

### 8.5 Docker 部署形态

```text
GameLibrary/gamelamma/
├── src/                      Next.js 应用（页面 + media 路由 + lib/db）
├── scripts/ingest.mjs        导库脚本
├── schema.sql                建表 DDL（ingest 启动时若库为空先执行）
├── Dockerfile                多阶段构建：deps → build → runner（node:22-alpine）
└── docker-compose.yml
```

```yaml
# docker-compose.yml 骨架
services:
  gamelamma:
    build: .
    ports: ["3000:3000"]
    volumes:
      - ../../game-research:/data/game-research:ro   # 资料包只读
      - gamelamma-db:/data/db                        # SQLite 持久化
volumes:
  gamelamma-db:
```

- 单容器：Next.js 进程内嵌 ingest（启动时跑一次）与 better-sqlite3（同步驱动，无需连接池）。
- 备份 = 备份一个 db 文件；重建 = 删卷重启（资料包还在事实源里）。
- 未来换 PG 的触发条件：多容器写入 / 资料包数上到几百 / 需要并发写。当前 SQLite 足够。

### 8.6 页面 → 查询对应

| 页面 | 主要查询 |
| --- | --- |
| `/` 首页卡片网格 | `SELECT game_id, title, genre, coverage_json FROM games ORDER BY captured_at DESC` |
| `/games/<id>` 详情页 | games 单行 + screens（按 flow 分组）+ flows + design_docs + explorations 聚合 |
| `/games/<id>/screens/<sid>` 单屏叠层 | screens 单行 + `elements WHERE game_id=? AND screen_id=?` |
| `/games/<id>/flows` 流程视图 | flows + explorations（交互边）+ screens（节点） |
| `/screens` 全站界面流 | `SELECT * FROM screens JOIN games USING(game_id)` |
| `/flows/<name>` 跨包流程对比 | `SELECT * FROM flows WHERE name LIKE ?` 或标签匹配 |
| `/elements` 元素族 | `SELECT type, COUNT(*) FROM elements GROUP BY type` + 按类型分页 |
| 搜索 | `games.title/genre LIKE` + `screens.name LIKE`（P2 可升级 FTS5） |

## 九、引用

- appllama 归档回放报告：`thirdparties/appllama/replay-report.md`（21 路由体检）
- appllama 数据模型样例：`thirdparties/appllama/archive-appllama/files/api.appllama.io/api/v1/public/apps/553834731.json`
- appllama 在线站：https://appllama.io
- game-research 资料包契约：`game-research/antpixelpuzzle/manifest.json`、`screens/screens.json`、`flows/flows.json`、`design/design.md`
- 采集工具约定：`game-design-capture` skill（见 GameStudio git 历史 6f6b49c、23ccf30）
- 技术栈佐证：归档 HTML（Next.js RSC 特征 `_rsc`、Tailwind 语义 token `bg-ink`）
- SQLite 选型参考：better-sqlite3（同步 API，Node 生态最成熟的 SQLite 驱动）、SQLite JSON 函数文档 https://www.sqlite.org/json1.html
