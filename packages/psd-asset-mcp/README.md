# PSD Asset MCP Server

通过 MCP 协议操作 PSD 素材库：列出模板、检查图层、参数化修改（文字/尺寸）、导出 PNG 与可再编辑的 PSD。

底层由 [Kition](https://github.com/KitionAI/kition-sdk) photo kit 驱动（PSD 原生读写与渲染），本仓库实现 MCP 服务层。

## 架构

```mermaid
flowchart LR
    A[MCP客户端] -->|HTTP 8808| B[psd-asset-mcp server]
    B -->|stdio| C[Kition photo kit]
    C --> D[PSD 读写渲染]
    B --> E[out 产物目录]
```

- **原始素材只读**：所有修改另存 `out/` 副本（带时间戳），原始 PSD 永不覆盖
- **素材自包含**：`assets/` 即素材库挂载源（按钮/弹窗/标签/提示文字/字体 + 索引），改动即时生效

## 快速开始

```bash
docker compose up -d          # 启动（首次自动构建）
curl http://localhost:8808/health
```

MCP 端点：`http://<本机IP>:8808/mcp`（Streamable HTTP）

Pi Agent 接入（项目级）：

```bash
pi mcp add -l psd-asset --url http://<本机IP>:8808/mcp --description "PSD 素材库 MCP"
```

## 工具清单

| 工具 | 功能 |
| --- | --- |
| `list_assets` | 列出素材库全部 PSD 模板（含索引元数据） |
| `inspect_asset` | 图层树 + 文字层详情（id/内容/字体/字号），自动展开 group |
| `preview_asset` | 原始资源预览 PNG（只读） |
| `edit_asset` | 修改文字/宽高，另存副本并导出 PNG，返回下载地址 |
| `render_asset` | 同 edit，额外返回 base64 图片内容 |
| `export_asset` | 导出产物 PSD/PNG 下载地址 |

调用示例：

```json
{"name": "edit_asset", "arguments": {
  "path": "assets/按钮/选择弹窗_按钮_橙.psd",
  "properties": {"text": "开始游戏"}
}}
```

## 目录结构

```text
psd-asset-mcp/
  server/           服务代码（单文件 server.mjs + package.json）
  assets/           素材库（挂载为 /data/assets，只读约定）
  out/              运行产物（挂载为 /data/out，已 ignore）
  Docs/             需求与测试文档
  Dockerfile        镜像（node:22-slim + Kition photo kit 预装，运行时零联网）
  docker-compose.yml
```

## 文档

- [需求.md](Docs/需求.md) —— 需求背景、Kition 方案实测、API 踩坑记录
- [远程Linux测试方案.md](Docs/远程Linux测试方案.md) —— 远程服务器部署测试过程（含 Docker 化前的 systemd 方案存档）

## 已知限制

- 文字修改依赖 PSD 原生文字图层（Shape 文字不支持）
- 跨平台渲染：Windows/Linux 产物字节级一致（Kition 引擎保证），中文字体依赖 PSD 内嵌或系统字体
- 按钮尺寸自适应（非变形缩放）尚未实现，见需求文档 7.6
