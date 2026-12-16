# 贡献者指南

面向贡献者；开发过程文档统一放 `dev-docs/`（随仓库入库），规则见根目录 `CLAUDE.md`。

## 环境与常用命令

- Node.js 18+、npm、Git。
- 子项目命令（在对应子项目目录内执行）：

| 命令 | 说明 |
|------|------|
| `npm install` | 安装子项目依赖 |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run build` | 类型检查 + 生产构建 |
| `npm run check` | 运行自检脚本（脆皮捏捏） |

## 架构总览

- `GameLibrary/`：一游戏一目录，需求文档（`*需求.md`、`技术选型.md`）与源码工程并列。
- `game-research/`：一游戏一资料包，`game.md`（总览）、`manifest.json`（索引）、`exploration.json`（探索记录）、`flows/`（流程）、`screens/`（截图）、`design/`（设计）、`evidence/`（证据），由 `game-design-capture` skill 采集生成。
- 根级目录（`docs/`、`dev-docs/`、`dev-examples/`、`thirdparties/`）职责见 README 与 `CLAUDE.md`。

## 测试

- 子项目自检：`npm run check`（脆皮捏捏自带 `scripts/selfcheck.ts`）。
- 文档与资料包以人工审阅为主。

## 本地开发流程

1. 新游戏立项：在 `GameLibrary/` 新建目录，先落需求文档再建工程。
2. 开发过程文档（方案、进度、踩坑）写入 `dev-docs/` 对应子目录，见 `CLAUDE.md` 分类表。
3. 试验脚本放 `dev-examples/`（一主题一子目录），验证通过后毕业进正式工程。
4. 提交前确认 `.gitignore` 生效（node_modules、dist 等不入库）。

## 发布

- 各游戏独立构建发布（如脆皮捏捏 `npm run build` 产出静态文件；crispy-squishy-3d 面向 B 站小游戏平台构建）。
- 本仓库不设根级统一发布流程。
