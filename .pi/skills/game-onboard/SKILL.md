---
name: game-onboard
version: 0.1.0
display_name: 游戏入库采集一条龙
display_name_en: Game Onboard & Capture
description: >
  Onboard a local game build into GameStudio and capture it end-to-end:
  copy into GameLibrary, serve it, run the game-design-capture five-phase
  capture into game-research/<game-id>, validate, ingest into the GameLamma
  SQLite DB, verify the site end-to-end, commit and push. Use when the user
  gives a game path and wants it added to the library, captured, and shown
  on the GameLamma site.
description_zh: >-
  给一个本地游戏路径，一条龙完成：复制入库 GameLibrary、起本地服务、按
  game-design-capture 五阶段采集产出 game-research/<game-id> 资料包、
  validate 校验、ingest 导入 GameLamma SQLite、站点端到端验证、提交推送
  并更新进度文档。当用户给出游戏路径要求入库采集时使用。
---

# 游戏入库采集一条龙（Game Onboard）

输入一个可运行游戏的本地路径，完成「入库 → 采集 → 入库展示 → 提交」全链路。
采集核心规范见 **game-design-capture** skill（五阶段 + 数据标准 + validate），
本 skill 只做编排与站点集成，不重复其内容。

## 输入

| 输入 | 必需 | 说明 |
| --- | --- | --- |
| 游戏路径 | 是 | 本地可运行构建目录（静态 HTML 或带 dev server 的工程） |
| 游戏 ID | 否 | 资料包目录名，kebab-case；缺省取路径末段目录名转 kebab-case，与用户确认 |
| 采集范围 | 否 | 透传给 game-design-capture（重点流程/界面） |

## 主流程（七步，每步产物落地后再进下一步）

### 1. 侦察

- 看游戏结构：`index.html` 静态站（`npx serve -l <port>`）还是工程（package.json scripts 决定启动命令）。
- 确认可访问：curl 返回 200 且页面含游戏入口。
- 端口约定：8442 起顺延找空闲端口；采集完关闭。

### 2. 入库 GameLibrary

- 整目录复制到 `GameLibrary/<game-id>/`（`cp -r`，保留原始文件，不修改游戏本体）。
- 若目录含 node_modules 等运行产物，排除后复制并按需 `npm install`。

### 3. 采集（委托 game-design-capture）

- 按 game-design-capture SKILL.md 执行五阶段，产出 `game-research/<game-id>/`。
- **浏览器操作一律 ego-browser CLI（页面在 ego lite 中打开，用户可同步浏览）**：脚本写 UTF-8 `.mjs` 文件（如
  `C:/Users/<name>/ego/<game-id>-<日期>/round-NN.mjs`），`ego-browser nodejs -e "await import('file:///...')"` 执行；
  先 `ego-browser skill` 读最新用法。一个采集目标一个 TaskSpace，结束 `finish({ keep: [] })`。
- **采集小闭环**：每屏立即落盘（截图 + screens.json + actions.jsonl + exploration.json），禁止批量补写。
- 完成后**必跑** `node .pi/skills/game-design-capture/scripts/validate.mjs game-research/<game-id>`，FAIL 全部修复。

### 4. 经验坑位（实测教训，采集时对照）

- **进度门控类游戏**：玩具/关卡按解锁链推进时，自动切换可能跳过部分玩法——
  「完成一环升级瞬间」是手动切换放行窗口（参考 plop-toys 的 lap 抢切，ACT-015）。
- **升级行为要实测**：升级是否自动切玩具、切到哪个、有无延迟，逐次记录到 exploration note，不凭猜测写 flows。
- **弹窗 dialog 会拦截点击**（ElementResolutionError: dialog intercepts pointer events）：
  先截模态变体 → 点 #close 或 Esc 关闭 → 再继续操作。
- **时序类 UI（toast < 2s）**：轮询间隔 ≤200ms 且在触发动作前先启动轮询；抓不到就诚实标 failed 并记录原因。
- **清档重采**：localStorage key 前缀过滤删除 + reload 可回到初始状态（破坏性操作，先确认游戏无本地重要数据）。

### 5. ingest 入库 GameLamma

```bash
cd GameLibrary/gamelamma
npm run ingest                                   # 幂等，输出 3/3 成功
node --experimental-strip-types scripts/ingestExample.mjs   # 断言全过（含图片文件存在性）
```

- 若 ingest 报结构问题，回修资料包（不改 ingest 契约）。

### 6. 站点端到端验证（真实数据链路）

```bash
npx next start -p <port>   # 或 docker compose up -d --build（容器内 ingest 自动重跑）
```

逐项 curl 验证（**用页面实际输出的 URL，不手写**）：
1. `GET /`：新游戏卡片出现；
2. `GET /games/<game-id>`：详情页 200，截图 src 从 HTML 里 grep 出来；
3. `GET <截图中 src>`：图片 200（验证 DB 页面地址 → media 路由 → 磁盘文件全链路）；
4. `GET /games/<game-id>/flows`：流程图页 200；
5. `GET /games/<game-id>/screens/<SCR-001>`：单屏页 200。

### 7. 提交推送与进度记录

- 两个 commit：① `feat(capture): 新增游戏 <game-id> 入库 + 采集资料包（…统计…）`
  （含 GameLibrary/<game-id> + game-research/<game-id>）；② 进度文档更新。
- 更新 `dev-docs/progress/执行进度.md`（新增「采集任务：<game-id>」小节：步骤表 + 关键机制发现）。
- push origin main；采集服务器关闭、TaskSpace finish。

## 能力边界

- 不负责：游戏开发/修改、SDD 需求提取、资料包对外发布（含他人游戏截图，仅限内部参考）。
- 采集深度按 game-design-capture 边界：核心玩法代表性采样，不做全关卡。

## References

- [game-design-capture](../game-design-capture/SKILL.md) —— 采集五阶段与数据标准（核心依赖）
- `../game-design-capture/scripts/validate.mjs` —— 资料包校验（步骤 3 必跑）
- `GameLibrary/gamelamma/scripts/ingestExample.mjs` —— 入库断言（步骤 5 必跑）
- 实战案例：dev-docs/progress/执行进度.md「采集任务：plop-toys」小节
