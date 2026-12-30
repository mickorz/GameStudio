# GameLibrary/game-packs — GamePack-lite 游戏模板包

源自 `thirdparties/Jack-Z-TapTap-Play-Games`（commit `43ba3ce`，MIT）中许可最干净的两套
Three.js 游戏，整理为可二次开发的模板包（GamePack-lite）。

| id | 名称 | 玩法 | 产物大小 | 许可 |
| --- | --- | --- | --- | --- |
| `run-in-2046` | 跑酷2046 | 高空跑酷（换道/跳跃/滑铲/特技） | 1.6 MB | MIT 代码，无第三方素材 |
| `breakline` | 飞越陆家嘴 | 绳索摆荡飞行（地标/挑战评星） | 2.0 MB | MIT 代码 + 原创 SVG logo |

## 通用结构

```
<game>/
├── manifest.json       模板清单（来源 commit / 许可 / 构建 / 预览 / 入口）
├── LICENSE.md          代码与第三方许可（MIT + three.js）
├── preview/            封面 + 实机截图
├── requirements/
│   ├── GAMEPLAY.md     玩法说明与文件导读
│   └── CONFIG_SPEC.md  可调参数（文件/行号/默认值/作用）
├── template/           源码（package.json / build.mjs / src 等）
├── ai/AGENTS.md        AI Agent 二次开发约定（构建/验证/可改项）
└── tests/smoke.mjs     包结构与构建产物自检
```

## 构建与自检

```bash
cd <game>/template
npm install
npm run build          # 产出 dist/index.html（单文件离线可跑）
# 本地试玩：python -m http.server 8000 --bind 127.0.0.1 --directory dist
# 包自检：node ../tests/smoke.mjs
```

> 共享规则：保留 MIT 版权与许可声明；仅使用本包内素材（均为原创/程序化）；
> 改参数先看 `requirements/CONFIG_SPEC.md`，改完按 `ai/AGENTS.md` 验证清单回归。
