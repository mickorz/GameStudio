# GameStudio

游戏工作室工作区：`GameLibrary/` 承载游戏立项与开发项目（需求文档 + 源码工程），`game-research/` 承载游戏设计调研资料包。

## 概述

- **GameLibrary/**：游戏立项库。每个游戏一个子目录，内含需求文档（如 `脆皮捏捏初步需求.md`、`技术选型.md`）与可运行工程（如 `脆皮捏捏`：Three.js + Vite 的 3D 解压休闲小游戏）。
- **game-research/**：游戏设计调研资料包，由 `game-design-capture` skill 采集竞品/参考游戏，一个游戏一个子目录（`game.md`、`manifest.json`、`exploration.json`、`flows/`、`screens/`、`design/`、`evidence/`）。
- **docs/**：读者向文档（快速开始、配置、开发指南等，中英双语）。
- **dev-docs/**：开发过程文档（设计方案、调研笔记、进度与经验沉淀，随仓库入库）。
- **thirdparties/**：第三方参考项目（只读，登记于 `thirdparties/REFERENCES.md`）。

## 快速开始

```bash
# 克隆仓库
git clone https://github.com/mickorz/GameStudio.git
cd GameStudio

# 运行脆皮捏捏（web 小游戏，Node 18+）
cd GameLibrary/脆皮捏捏
npm install
npm run dev        # 浏览器打开 Vite 输出的本地地址
npm run build      # 生产构建
npm run check      # 自检脚本
```

`game-research/` 与 `GameLibrary/` 下的资料包、采集产物为静态内容，直接阅读即可。

### 设计知识库（MCP / GameLamma，Node 20+）

```bash
# 首次引导：三个包各自安装依赖（core 的 ajv 按包位置解析，不能省略）
npm install --prefix packages/game-design-core
npm install --prefix packages/game-design-mcp
npm install --prefix gamelamma

# MCP（AI 检索入口，stdio）：供 MCP 客户端注册
game-design-mcp 启动命令：node packages/game-design-mcp/src/server.ts

# GameLamma（人类浏览入口）
npm run ingest --prefix gamelamma        # 资料包 → SQLite 投影
npm run dev --prefix gamelamma           # 开发模式

# Docker（生产）
docker compose up -d --build --project-directory gamelamma gamelamma
```

联合验收回归：`npm test --prefix packages/game-design-core`（45 项）、
`npm test --prefix packages/game-design-mcp`（18 项）、
`node scripts/ingestExample.mjs --prefix gamelamma`（36 项）、
`node scripts/consistency-check.mts --prefix gamelamma`（Web↔MCP 一致性，34 项）。

### 需求文档生成工作流（统一执行底座接入，Node 22+）

依赖外部执行服务（[pi-durable-assistant](../pi-durable-assistant)）：需先启动统一持久化执行底座（`WORKFLOW_ENABLED=1` + 真实模型），并把 `packages/game-design-workflow/workflows/game-design-doc.workflow.js` 部署到其工作区 `.opencode/workflows/`。详见 [dev-docs/design/pi-durable-workflow-integration.md](dev-docs/design/pi-durable-workflow-integration.md)。

```bash
# SDK 经 vendor tarball 独立安装（依赖声明于 packages/game-design-workflow/package.json）
npm install --prefix packages/game-design-workflow

# 启动接入服务（业务页面 + API 代理；环境变量 EXEC_BASE_URL 指向执行服务，默认 127.0.0.1:3000）
npm start --prefix packages/game-design-workflow   # 浏览器打开 http://127.0.0.1:8080
```

验收（需执行服务与 DASHSCOPE_API_KEY）：t59 真实模型全链——发起/幂等/事件流/产物 GDD.md/导入 GameLibrary/取消。

## 目录结构

```text
GameLibrary/   游戏立项与开发项目（需求文档、源码工程；workflow-exports/ 为工作流产物入库目录）
game-research/ 游戏设计调研资料包
packages/      工程化子包（game-design-core 契约与能力、game-design-mcp 检索入口、game-design-workflow 统一执行底座接入）
docs/          读者向文档（含 zh-CN 中文版）
dev-docs/      开发过程文档（随仓库入库）
dev-examples/  开发期沙盒（随仓库入库，运行产物除外）
thirdparties/  第三方参考项目（只读，登记于 REFERENCES.md）
```

## 文档

- 快速开始：[docs/zh-CN/getting-started.md](docs/zh-CN/getting-started.md) / [docs/getting-started.md](docs/getting-started.md)
- 开发指南：[docs/zh-CN/development.md](docs/zh-CN/development.md) / [docs/development.md](docs/development.md)
