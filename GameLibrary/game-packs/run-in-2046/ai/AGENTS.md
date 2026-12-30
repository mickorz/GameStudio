# AGENTS.md — 跑酷2046 模板二次开发指南

> 给 AI Agent 的开发约定。目标：在保留原有玩法与渲染的前提下，安全地改主题、数值、关卡与文案，
> 并验证产物仍可运行。

## 项目速览

- 纯 ES Module + three.js 0.187.0，esbuild 打包为单文件 `dist/index.html`
- 源码入口：`template/main.js`（输入/HUD/主循环）与 `template/core/course.js`（赛道/规则/计分）
- 无外部资源文件（无贴图/音频），全部程序化渲染 + WebAudio 合成音效

## 构建与验证

```bash
cd template
npm install
npm run build          # 产出 dist/index.html（约 1.6 MB）
python -m http.server 8000 --bind 127.0.0.1 --directory dist
# 浏览器打开 http://127.0.0.1:8000/，确认：画面渲染、可操作、控制台无报错
```

验证清单（每次改动后必做）：

1. `npm run build` 退出码 0，`dist/index.html` 生成且 > 1MB
2. 浏览器打开后 `canvas#world` 正常绘制（非白屏），无 console error
3. 操作可玩：左右换道 / 跳跃 / 滑铲 / 撞障后进入结算
4. 改动参数时对照 `requirements/CONFIG_SPEC.md` 的影响面逐项验证

## 允许修改（常见二次开发）

| 目标 | 改哪里 |
| --- | --- |
| 游戏名/文案/中英文 | `template/copy.json`、`template/shell.html` 标题 |
| HUD/界面配色样式 | `template/interface.css` |
| 跑速/节奏 | `template/core/course.js` 的 `paceScale` |
| 赛道长度/车道宽度 | `template/core/course.js` 的 `L` / `B` |
| 跳跃/滑铲高度 | `template/core/course.js` 第 432 行动作高度表 |
| 关卡障碍/金币布局 | `template/core/course.js` 的 `map(day)`（`variants`/`gate`/`gems`） |
| 赛道走势与起伏 | `template/core/course.js` 的 `headings` / `level(s)` |

## 禁止/注意

- 不要在 `template/` 里引入未确认许可的第三方素材/字体/音频（本模板只有 three.js MIT）
- 不要改 `THREE-LICENSE.txt` 与 `LICENSE.md` 的版权声明
- 改 `course.js` 的物理/判定常数后需重点回归：分岔选路、弧墙/滑索特技、坠落结算
- 保持 `npm run build` 可用；不要引入需要联网的运行时资源（单文件离线可跑是模板约定）
- 存档键 `run2046.endless`（`main.js`）变更会重置用户存档，需在变更说明中注明

## 完成标准

- [ ] `template/` 下改动后 `npm run build` 通过
- [ ] 本地起 http.server 实测可玩、控制台无错
- [ ] `requirements/CONFIG_SPEC.md` 中的参数描述与实际代码一致（若改了参数位置/默认值同步更新）
