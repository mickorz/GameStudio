# AGENTS.md — 飞越陆家嘴（breakline）模板二次开发指南

> 给 AI Agent 的开发约定。目标：在保留绳索摆荡手感与程序化场景的前提下，安全地改主题、数值、挑战与文案。

## 项目速览

- 纯 ES Module + three.js 0.180.0，esbuild 打包为单文件 `dist/index.html`
- 源码在 `template/src/`：入口 `game.js`，核心物理 `core/flight.js`，世界 `world/world.js`，挑战 `core/trials.js`
- 场景（陆家嘴地标、街道、河道）为程序化几何 + 3 张 webp 贴图（asphalt/concrete/dusk）；另有原创 SVG logo（build 时内联为 base64）

## 构建与验证

```bash
cd template
npm install
npm run build          # 产出 dist/index.html（约 2.0 MB）
python -m http.server 8000 --bind 127.0.0.1 --directory dist
# 浏览器打开 http://127.0.0.1:8000/
```

验证清单（每次改动后必做）：

1. `npm run build` 退出码 0，`dist/index.html` 生成且 > 1.5MB
2. 打开后 `canvas#main` 有渲染（非白屏），无 console error
3. 可玩：按住挂索 → 摆荡 → 松手抛飞 → 落地结算；A/D 转向、S 俯冲、M 地图可用
4. 改动物理参数后额外验证：挂索可达性（不能出现永远挂不上/卡住）、撞墙、坠落结算

## 允许修改（常见二次开发）

| 目标 | 改哪里 |
| --- | --- |
| 游戏名/文案/挑战名称 | `src/frame.html` 标题、`src/game.js` 文案、`src/core/trials.js` |
| HUD/地图样式与主题色 | `src/graphic.css` |
| 初始速度/重力/摆荡手感 | `src/core/flight.js`（speed/重力 30.5/摆荡增速/绳索长度/拉力系数） |
| 挑战目标与评星 | `src/core/trials.js` 的 `types` / `localGoals` |
| 起点/街区/地标布局 | `src/world/world.js`、`src/world/pudong.js`、`src/world/waitan.js`、`src/world/riverfront.js` |
| Logo | `assets/飞越陆家嘴.svg`（build.mjs 内联为 base64） |

## 禁止/注意

- 不要引入未确认许可的第三方模型/音频/字体；不要改动 `THREE-LICENSE.txt` 与 `LICENSE.md`
- 现有 3 张 webp 贴图来源未署名（需核实授权或替换，见 LICENSE.md）
- `core/flight.js` 是手感核心：改常数要小步调、每次实玩验证摆荡曲线与抛飞落地
- 场景模块（`world.js`/`pudong.js` 等）改动面积大，优先改文案/配色/挑战目标
- 保持单文件离线可构建（不引入运行时网络请求）

## 完成标准

- [ ] `npm run build` 通过，单文件产物生成
- [ ] 本地起 http.server 实测可玩、控制台无错
- [ ] 若修改了 `CONFIG_SPEC.md` 中列出的参数，同步更新该文档（位置/默认值）
