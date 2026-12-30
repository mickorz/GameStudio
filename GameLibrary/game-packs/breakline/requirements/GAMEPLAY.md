# 玩法说明 — 飞越陆家嘴（breakline）

> 来源：上游 README 与源码（`src/game.js` / `src/core/flight.js` / `src/core/trials.js`），模板化整理。

## 一句话
绳索摆荡飞行：把绳索挂上上海陆家嘴的地标，借下坠提速，回升时松手抛飞；下一根索挂哪里决定能否拐过楼角、顺路收下星章。

## 玩法循环
1. 从楼顶起飞（`starts[]`，可选街区/地标/每周飞行挑战）
2. 按住挂索 → 绳索收短并产生拉力（`flight.js` 的 `catchHook`/`step`）
3. 借下坠提速，回升到合适时机松手抛飞；再按挂下一根索
4. 左右转向（A/D）、俯冲（S）调整路线
5. 着陆结束本趟计时/计分，按成绩评星（`trials.js` 的 goals），可换点再飞

## 操作
| 输入 | 动作 |
| --- | --- |
| 鼠标按住 / 空格 | 挂索 |
| 松开 / 松开空格 | 抛飞（回升时松开收益最大） |
| A / D | 左右转向 |
| S | 俯冲 |
| M | 地图（地标/街区选点、飞行挑战） |

## 计分与挑战
- 每次起飞的路线绑定一个「技能挑战」（`trials.js` 的 `types` + `goalsAt`，如双索远航 110/173/226m、无碰穿行等），达到三档门槛得 1~3 星
- 个人最佳记录存 localStorage（`game.js` 的 `book.skills`）
- 25 个街区/地标起点（world.js 的 `starts`）+ 图标挑战

## 文件导读
| 文件 | 作用 |
| --- | --- |
| `template/src/game.js` | 入口：场景初始化、输入、HUD、地图面板、挑战/评星 |
| `template/src/core/flight.js` | 核心物理：挂索、摆荡、抛飞、俯冲、速度/重力 |
| `template/src/world/world.js` | 世界数据：起点 `starts`、地标/街区/碰撞体、射线辅助 |
| `template/src/core/trials.js` | 挑战类型、目标值、评星函数 |
| `template/src/player/cord.js` | 绳索（缆索）几何与摆动视觉 |
| `template/src/frame.html` | 页面骨架（`<canvas id="main">` + 面板 DOM） |
| `template/src/graphic.css` | 界面样式（主题色、HUD、地图面板） |
| `template/build.mjs` | esbuild 打包为单文件 `dist/index.html`（内联 CSS + SVG logo） |

## 运行
```bash
cd template
npm install
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist
# 浏览器打开 http://127.0.0.1:8000/
```
