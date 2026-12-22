# GameStudio 接入统一持久化执行底座（I6）

日期：2026-12-22　模块：packages/game-design-workflow

## 一、架构定位

```
GameStudio Web 页面（packages/game-design-workflow/server.mjs 内嵌）
        │ 业务入口（立项输入表单）
        ▼
GameStudio 接入服务（Node，仅代理与产物入库，无执行逻辑）
        │ @pi-durable-bot/workflow-client SDK（vendor tarball 独立安装）
        ▼
统一持久化执行底座（pi-durable-assistant，WORKFLOW_ENABLED=1）
        │ 真实模型（qwen-plus）· 持久化 · 崩溃恢复 · 单活动门禁
        ▼
产物 GDD.md → GameLibrary/workflow-exports/（文档资产库）
```

## 二、组件

| 组件 | 位置 | 说明 |
| --- | --- | --- |
| 业务工作流脚本 | `workflows/game-design-doc.workflow.js` | 两节点：需求分析 → GDD 生成（分析要点显式注入撰写 Agent）；部署到执行服务 `.opencode/workflows/` 白名单目录 |
| 接入服务 | `server.mjs` | HTTP 页面 + API 代理；环境变量 `EXEC_BASE_URL`（默认 127.0.0.1:3000）、`PORT`（默认 8080） |
| SDK | `vendor/pi-durable-bot-workflow-client-0.1.0.tgz` | 独立安装验证通过（npm pack 产物入库，可复现安装） |

## 三、API（GameStudio 侧业务契约）

| 方法 | 路径 | 功能 |
| --- | --- | --- |
| POST | `/api/game-design/runs` | 发起（同参数 → 同 requestId → 幂等不重复创建） |
| GET | `/api/game-design/runs/:runId` | 详情 + 首批事件（页面刷新后凭 localStorage 的 runId 恢复） |
| GET | `/api/game-design/runs/:runId/events?after=` | 增量节点事件 |
| GET | `/api/game-design/runs/:runId/artifacts[?path=]` | 产物列表 / 内容预览（实例隔离目录内按文件名定位） |
| POST | `/api/game-design/runs/:runId/cancel` | 取消（统一取消传播） |
| POST | `/api/game-design/runs/:runId/export` | 导入 GameLibrary/workflow-exports/（仅 completed） |

## 四、使用

```bash
# 1. 启动统一执行底座（pi-durable-assistant 仓库）
WORKFLOW_ENABLED=1 DATA_DIR=<独立数据目录> WORKSPACE_ROOT=<工作区> \
LLM_API=openai-completions LLM_MODEL=qwen-plus ... npm start
# 工作区 .opencode/workflows/ 需含 game-design-doc.workflow.js

# 2. 启动 GameStudio 接入服务
cd packages/game-design-workflow && npm install && npm start
# 打开 http://127.0.0.1:8080 填表发起
```

## 五、验收记录（t59，真实模型全链）

- 业务入口发起 → runId 返回（201）✓
- 重复提交同参数 → duplicate=true 同 runId ✓
- 真实模型执行 → completed，节点事件流（node.started/completed）✓
- 产物 GDD.md（790 字，含标准 GDD 结构）→ 实例隔离目录 ✓
- 导入文档资产库：`GameLibrary/workflow-exports/深海珍珠收集-<runId尾>.md` ✓
- 第二任务运行中取消 → phase=confirmed → 终态 cancelled ✓

已知约束：执行服务全局单活动 Workflow（多项目可接入，但不可同时并行启动多个任务）；Basic 共享口令为可信项目逻辑隔离，非安全级多租户。
