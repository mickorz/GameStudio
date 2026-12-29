# FGUI Art PSD 执行流程方案（基于 psd-asset-mcp）

> 归档说明：源方案文件原存于 Downloads（原文件名含 PhotoCraft 字样），本文为更新后归档版。
> 对应能力验证：[能力验证报告.md](能力验证报告.md)

## 1. 目标

PSD 改制流程的执行层从"本机/远程 PhotoCraft 调用"统一调整为 **psd-asset-mcp**（Docker 部署的 HTTP MCP 服务）：

```text
本地 art 流程
  → 生成 PSD 匹配结果、PSD facts、change_plan
  → 调用 psd-asset-mcp 执行 PSD 修改与导出
  → 从 out/ 产物目录获取 PNG 和可再编辑 PSD
  → 替换 FGUI 工程资源
```

执行层替换只改变"怎么改图"，不改变前面的判断产物和后面的工程回写产物。

psd-asset-mcp 相比 PhotoCraft SSH 方案的简化：

| 维度 | PhotoCraft SSH 方案 | psd-asset-mcp 方案 |
| --- | --- | --- |
| 连接方式 | SSH 22 + 控制端口 + secret 注入 | HTTP 直连（无账号密码） |
| 任务准备 | 上传 PSD + change_plan 到远程工作区 | assets/ 挂载目录共享，无需上传 |
| 修改执行 | PhotoCraft 脚本逐条命令 | edit_asset 一次调用（服务端组装 steps） |
| 工作副本 | 远程创建工作副本 | 服务端自动另存副本（原始素材只读内建） |
| 结果拉回 | 远程文件同步回本地 | out/ 目录直读（本机部署）或 HTTP 下载 URL |
| 部署迁移 | 远程环境依赖（PhotoCraft 部署） | Docker 镜像自包含，任何有 Docker 的机器可跑 |

## 1.1 总体流转图

```text
┌─────────────────────────────────────────────────────────────────────┐
│ 上游 placement                                                      │
│ workorder.json                                                      │
│ placeholder_png：槽位、目标路径、文案、颜色、素材类别                │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 1. psd_match                                                        │
│ 读取 PSD 素材大索引，匹配可复用的 PSD                               │
│ 输出：psd_match.json                                                │
│ 内容：asset_id、psd_source、facts_path、匹配理由                    │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 2. psd_facts                                                        │
│ 读取匹配 PSD 对应的单独 facts JSON                                  │
│ 输出：psd_facts.json                                                │
│ 内容：图层、图层职责、可编辑属性、颜色角色、图层关联关系            │
│ （可用 psd-asset-mcp inspect_asset 生成或校验 facts）               │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 3. psd_change_plan                                                  │
│ 需求 + PSD 现状 → 具体改图命令                                      │
│ 输出：change_plan.json                                              │
│ 内容：改哪个图层、改什么属性、目标颜色/文字、哪些参数保持不变       │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 4. psd_execute                                                      │
│ 调用 psd-asset-mcp（HTTP，无需 SSH）                                │
│                                                                     │
│  inspect_asset 确认图层与文字层                                     │
│       ↓                                                             │
│  edit_asset 应用 change_plan（服务端自动另存副本）                  │
│       ↓                                                             │
│  导出 PNG（edit_asset 内建）                                        │
│       ↓                                                             │
│  从 out/ 产物目录获取 PNG 与可再编辑 PSD                            │
│                                                                     │
│ 输出：execute_result.json + final.png + work.psd（副本）            │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 5. psd_writeback                                                    │
│ 校验 final.png → 备份原资源 → 替换 FGUI 工程槽位 → 生成预览         │
│ 输出：writeback_result.json                                        │
└─────────────────────────────────────────────────────────────────────┘
```

业务职责边界：

```text
psd_match       只回答：用哪个 PSD
psd_facts       只回答：这个 PSD 现在有什么
psd_change_plan 只回答：要改哪些图层、哪些属性、改成什么
psd_execute     只负责：按计划调用 psd-asset-mcp 修改并取回产物
psd_writeback   只负责：把 final.png 替换到 FGUI 工程
```

## 2. 执行原则

```text
知识库：本地读取
需求与 change_plan：本地生成，作为后续执行输入和调试产物
PSD 修改：psd-asset-mcp 执行（服务端保证原始素材只读，副本另存）
导出 PNG：服务端生成，产物目录直读或 HTTP 下载
FGUI 回写：本地继续走现有 place/writeback
```

- 不把服务地址写进 skill、workflow 或 PSD 索引；通过环境变量或配置注入。
- psd-asset-mcp 服务端内建"原始素材只读"约束，流程层无需再自建工作副本管理。
- 每次任务的产物（PSD/PNG 副本）带时间戳命名，天然支持重试与审计。
- 本地保留 `change_plan.json`、执行返回的产物路径与错误信息，便于重试与审计。
- 无账号密码，无 secret 注入需求。

## 3. 执行配置

psd-asset-mcp 只需要一个 URL。建议独立配置，不写进业务流程文件：

```json
{
  "transport": "http",
  "mcp_url": "http://192.168.10.82:8808/mcp",
  "out_root": "<宿主机 psd-asset-mcp/out 目录>",
  "assets_root": "<宿主机 psd-asset-mcp/assets 目录>"
}
```

- 本机 Docker 部署：`mcp_url` 用本机 IP（当前 `192.168.10.82:8808`），`out_root` 为项目 `out/` 目录，产物直接读取，无传输环节。
- 远程服务器部署：`mcp_url` 指向服务器 IP，产物通过 HTTP 下载 URL 获取（`pngUrl` / `psdUrl`）。
- 配置字段只表达服务地址与根目录，不表达具体 PSD 修改业务。

## 4. 分阶段流程

### 4.1 `psd_match`：本地匹配 PSD

输入：上游 art 槽位需求、PSD 大索引。

读取：

```text
psd_asset_index.json
```

产物：

```text
psd_match.json
```

产物记录 `asset_id`、PSD 源引用、facts 路径、匹配理由。此阶段不调用 psd-asset-mcp。

### 4.2 `psd_facts`：本地读取 PSD 现状

输入：

```text
psd_match.json
psd_assets/<asset_id>.json
```

产物：

```text
psd_facts.json
```

内容包括图层树、图层职责、可编辑属性、颜色角色和颜色关联。此阶段优先使用知识库 JSON，不调用 psd-asset-mcp。

可选增强：用 `inspect_asset`（传入素材相对路径）实时读取图层树与文字层详情，校验 facts JSON 与实际 PSD 是否一致（素材库更新后 facts 未同步的场景）。

### 4.3 `psd_change_plan`：本地生成改图命令

输入：

```text
上游美术需求
psd_match.json
psd_facts.json
```

产物：

```text
change_plan.json
```

命令只写需要改动的属性，未列出的 PSD 参数保持不变。每条操作至少包含：

```json
{
  "layer_id": "layer_38",
  "layer_path": "按钮/图层 38",
  "operation": "set_effect_color",
  "effect": "color_overlay",
  "value": "#53AAFC",
  "preserve": ["brightness", "opacity", "blend_mode"]
}
```

operation 类型与 psd-asset-mcp 能力的映射（2026-12-29 全部验证通过，详见 psd-asset-mcp/Docs/能力验证报告.md）：

| operation | psd-asset-mcp 实现 | 状态 |
| --- | --- | --- |
| `set_text`（文字内容） | `edit_asset` 的 `properties.text` | ✅ 已验证 |
| `resize`（画布尺寸） | `edit_asset` 的 `properties.width/height`（image.imageSize） | ✅ 已验证 |
| `set_effect_color`（效果/覆盖颜色） | `properties.effectColor`(+`effectKind`) → layer.setStyle 读改写 | ✅ 已验证 |
| `set_fill_color`（主体填充/换色） | `properties.fillColor` → colorOverlay 保留明暗换色相 | ✅ 已验证 |
| `set_text_color`（文字颜色） | `properties.textColor` → text.setStyle color | ✅ 已验证 |

change_plan 还记录：

```text
source_asset_id
source_psd
theme
color_roles
output_name
size_policy=use_psd_ratio
operation_summary
```

### 4.4 `psd_execute`：调用 psd-asset-mcp 执行并取回结果

输入：

```text
change_plan.json
change_plan 关联的素材相对路径（assets/ 下）
```

通过 HTTP MCP 调用完成确认、修改、导出和取回，无 SSH、无上传、无工作副本管理：

```text
1. inspect_asset 确认素材可打开、文字层与 change_plan 对应
2. edit_asset 应用修改（服务端自动：另存副本 → 组装 steps → 执行 → 导出 PNG）
3. 从返回的 pngPath/psdPath（out/ 产物目录）直接获取产物
```

统一产物：

```text
<run>/psd_execute/<asset_id>/execute_result.json
<run>/psd_execute/<asset_id>/final.png
<run>/psd_execute/<asset_id>/work.psd（服务端副本，天然生成）
```

`execute_result.json` 记录每次 MCP 调用的返回（产物路径、字节数、changes 摘要）与错误状态。

服务端返回示例（edit_asset）：

```json
{
  "psdPath": "out/选择弹窗_按钮_橙_20261229064231.psd",
  "pngPath": "out/选择弹窗_按钮_橙_20261229064231.png",
  "pngUrl": "http://192.168.10.82:8808/out/...",
  "bytes": 9172,
  "changed": "Ran 1 commands ... Changes: objects 1 changed"
}
```

验收：MCP 调用成功、`isError=false`、PNG 存在于产物目录、PNG 可读取、透明度和尺寸检查通过。

多操作 change_plan 的执行策略：全部操作合并为一次 `edit_asset` 调用（服务端按序组装
steps：文字 → 文字颜色 → 换色/效果色 → 尺寸，同一副本原子生效）；
换色/效果色的目标层由服务端启发式自动选择（fillColor 取最大面积层保留明暗换色相，
effectColor 按效果类型定位），也可通过 styleLayerId 显式指定。

### 4.5 `psd_writeback`：替换 FGUI 工程

产物 PNG 取回后，继续走现有 art 的工程回写：

```text
目标槽位核对
PNG 尺寸/透明度核对
备份工程原文件
替换资源
生成回写回执
生成前后预览
```

psd-asset-mcp 只写自己的产物目录（out/），不直接写目标 FGUI 工程，产物目录和目标工程目录天然隔离。

## 5. psd-asset-mcp 接入适配层

业务 workflow 通过一个薄适配器调用 MCP 服务，不直接拼 JSON-RPC：

```text
PsdAssetExecutor
  ├─ check_connection()      → GET /health
  ├─ list_assets()           → list_assets
  ├─ inspect(psd_path)       → inspect_asset
  ├─ apply_change_plan()     → change_plan 翻译为 edit_asset 调用（1 次或多步）
  ├─ collect_result()        → 从返回 pngPath/psdPath 读取产物，复制到 <run> 目录
  └─ export_result()         → 生成 execute_result.json
```

与 PhotoCraft 适配器相比删减的部分：`prepare_job()`（无上传）、`open_psd()`/`close_job()`（服务端无状态会话）、SSH 传输层（HTTP 直连）。

适配器负责：

- 读取 MCP URL 配置（本机 IP 或服务器 IP）。
- 把 change_plan 的 operation 翻译为 edit_asset 的 properties / steps。
- 处理服务端返回的 isError 与错误信息，映射到统一错误阶段。
- 把产物从 out_root 复制到当前 run 目录，生成 execute_result.json。
- 失败时返回明确错误阶段。

## 6. 错误阶段

```text
PSD_MATCH_FAILED       素材库未匹配到 PSD
PSD_FACTS_MISSING      PSD facts JSON 缺失
MCP_CONNECT_FAILED     psd-asset-mcp 服务不可达（/health 失败）
MCP_TOOL_FAILED        MCP 工具调用返回 isError
PSD_LAYER_MISSING      change_plan 指定图层不存在（inspect 校验或服务端报错）
PSD_OPERATION_FAILED   服务端执行修改失败（编辑失败/参数无效）
PSD_EXPORT_FAILED      服务端导出失败
PNG_ASSERT_FAILED      本地 PNG 尺寸/透明度/可读性校验失败
FGUI_WRITEBACK_FAILED  工程回写失败
```

错误必须保留 `run_id`、`asset_id`、失败阶段和服务端返回原文（changes/error 信息），不能静默转为 AI 生图。

## 7. 需要修改的内容

### 7.1 修改 art 技能

```text
.opencode/skills/fgui/fgui_art_generator_photoCraft/SKILL.md（更名为 psd 改制链路或保留目录名）
references/fgui_art_generator_photoCraft.md
新增 references/workflows/psd_match.md
新增 references/workflows/psd_facts.md
新增 references/workflows/psd_change_plan.md
新增 references/workflows/psd_execute.md（psd-asset-mcp 调用规范）
新增 references/workflows/psd_writeback.md
```

### 7.2 修改脚本

```text
素材匹配脚本：识别 has_psd_source / facts_path
PSD facts 读取脚本：读取单独 PSD JSON；可选 inspect_asset 校验
change_plan 生成/校验脚本：检查图层、操作和颜色角色（operation 按 4.3 映射表限定）
psd-asset-mcp 适配器：MCP HTTP 调用、change_plan 翻译、产物收集（替代 PhotoCraft 远程适配器）
PNG 回写脚本：复用现有 placement/art 回写逻辑
```

### 7.3 修改知识库

```text
PSD 素材大索引：增加 has_psd_source、psd_source、facts_path、mcp_path（素材相对路径）
每个 PSD 单独 facts JSON：增加图层、可编辑属性、颜色角色、关联关系
```

`mcp_path` 即 psd-asset-mcp 的 `assets/` 相对路径（如 `assets/按钮/选择弹窗_按钮_橙.psd`），
素材库内容与 psd-asset-mcp/assets 保持同步（同一来源，双份拷贝或符号链接）。

### 7.4 不修改的部分

```text
delivery 的工程决策逻辑不负责 psd-asset-mcp 连接
placement 的布局求解不负责 PSD 图层修改
FGUI 工程回写继续使用现有回写链
服务地址不写入 skill、workflow、知识库或产物
```

## 8. 迁移后的完整链路

```text
delivery / placement
  → art 槽位
  → psd_match
  → psd_facts
  → psd_change_plan
  → psd_execute（psd-asset-mcp 调用：inspect → edit → 取产物，单一阶段）
  → FGUI writeback
```

核心变化：`psd_apply` 从本地/远程 PhotoCraft 调用改为 psd-asset-mcp HTTP MCP 调用；
SSH、secret 注入、任务上传、结果拉回四个环节整体消失；
PSD 匹配、facts、change_plan 和工程回写的职责不变。

## 9. 第一阶段先跑通一条 PSD 单链路

第一阶段不做全量 art 改造，不做多槽位并发，不做 PSD 与 MCP 生图混合调度，只选一个已经进入 placement 的 `placeholder_png` 槽位，跑通：

```text
placement workorder.json
  → PSD 匹配
  → PSD facts
  → change_plan
  → psd-asset-mcp 执行
  → PNG 取回
  → FGUI 工程回写
```

### 9.1 运行目录和上游输入沿用 art

不新建另一套 PSD 专用输入根。继续使用 art 当前的运行目录：

```text
<W>/xtemp/<gameId>/output/fgui_art_generator/<run_id>/
```

本条单链路的输入来自现有 placement/art 产物：

```text
placement 批次目录/workorder.json
  └─ placeholder_png 槽位
      ├─ asset_id / asset_name
      ├─ target_path
      ├─ size（作为落位参考，不强制 PSD 变形）
      ├─ text
      ├─ design_color
      ├─ asset_category
      └─ 上游资源语义/样式引用

素材库：
<W>/resources/PSD素材库/index.json
<W>/resources/PSD素材库/<分类>/...

psd-asset-mcp 素材源：
mcp_path → assets/<分类>/<名称>.psd（与素材库同步）

PSD facts：
素材索引中的 facts_path → <asset_id>.json
```

PSD 单链路只读取上游正式产物，不重新读取 ST，不回头修改 delivery，不从工程 XML 反推美术需求。

### 9.2 单链路阶段与产物

#### S0：读取槽位并匹配 PSD

输入：

```text
placement 批次的 workorder.json
```

处理：选定一个 `placeholder_png` 槽位，确认它的 `asset_category`、视觉需求、文字/颜色要求和目标 FGUI 路径；从 PSD 索引匹配带源文件和 facts 的 PSD，并确定 `mcp_path`。

产物：

```text
<run>/psd_match/<asset_id>/psd_match.json
```

验收：槽位存在、目标路径存在、素材类别明确、需求语义不为空；匹配结果为 `matched`，PSD 源、`mcp_path` 和 `facts_path` 存在，匹配理由明确。

#### S1：读取 PSD facts

输入：

```text
psd_match.json
素材库中的 <asset_id>.json
```

处理：读取 PSD 画布尺寸、图层树、图层类型、可编辑属性、颜色角色和图层关联关系。
可选：调用 `inspect_asset` 校验 facts 与实际 PSD 一致（文字层内容、id、字体）。

产物：

```text
<run>/psd_facts/<asset_id>/psd_facts.json
```

验收：

```text
source_psd 与匹配结果一致
mcp_path 在服务端可打开（inspect_asset 无错误）
图层 ID/路径可定位
需求涉及的主体、亮端、暗端、装饰、文字图层均能找到
颜色关联关系可读
源 PSD 比例可读
```

#### S2：生成 change_plan

输入：

```text
psd_match.json
psd_facts.json
```

处理：把美术需求翻译为 PSD 修改命令。以图层关联关系为依据生成主体色、亮端、暗端、装饰色的协同修改；未要求修改的效果参数保持原值。operation 类型限定在 4.3 映射表范围内。

产物：

```text
<run>/psd_change_plan/<asset_id>/change_plan.json
```

验收：

```text
每条 operation 都有 layer_id/layer_path/operation
operation 类型限定在映射表范围内（全部已验证支持）
文字操作可映射为 edit_asset 的 text（首个文字层或指定 layerId）
目标颜色与 color_role 对应
文字修改有目标图层和新文案
效果修改有 preserve 字段（服务端天然保持未提及参数不变）
没有把槽位尺寸强行写成 PSD 缩放命令
```

#### S3：psd-asset-mcp 执行并取回结果

输入：

```text
change_plan.json
psd_match.json 中的 mcp_path
```

处理：HTTP MCP 调用，单阶段完成确认、修改、导出、取回：

```text
inspect_asset（mcp_path）      确认素材状态与 change_plan 对应
edit_asset（mcp_path + 翻译后的 properties）   服务端自动另存副本、执行、导出
collect（返回的 pngPath/psdPath）              从 out_root 取产物到 <run> 目录
```

统一产物：

```text
<run>/psd_execute/<asset_id>/execute_result.json
<run>/psd_execute/<asset_id>/final.png
<run>/psd_execute/<asset_id>/work.psd（服务端副本，天然生成）
```

`execute_result.json` 记录 MCP 调用返回（产物路径、bytes、changes 摘要）与错误状态。

验收：MCP 调用成功、change_plan 执行成功、PNG 已取回、PNG 可读取、透明度和尺寸检查通过。

#### S4：替换 FGUI 工程

输入：

```text
本地 final.png
slot_input.json 中的 target_path
```

处理：沿用现有 art 的资源回写方式，先备份原文件，再替换目标 PNG，生成回写回执和预览。

产物：

```text
工程目标资源文件
<run>/psd_writeback/<asset_id>/writeback_result.json
预览文件
```

验收：目标文件被正确替换、PNG 可读取、工程路径正确、回写回执成功、前后预览可对照。

### 9.3 阶段产物职责

| 产物 | 阶段 | 负责记录 | 不负责记录 |
|---|---|---|---|
| `psd_match.json` | S0 | 上游槽位、目标路径、素材类别、视觉需求、命中的 `asset_id`、PSD 源、`mcp_path`、facts 路径、匹配理由 | 不生成修改操作 |
| `psd_facts.json` | S1 | PSD 画布、图层、图层职责、可编辑属性、颜色角色和关联关系 | 不决定本次要改成什么 |
| `change_plan.json` | S2 | 具体图层修改命令、目标颜色、文字、保留参数、导出策略 | 不保存执行结果 |
| `execute_result.json` | S3 | MCP 调用返回、产物路径、changes 摘要与错误 | 不替换本地工程 |
| `final.png` / `work.psd` | S3 | 实际导出的图片和服务端副本 | 不记录匹配和需求解释 |
| `writeback_result.json` | S4 | FGUI 目标路径、备份、替换结果、预览路径 | 不重新决定素材或修改 PSD |

阶段之间只传正式产物，不依赖上一个阶段的终端输出或临时变量。

### 9.4 Workflow 目录与逐步执行

PSD 改制采用与 delivery 相同的 workflow 组织方式：每个阶段一份流程文档、一个正式产物和一个可重复执行的命令入口。主 SKILL 只负责阶段顺序，具体规则放在 `references/workflows/`。

建议目录：

```text
fgui_art_generator_psd/
├─ SKILL.md
├─ references/
│  ├─ fgui_art_generator_psd.md
│  └─ workflows/
│     ├─ psd_match.md
│     ├─ psd_facts.md
│     ├─ psd_change_plan.md
│     ├─ psd_execute.md
│     └─ psd_writeback.md
└─ scripts/
   ├─ run_psd_flow.py
   ├─ psd_match.py
   ├─ psd_facts.py
   ├─ psd_change_plan.py
   ├─ psd_asset_executor.py
   └─ psd_writeback.py
```

执行方式：

```text
run_psd_flow.py match          → psd_match.json
run_psd_flow.py facts          → psd_facts.json
run_psd_flow.py change_plan    → change_plan.json
run_psd_flow.py execute        → execute_result.json + final.png
run_psd_flow.py writeback      → writeback_result.json
```

也支持从当前阶段继续：

```text
run_psd_flow.py status --run <run_dir>
run_psd_flow.py all --run <run_dir>
```

每个 workflow 必须：

- 只读取前置阶段正式产物；
- 只写当前阶段目录和正式产物；
- 重跑时可根据产物状态继续，源 PSD 由服务端只读保护，无重复修改风险；
- 出错时保留当前阶段错误和日志，不自动跳过；
- 不把人工确认作为流程必经步骤；
- 产物可直接作为后续稳定性调试的输入和证据。

### 9.5 单链路验收顺序

```text
S0 确认槽位并匹配 PSD
S1 确认 facts 能解释 PSD 现状（可用 inspect_asset 校验）
S2 生成 change_plan（不设置人工确认门；需要调试时直接读取该产物）
S3 psd-asset-mcp 执行、导出并取回产物
S4 确认 FGUI 已替换并有预览
```

任何阶段失败都停在该阶段，不自动跳过、不自动退回 MCP 生图。

### 9.6 单链路跑通后的扩展顺序

```text
第一步：单槽位 PSD 改制跑通（文字/颜色/尺寸能力均已验证）
第二步：同一 PSD 多状态/多文字槽位复用
第三步：多个 PSD 槽位批量执行
第四步：与素材库直选、MCP 生图合并到 art 路由
第五步：再考虑并发、候选图、swap 和失败恢复
```

第一阶段只验证 PSD 路径本身，不同时改造整个 art 的其他生图分支。

## 10. 与 PhotoCraft 方案的差异记录

保留本节作为迁移对照，便于回溯：

```text
移除：SSH 连接与 secret 注入、任务上传/结果拉回、PhotoCraft 控制端口与 Python 直连、
      远程工作副本手工管理（服务端内建副本另存）、remote_photocraft.py 适配器
新增：MCP HTTP 调用（edit_asset/inspect_asset）、PsdAssetExecutor 薄适配器、
      change_plan operation 到 properties/steps 的映射表、mcp_path 素材路径约定
不变：5 阶段职责边界、产物文件清单、错误处理原则、FGUI 回写链路、
      素材匹配与 facts 知识库、单链路先行策略
```

## 引用

- 能力验证报告：本目录 [能力验证报告.md](能力验证报告.md)
- 需求与实测记录：本目录 [需求.md](需求.md)
- 素材库来源：xc-spec-clarify 仓库 `knowledge/Fgui/art-generation/素材库`
- Kition SDK（Apache-2.0）：https://github.com/KitionAI/kition-sdk
- MCP 协议（Streamable HTTP）：https://modelcontextprotocol.io
