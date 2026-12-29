# Patchy PSD 引擎最小 POC 执行结果

> 对应方案文档：[POC.md](POC.md) 中"四、建议先做一个最小 POC"的 P0 ~ P2 与 P4 的可执行验证部分。
> 执行日期：2026-12-28　执行环境：Windows 11 + Patchy 1.62 官方 release 免安装包

## 一、执行流程

```mermaid
flowchart TD
    A[添加 Patchy 仓库为子模块] --> B[下载官方免安装包]
    B --> C[P0 验证 CLI 可运行]
    C --> D[P1 headless 读 PSD 列图层]
    D --> E[P2 修改文字验证样式保留]
    E --> F[中文场景测试字体回退]
    F --> G[显式指定中文字体验证修复]
    G --> G2[按钮宽度自适应测试]
    G2 --> H[P4 导出 PNG 与 PSD 往返验证]
```

## 二、环境与产物

| 项目 | 内容 |
|---|---|
| Patchy 版本 | 1.62（2026-12-26 发布，官方 `PatchyWindowsNoInstaller.zip`，147MB） |
| 可执行文件位置 | `PsdEditorTest/tools/patchy/Patchy/patchy.exe`（gitignore，不入库） |
| 源码参考 | `thirdparties/Patchy`（submodule @ 3e2a6b5，浅克隆 depth 1） |
| POC 脚本 | `list-layers.js`、`edit-text.js`、`probe-fonts.js`（字体探测）、`check-resolved.js`（渲染字体确认） |
| 测试素材 | `photoshop-text-point-anchors.psd`（360x280，含 2 个原生 Arial 文字图层） |
| 测试字体 | `poc/fonts/FZLTHProGlobal-Regular.TTF`（方正兰亭黑 Global，不入库） |
| 结果产物 | `p1-result.txt`、`p2-latin.txt`、`p2-cjk.txt`、`p2-cjk-font.txt`、`p2-fz.txt`、`probe-fonts-result.txt`、`resolved-result*.txt`、`out-*.png/psd` |

## 三、验证结果

### P0 Headless CLI 可运行：通过

```
patchy.exe --version   ->  Patchy 1.62 (exit 0)
```

### P1 读 PSD 列出图层：通过

```bash
patchy --headless --run-script list-layers.js --script-output p1-result.txt button-test.psd
```

- 退出码 0，输出文件以 `[done]` 结尾
- `console.log` 输出无前缀直达文件，可直接产出机器可读 JSON
- 图层树完整：名称、类型（group/text/shape/pixel/smartObject）、可见性、不透明度、混合模式、bounds
- 文字图层额外可读：文字内容、字体、每个 run 的 `font/style/size/color/bold`

### P2 修改文字并保留样式：通过（含关键发现）

英文替换（`Right 12` -> `PLAY+NOW`）：

| 验证项 | 结果 |
|---|---|
| 文字改写并重渲染 | 通过 |
| 字体保留 | Arial / 24px / #000000 全部保留，`fontPreserved: true` |
| 原生文字图层持久化 | 导出的 PSD 重开后仍是可编辑文字层（非位图化） |

中文替换（`开始游戏`）的关键发现：

1. 直接改 `layer.text`：Arial 无 CJK 字形，引擎自动回退到系统字体 **DengXian（等线）** 并打 `[warn]`，文字渲染正确但字体被替换。
2. 显式 `layer.setTextRuns([{text, font: "Microsoft YaHei"}])`：**无警告**，字体精确应用为微软雅黑。

结论：中文游戏 UI 的正确姿势是**显式指定 CJK 字体**（微软雅黑/思源黑体等），不依赖隐式回退。

### P2.1 指定方正字体写中文：通过（含字体生命周期发现）

测试字体：`FZLTHProGlobal-Regular.TTF`（方正兰亭黑 Global，8.6MB，来自用户素材库）。

1. **字体注入**：用户字体目录可被环境变量重定向，不污染真实 AppData：

   ```bash
   PATCHY_USER_FONTS_DIR=<目录> patchy --headless --run-script ... 
   ```

   `app.listFonts()` 探测确认加载成功：家族名 **`FZLTHPro Global`**（Regular），书写系统覆盖 Latin/Greek/Cyrillic/Arabic/**Simplified Chinese**/Vietnamese。

2. **中文改写**：`setTextRuns([{text: "开始游戏", font: "FZLTHPro Global"}])`，输出**无 `[warn]` 回退警告**，字号 24 与颜色继承原 run 格式，PNG/PSD 导出成功。

3. **引擎级确认**：重开导出的 PSD，`layer.resolvedTextFonts()` 报告实际渲染字体：

   | 渲染会话 | resolved.family | 结论 |
   |---|---|---|
   | 带 `PATCHY_USER_FONTS_DIR` | `FZLTHPro Global` / Regular | 引擎真实使用该字体渲染 |
   | 不带环境变量 | `Agency FB`（替代链） | 字体缺失被替换 |

4. **关键发现（字体生命周期）**：PSD 只存字体家族名，不存字体文件。任何渲染会话（含读回验证、批量处理、CI）都必须能访问到该字体，否则发生替代。完整方法沉淀见 [Patchy字体动态注入指南.md](Patchy字体动态注入指南.md)。

### P3 按钮宽度自适应：通过（含矢量层 transform 坑）

脚本：`button-adapt.js`。流程：隐藏像素背景 → 读取形状实时几何 → 加文字层并量宽 → 重设按钮几何（文字宽 + 左右内边距）→ 文字居中 → 画布收紧 → 导出透明 PNG。

| 测试 | 文字 | 字号 | 文字宽 | 按钮宽 | 导出 PNG 实际尺寸 |
|---|---|---|---|---|---|
| 常规 | 开始游戏（4 字） | 24 | 98 | 154 | 154x45 一致 |
| 长文字 | 开始新的冒险旅程（8 字） | 24 | 194 | 250 | 250x45 一致 |
| autoFit | 18 字长文 + maxWidth=300 | 24 自动降到 17 | 291 | 347 | 347x45 一致 |

关键实现与发现：

1. **矢量层缩放不能用 `layer.transform`**：对合并矢量层（原始 path、无实时几何）应用 matrix 后 bounds 会变但不产生渲染像素，最终导出只剩文字墨迹（本 POC 踩到后用探针脚本定位确认）。矢量形状的正确缩放走 `updateShape({geometry})`（重设几何参数）或 `transformShape`（仿射变换，描边宽度保持）。
2. **圆角严格保持**：`PatchyVectorGeometry` 支持 `roundedRectangle` 的 `radius` 或 `radii`（四角独立）；自适应只改 `x` 与 `width`，圆角参数原样传递，按钮变宽不变形（POC.md 要求的“矢量形状按钮修改几何尺寸保持圆角”）。
3. **原始 path 形状的重建**：fixture 里的形状是合并矢量层（`liveShapes` 为空），脚本读 `getShape().fill` 后删旧层，用 `doc.addShape` 重建为 live 圆角矩形（继承填充色），之后统一走几何重设。
4. **autoFit**：文字宽超过 `maxWidth` 时按比例降字号（`fontSize * maxW / textW` 向下取整）后重测，保证按钮不无限变宽。
5. **updateShape 不接受 undefined 键**：`radius` 与 `radii` 是互斥字段，按实际存在条件构造，否则报 `Invalid vector option`。

### P3b 位图按钮自适应（三切片）：通过

脚本：`button-adapt-bitmap.js`。底图：用户提供的 `圆角底图.png`（1060x476，RGB 无透明通道）。策略：`getPixels()` 读 RGBA → 左右角固定列拷贝、中间按比例采样拉伸 → `setPixels()` 写回 → 文字居中 → 导出。字号/切片宽/边距默认值按图高推导（2x 素材自适应）。

| 测试 | 文字 | 字号 | 文字宽 | 按钮宽 | 导出 PNG 实际尺寸 |
|---|---|---|---|---|---|
| 常规 | 开始游戏 | 133 | 534 | 772 | 772x476 一致 |
| 长文字 | 开始新的冒险旅程（8 字） | 133 | 1066 | 1304 | 1304x476 一致 |
| autoFit | 14 字长文 + maxWidth=1200 | 133 自动降到 85 | 1192 | 1430 | 1430x476 一致 |

实现要点与限制：

1. **三切片而非九宫格**：本场景按钮高度不变，只需水平切片（左角 + 中间拉伸 + 右角）；若需垂直自适应再扩展上下切片。逐列像素拷贝用 `Uint8Array` 在脚本内完成，依赖 `getPixels()/setPixels()` 的 RGBA8 读写接口。
2. **中间拉伸的采样**：`源列 = 切片宽 + floor(目标偏移 * 源中间宽 / 目标中间宽)`，最右列钳制，避免越界；对渐变底图等效于把渐变拉宽，无接缝。
3. **maxWidth 限制的是文字宽**：按钮实际宽 = 文字宽 + 2x 边距，会比 maxWidth 略大（与矢量版行为一致）；若要严格限制按钮宽，把边距计入即可。
4. **底图无透明通道**：源图 RGB 无 alpha，圆角处带烘焙背景色，导出 PNG 四角不透明；透明底图（RGBA）走同一脚本，圆角外自然透明。
5. **导出不改源文件**：脚本只 `exportAs` 写副本，原始底图 PNG 不被覆盖。

### P3c 文字描边：通过

在 `button-adapt-bitmap.js` 中新增可选参数 `strokeColor`（描边颜色，不传则关闭）与 `strokeWidth`（默认 6）。实现方式：`layer.createWorkPath()` 取文字字形轮廓（不破坏原生文字层）→ 在文字层下方独立像素层上 `strokePath()` 沿轮廓画笔刷，笔刷直径 = 2x 描边宽（中心线在轮廓上，外侧一半为可见描边）→ 画完删除工作路径。

测试：`开始游戏` 白字 + `#5c0a16` 深红描边 8px，产物 `bit-stroke.png` / `bit-stroke.psd`。读回验证：描边墨迹 (120,182, 532x139) 与文字水平中心重合（1px 内），图层顺序 底图 > 描边 > 文字，文字仍为可编辑原生文字层。

关键发现：

1. **描边必须在文字定位之后画**：`createWorkPath` 取的是当时文字位置的轮廓，若在居中前画描边，文字居中后描边留在原地错位（首版踩到，验证脚本定位后修复）。
2. **脚本 API 无图层样式设置**：Patchy UI 支持 Photoshop 图层样式描边（含 .asl 导入），但 headless 脚本 API 没有暴露图层样式写入，描边只能用字形轮廓 + 笔刷模拟。代价：描边是独立像素层，后续改文字不会自动跟随，需重新生成。
3. **文字 bounds 含行框留白**：文字层 bounds 高 196（133px 字号），而字形轮廓实际墨迹高 139；对齐与导出校验应以轮廓/墨迹为准。

### P4 导出可编辑 PSD 与 PNG：通过

- `doc.exportAs` 按扩展名导出，PNG 与画布同分辨率（360x280，无截断）
- 导出过程不改变原文档的路径与修改状态（save-a-copy 语义）
- 注意：`exportAs` 不接受 `format` 选项键，格式完全由扩展名决定

## 四、发现的限制与坑

1. **文字转形状的 PSD 无法做文字编辑**：`photoshop-compound-text.psd` 画布 160x80（恰似按钮尺寸）但文字已被转成矢量形状层，`isText` 为 false。真实按钮模板必须保留原生文字图层才能走本方案。
2. **CLI 参数含空格需引号包裹**：`--script-arg "text=PLAY NOW"`；裸写 `PLAY+NOW` 时加号是字面字符不转空格。
3. **官方文档与实际仓库的差异**：POC.md 引用的 `shabanmohd/patchy` 是转述产物，真实仓库为 `SethRobinson/Patchy`（MIT，Copyright Seth A. Robinson），脚本 API 以仓库内 `scripts/bundled/scripting-guide.md` 与 `patchy.d.ts` 为准。
4. **大仓库克隆**：仓库 672MB（5000+ 提交累积二进制测试素材），必须 `--depth 1` + 代理克隆，经验已沉淀到 `dev-docs/experience/large-repo-clone-early-eof-and-stuck-process.md`。

## 五、Headless CLI 用法备忘（供 P6 封装 Skill 参考）

```bash
patchy --headless \
  --run-script <脚本.js> \
  --script-output <结果.txt> \
  --script-arg key=value \
  <输入.psd>
```

- `--headless` 无显示运行，不转发给已开实例，适合服务器/CI/批量任务
- 退出码：0 成功，4 脚本错误，2 headless 缺少必要动作参数
- 输出文件末行为 `[done]` 或 `[failed]`；警告带 `[warn] ` 前缀
- 脚本 API 完整参考：`thirdparties/Patchy/scripts/bundled/scripting-guide.md`（含 `patchy.d.ts` 类型定义）

## 六、下一步（对照 POC.md 的 P3/P5/P6）

| 阶段 | 内容 | 前置条件 |
|---|---|---|
| P3 | 按钮宽高调整（九宫格/矢量重设/多图层策略） | 需要真实的多图层按钮 PSD 模板 |
| P5 | Windows/Linux 渲染一致性 | 已完成，见 [P5-Linux兼容性测试报告.md](P5-Linux兼容性测试报告.md)（Ubuntu 22.04 容器 + AppImage + 字体注入，13 用例全过） |
| P6 | 封装 Pi Agent Skill | 已完成：`.pi/skills/psd-ui-edit/`（SKILL + scripts/psd-run.mjs 执行器 + 6 个脚本 + references） |

## 引用说明

- Patchy 官方仓库：https://github.com/SethRobinson/Patchy
- 脚本指南（CLI 与 JS API）：https://github.com/SethRobinson/Patchy/blob/main/scripts/bundled/scripting-guide.md
- AI 控制文档（headless 约定）：https://github.com/SethRobinson/Patchy/blob/main/docs/ai-control.md
- Release 下载（v1.62）：https://github.com/SethRobinson/Patchy/releases/tag/v1.62
- 本地经验沉淀：`dev-docs/experience/large-repo-clone-early-eof-and-stuck-process.md`
