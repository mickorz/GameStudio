# PSD Asset MCP Kition 方案测试（192.168.10.30）

> 日期：2026-12-29
> 测试机：192.168.10.30（root，SSH，Ubuntu 24.04 / Node v22.18.0 / x86_64）
> 关联需求：`Docs/需求.md`（PSD Asset MCP Server）
> 状态：**Windows 与远程 Linux 均已全链路验证通过，跨平台渲染像素级一致**

## 一、结论先行

Kition 方案在 Windows 本机已完整跑通（MCP stdio → photo kit 引擎 → PSD 读写 → PNG 导出），
远程 Linux 部署比 Patchy 方案大幅简化：**只需要 Node.js 20+，无需任何系统图形库**，
引擎 `@kition/photo-linux` 由 kition 自动下载。

## 二、本机验证结果（2026-12-29）

| 验证项 | 结果 |
| --- | --- |
| `npx -y @kition/cli` | 可用，npmmirror 源，CLI 仅 47KB |
| `kit install photo` | photo 0.2.2026122801 安装成功（资源 18.5MB） |
| MCP stdio 启动 | `kition mcp --workspace ./assets`，serverInfo: kition-kits |
| 工具列表 | photo_inspect / photo_commands / photo_run / photo_draft_ready / photo_draft_reopen / photo_query / photo_check / photo_export / photo_create / kit_inspect |
| photo_inspect 读 PSD | 160×80、图层树完整（id/kind/frame/name） |
| text.edit 改中文 | 「继续挑战」写入成功，`save:true` 持久化 PSD |
| photo_export 导出 PNG | 360×280 PNG 与 PSD 尺寸一致，29KB |

### 已验证的 API 用法（重要）

```jsonc
// photo_run 的参数结构（注意不是 commands，step 用 command 字段）
{
  "path": "photoshop-text-point-anchors.psd",
  "steps": [{ "command": "text.edit", "params": { "id": "layer:17", "text": "继续挑战" } }],
  "save": true
}

// photo_export 参数是 to 不是 output
{ "path": "photoshop-text-point-anchors.psd", "format": "png", "to": "out-full.png" }

// preview 需要 steps 非空，可跑 file.properties 占位
{ "path": "...", "steps": [{ "command": "file.properties" }], "preview": true }
```

可用命令（42 个，与本需求相关的）：`text.edit`、`layer.set`、`layer.transform`、
`image.reframe`（改尺寸）、`image.trim`、`layer.add`、`edit.delete` 等。

## 三、与需求文档 6 工具的映射

| 需求工具 | Kition 实现 |
| --- | --- |
| list_assets | 自研：扫描 workspace 目录（Node fs 即可，无需 Kition） |
| inspect_asset | `photo_inspect`（图层树）+ `photo_commands`（可编辑命令集） |
| preview_asset | `photo_export {format:"png"}` 或 `photo_run {preview:true}` |
| edit_asset | `photo_run {steps:[text.edit/layer.set/image.reframe], save:true}` |
| render_asset | `photo_run` 返回 `content:[{type:"image",data:base64}]`（待验证） |
| export_asset | `photo_export {format:"png"}` + PSD 另存（待验证 psd 格式导出） |

## 四、远程 Linux 测试流程

```mermaid
flowchart TD
    A[配置SSH免密登录] --> B[上传两个测试PSD和脚本]
    B --> C[远程检查Node 20以上]
    C --> D[远程npx安装photo kit]
    D --> E[跑layers和test full脚本]
    E --> F[回传PNG产物与Windows对比]
```

Linux 端核心命令（无系统依赖安装步骤）：

```bash
node --version          # 需 20+
cd /opt/psd-test
npx -y @kition/cli kit install photo
npx -y @kition/cli mcp --workspace ./assets
```

### 等密码提供后（两步）

1. `ssh-copy-id root@192.168.10.30`（输一次密码，配免密）
2. 跑 `bash scripts/remote-deploy.sh`（上传 + 装 kit + 跑测试 + 回传产物）

## 五、测试素材

| 文件 | 用途 |
| --- | --- |
| `poc-kition/assets/photoshop-compound-text.psd` | 按钮底图（shape + raster，无文字层） |
| `poc-kition/assets/photoshop-text-point-anchors.psd` | 8 个文字图层，文字修改主测试文件 |
| `poc-kition/test-full.js` | MCP 全链路测试（initialize → inspect → 改文字 → 导出） |
| `poc-kition/layers.js` | 图层树查看 |

本机测试产物：`poc-kition/assets/out-full.png`（360×280，改字后导出）。

## 六、远程 Linux 测试结果（2026-12-29 实测）

| 验证项 | 结果 |
| --- | --- |
| 远程环境 | Ubuntu 24.04，Node v22.18.0（原生满足，无依赖安装） |
| npm 源 | 远程直连 npmjs.org 被重置，切 npmmirror 后正常 |
| photo kit 安装 | photo 0.2.2026122801，引擎自动下载 |
| photo_inspect 读 PSD | 9 层完整图层树，文字层含 fontFamily/fontSize/text |
| text.edit 改中文 | 「继续挑战」写入，save:true 后重新打开已持久化（读回验证） |
| photo_export 导出 PNG | 29364 bytes |
| **跨平台一致性** | **Windows 与 Linux 导出 PNG md5 完全相同（faaafc13...）** |

注：两端保存后的 PSD 字节不同（md5 不同），属预期——本地文件经历两次编辑历史，远程为一次，
内嵌 psdKept 数据块不同；但重新打开后文字内容一致。PSD 能否被 Photoshop 正常打开需人工验证。

## 七、遗留验证项（下一步）

1. `photo_run` 返回 `type:"image"` 内容（render_asset 直接回图，需求文档第 3 节）
2. `photo_export` 导出 PSD 格式（export_asset 保存可再编辑 PSD）；保存的 PSD 用 Photoshop 人工打开确认兼容性
3. Linux 上中文字体回退行为（本次 PSD 文字层字体为 Arial，未涉及 CJK 字体渲染；需带 FZ 字体测「开始游戏」类用例）
4. 按钮尺寸自适应（`image.reframe` / `layer.transform` 组合，对应 P3 用例）
5. 远程 npm registry 配置已改为 npmmirror（`npm config set registry`），如需还原请手动执行

## 八、测试产物

- 本机：`poc-kition/assets/out-full.png`（360×280，改字后导出）
- 远程：`/opt/psd-test/assets/out-full.png`（已回传至 `test-output/linux-out-full.png`）
- 一键脚本：`scripts/remote-deploy.sh`（SSH 免密已配置，可重复执行）

## 引用

- 原始需求：`psd-asset-mcp/Docs/需求.md`
- Kition SDK：https://github.com/KitionAI/kition-sdk （Apache-2.0）
- npm 包：`@kition/cli` 0.2.2026122801
- P5 Linux 兼容性报告（Patchy 方案备用参考）：`PsdEditorTest/Docs/P5-Linux兼容性测试报告.md`
