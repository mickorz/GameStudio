---
name: psd-asset-skill
version: 0.1.0
display_name: PSD 素材生成
display_name_en: PSD Asset Generate
description: >
  Generate game UI images from the local PSD asset library by editing real PSD
  templates headlessly (Kition engine): list assets, inspect text layers,
  rewrite native text (CJK-safe), recolor fills/effects while keeping original
  gradients and strokes, resize canvas, and export editable PSD + PNG.
  No MCP server needed; runs locally via a single zero-dependency script.
description_zh: >-
  基于本地 PSD 素材库生成游戏 UI 图片：用 Kition 引擎无头编辑真实 PSD 模板，
  列素材、读文字层、改原生文字（中文安全）、换色（主体/文字/效果颜色，
  保留原有渐变描边阴影）、改画布尺寸，导出可编辑 PSD + PNG。
  无需 MCP 服务，本地单个零依赖脚本直接调用，素材库目录与产物目录可指定。
---

# PSD 素材生成（psd-asset-skill）

把 `assets/` 素材库里的 PSD 当作**参数化模板**：一句话需求 → 一条脚本命令 → 产物 PNG + 可再编辑 PSD。
底层引擎：Kition photo kit（通过 `npx @kition/cli` 无头调用，首次使用自动安装）。
与 `packages/psd-asset-mcp` 的 HTTP MCP 服务同一套引擎与业务逻辑，本 skill 是**无需 MCP 服务**的本地形态。

## 何时使用

- 用户要"基于素材库/PSD 模板生成一张图"：改文字、换颜色、改尺寸并导出 PNG
- 需要保留 PSD 原有美术样式（渐变、描边、阴影）而不是重新画一张
- 修改后的 PSD 仍需可编辑（导出的是真实 PSD 副本，不是扁平图片）

## 脚本位置与素材库（完全自包含）

```text
skill 目录：.pi/skills/psd-asset-skill/
  scripts/psd-asset.mjs   零依赖脚本（Node 20+）
  assets/                 素材库（按钮/弹窗/标签/提示文字/字体 + 索引，已内置）
  out/                    产物目录（自动创建）
```

不依赖 packages/psd-asset-mcp 或任何外部脚本；整个 skill 目录拷到其他项目即可用。
素材库更新：直接替换 assets/ 目录内容，或用 --workspace 指向其他素材库。

## 用法

```bash
# 列出素材库全部 PSD 模板
node .pi/skills/psd-asset-skill/scripts/psd-asset.mjs list

# 检查某个 PSD：画布尺寸 + 文字层（id/内容/字体/字号）
node .pi/skills/psd-asset-skill/scripts/psd-asset.mjs inspect "assets/按钮/选择弹窗_按钮_橙.psd"

# 修改并导出（一次调用可组合多项修改；产物路径以 JSON 输出）
node .pi/skills/psd-asset-skill/scripts/psd-asset.mjs edit "assets/按钮/选择弹窗_按钮_橙.psd" \
  --text "开始游戏" --text-color "#FFFFFF" --fill-color "#53AAFC"
```

### edit 全部选项

| 选项 | 说明 |
| --- | --- |
| `--text "文案"` | 改文字内容（自动探测第一个文字层，中文安全） |
| `--layer-id layer:N` | 指定文字层（多文字层时用） |
| `--text-color "#RRGGBB"` | 文字颜色 |
| `--fill-color "#RRGGBB"` | 主体换色（colorOverlay 手法：保留渐变明暗只换色相，自动选面积最大的主体层） |
| `--effect-color "#RRGGBB"` | 效果颜色（默认改 dropShadow；自动定位拥有该效果的层） |
| `--effect-kind <kind>` | 指定效果类型：dropShadow/innerShadow/outerGlow/stroke/colorOverlay/gradientOverlay 等 |
| `--style-layer-id layer:N` | 显式指定换色/效果目标层 |
| `--width N --height N` | 画布尺寸 |
| `--workspace <目录>` | 素材库根目录（默认 skill 内 assets/） |
| `--out <目录>` | 产物目录（默认 skill 内 out/） |

## Agent 工作流（推荐）

1. `list` 看素材库有哪些模板（或直接凭素材索引判断）
2. `inspect` 确认文字层与原文（决定是否需要 `--layer-id`）
3. `edit` 一条命令组合全部修改
4. 从 JSON 输出里取 `png` 路径交付给用户，`psd` 路径说明可再编辑

每次 edit 生成带时间戳+随机后缀的新副本，**原始素材永不覆盖**；并发调用安全（副本唯一命名 + 引擎单会话天然串行）。

## 环境自动安装链（无需手动准备）

脚本启动时自动按序检查 Kition CLI，全部自动处理：

```text
1. skill 内 node_modules 已有 → 直接用（本地化，秒级启动）
2. 全局 kition --version 匹配 0.2.2026 → 直接用
3. 都没有 → npm install -g @kition/cli@0.2.2026122801（最长等 3 分钟）
4. 安装超时/失败 → 回退 npx 模式（固定版本）
5. npx 也不可用 → 报「环境启动失败」并退出
```

首次 npx/全局安装需联网（npmmirror 源，约 47KB）；photo kit 引擎首次使用时由 kition 自动安装到 ~/.kition。

## 已验证能力与限制

- 已验证：文字（中文）、文字颜色、主体换色（渐变保留）、效果颜色、画布尺寸
- 仅支持 PSD 原生文字层（Type Layer），Shape 文字不支持
- 首次运行会下载 Kition CLI 与 photo kit（约 20MB，之后离线可用）
