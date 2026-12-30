# 配置与可调参数 — 飞越陆家嘴（breakline）

> 源码为纯 ES Module（无预置 JSON 配置层）。改玩法参数直接改 `template/src/*.js` 常量，
> 改完 `npm run build` 重新打包。行号基于上游 commit `43ba3ce`。

## 核心物理与手感（`template/src/core/flight.js`）

| 参数 | 默认值 | 位置 | 作用 |
| --- | --- | --- | --- |
| 初始速度 `speed` | `28` | `create()` 第 21 行 | 起飞/巡航基础速度 |
| 起飞初速 `v` | `1.4` | 第 75 行（press/roof 分支附近） | 离楼瞬间垂直速度 |
| 摆荡增速 | `+4.3 * p` / `+3.4 * p`（`p = clamp(force/74)`） | 第 84~87 行 | 挂索高拉力时的回升加速与速度增益 |
| boost 时长 | `0.62` 秒 | 第 87 行 | 摆荡加速后的加成窗口 |
| 最高速度 | `speed` 54 / `v` 30 | 第 85~86、99、159 行 | 速度上限（`v` 下界 -54、上界 29） |
| 重力 | `30.5`（俯冲额外 `+34`） | 第 159 行 | 下坠/俯冲加速度 |
| 速度阻尼/回收 | `(30 - speed) * 0.49 - 0.39*v ...` | 第 159~161 行 | 速度回归与转向损耗，改整体手感改这里 |
| 绳索最短长度 | `17` | 第 138 行附近 `Math.max(17, ...)` | 收索极限距离 |
| 收索风速 | `6 + speed*0.25 + reel*19`（低点 9） | 第 137~138 行 | 收索速度 |
| 挂索拉力系数 | `*5.8`/`*2.1`/`*1.25`、上限 132 | 第 141 行附近 | 摆荡受力模型 |
| 撞墙缓冲 | `speed = Math.max(21, speed*0.9)` | 第 215 行附近 | 撞墙惩罚 |
| 最大挂索时长 | `h.time > 2.83` → 脱索 | 第 132 行附近 | 单根索最长挂索时间 |
| 角度/转向灵敏度 | `2`（roof）/ `1.66`（air） | 第 106 行 | 转向响应 |
| 姿态/视角平滑 | 多处 `Math.exp(-dt * k)`（k=4.1/5.8/9 等） | 见 `flight.js` / `render/view.js` | 视觉与操控跟随速度 |

## 挑战与评星（`template/src/core/trials.js`）

| 参数 | 位置 | 说明 |
| --- | --- | --- |
| `types` | 第 3~12 行 | 8 类技能挑战：名称/单位/三档目标 `[1★,2★,3★]`/说明 |
| `regions` / `iconSkills` | 第 14~15 行 | 街区 → 挑战类型映射 |
| `localGoals` | 第 22~29 行 | 特定路线覆盖目标值 |
| `routeId` / `typeAt` / `goalsAt` / `rank` | 第 16~38 行 | 路线 ID 与评星函数 |

## 世界与起点（`template/src/world/world.js`）

| 项 | 位置 | 说明 |
| --- | --- | --- |
| `starts` | 构建循环生成（第 59 行声明、第 219/224 行填充） | 可飞行起点（楼顶/地标）集合；改城市几何会影响起点 |
| 街区/地标 | `districts`、`cells`、`world/pudong.js`/`world/waitan.js`/`world/riverfront.js` | 场景几何；替换城市主题需改这些模块 |

## 界面与文案

| 项 | 位置 | 说明 |
| --- | --- | --- |
| 页面标题 | `template/src/frame.html` 第 6 行 | `飞越陆家嘴` |
| HUD/面板样式 | `template/src/graphic.css` | 配色/圆角/字体/地图面板 |
| 界面文案 | `template/src/game.js`（内联中文文案 + `trials.js`） | 改名/换主题需同步改这里 |
| 存档键 | `template/src/game.js`（`book.skills`，localStorage） | 换键即重置最佳记录 |

## 构建（`template/package.json` / `build.mjs`）

| 项 | 默认 | 说明 |
| --- | --- | --- |
| three | `0.180.0` | 引擎版本（升级需复验渲染） |
| esbuild | `0.28.2` | 打包器 |
| 产物 | `dist/index.html` | 单文件：内联 `graphic.css` + base64 SVG logo + 打包 JS（约 2.0 MB） |

## 二次开发建议顺序

1. 换主题/文案：改 `frame.html` 标题与 `game.js`/`trials.js` 文案、`graphic.css` 配色
2. 调手感：`flight.js` 的初始速度、重力 30.5、摆荡增速、绳索长度与拉力系数（每次改完必须实玩验证摆荡/抛飞）
3. 改挑战目标：`trials.js` 的 `types` 三档目标与 `localGoals`
4. 每次修改 `npm run build` 后本地起 http.server 实测；确认无 console 报错、挂索/松手/落地结算可用
