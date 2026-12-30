# 玩法说明 — 跑酷2046（run-in-2046）

> 来源：上游 README 与源码（`template/main.js` / `course.js`），模板化整理。

## 一句话
高空赛道无尽跑酷：在四座高空街区间连续换道、跳跃、滑铲，利用弧墙与滑索末端起跳做脱离特技。

## 玩法循环
1. 打开即跑：角色自动向前（`course.js` 的 `paceScale` 决定节奏）。
2. 左右换道（三车道，间距 `B`），用**上/空格跳**越过障碍、**下滑铲**钻过横杆。
3. 走上**弧墙**或挂住**滑索**后，在末端起跳可触发脱离特技（zip / wall 判定见 `course.js` 的 act 分支）。
4. 穿过**枢纽**进入下一圈，圈数/速度递增（四座街区 `names` 轮换）。
5. 撞障或坠落 → 结算积分（`score.js` / 排行榜面板），可重新跑。

## 操作
| 输入 | 动作 |
| --- | --- |
| 左右滑动 / A、D | 换道 |
| 上 / 空格 | 跳跃 |
| 下 | 滑铲 |
| 弧墙/滑索末端上滑 | 脱离特技（额外分数） |

## 计分与进度
- 分数由距离与事件（特技/拾取）组成（见 `score.js`）
- 金币/核心（loot gems）与道具（gates/spring/zip）由 `course.js` 的 `map(day)` 程序化生成
- 存档键：`run2046.endless`（localStorage；清空即重置进度/记录）

## 文件导读
| 文件 | 作用 |
| --- | --- |
| `template/main.js` | 入口：输入、HUD、结算面板、渲染主循环 |
| `template/core/course.js` | 赛道生成（`map(day)`）、移动/跳跃/滑铲/特技判定、计分事件 |
| `template/shell.html` | 页面骨架（`<canvas id="world">` + HUD DOM） |
| `template/interface.css` | HUD/面板样式（主题色、间距） |
| `template/copy.json` | 中英文文案表（[zh, en] 数组） |
| `template/render/view.js`、`template/world/city.js` / `districts.js` / `surface.js` 等 | 场景渲染与城区地形 |
| `template/build.mjs` | esbuild 打包为单文件 `dist/index.html` |

## 运行
```bash
cd template
npm install
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist
# 浏览器打开 http://127.0.0.1:8000/
```
