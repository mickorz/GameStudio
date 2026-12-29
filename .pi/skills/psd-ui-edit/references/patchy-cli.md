# Patchy Headless CLI 参考

> 版本基线：Patchy 1.62（MIT，SethRobinson/Patchy；官方文档 `scripts/bundled/scripting-guide.md` 与
> `patchy.d.ts`，`docs/ai-control.md`）
> 跨平台结论见 `PsdEditorTest/Docs/P5-Linux兼容性测试报告.md`

## 命令形态

```bash
patchy --headless \
  --run-script <脚本.js> \
  --script-output <结果文件.txt> \
  --script-arg key=value \
  [输入.psd|输入.png]
```

- `--headless`：无显示运行（不转发给已开实例），适合服务器 / CI / 批量
- `--script-output`：脚本内 `console.log` 的输出直接写入该文件，末行为 `[done]` 或 `[failed]`
- `--script-arg key=value`：透传给脚本（`patchy.args.key`）
  - 值含空格**必须引号包裹**（`--script-arg "text=PLAY NOW"`）
  - 裸写 `PLAY+NOW` 时加号是字面字符，不转空格
- 输入文件放最后；`probe-fonts` 这类不需要文档的脚本可省略输入

## 退出码与输出约定

| 退出码 | 含义 |
| --- | --- |
| 0 | 成功 |
| 2 | headless 缺少必要动作参数 |
| 4 | 脚本错误（脚本抛异常等） |

脚本输出文件：

- 成功末行 `[done]`；失败 `[failed]`
- 警告/错误行带 `[warn] ` / `[error] ` 前缀（**包括字体回退警告**）
- 警告也会写在 `--script-output` 文件**开头**（不是 stderr），e.g.
  `[warn] layer.text: font not available, rendered with a fallback: Arial`
  → 解析 JSON 前需过滤 `[warn]/[error]/[done]/[failed]` 前缀行

## 脚本参数（由执行器 `psd-run.mjs` 透传）

| 脚本 | 参数（`--script-arg`） |
| --- | --- |
| `list-layers.js` | 无（输出图层树 JSON） |
| `probe-fonts.js` | 无（输出 `app.listFonts()` 摘要） |
| `edit-text.js` | `text` `font`（可选，显式指定）`preview` `output` |
| `check-resolved.js` | 无（输入 PSD 输出 `storedFont` + `resolvedTextFonts()`） |
| `button-adapt.js` | `text` `font` `fontSize` `pad` `maxWidth` `radius` `shape` `preview` `output` |
| `button-adapt-bitmap.js` | `text` `font` `cap` `fontSize` `pad` `maxWidth` `color` `strokeColor` `strokeWidth` `preview` `output` |

## 字体注入环境变量

```bash
PATCHY_USER_FONTS_DIR=<字体目录> patchy --headless ...
```

- 启动时把该目录当作用户字体库注册（headless 同样生效）
- 不写真实 AppData；多套字体版本可目录隔离
- 漏设 → 静默替代（只有 `[warn]`，退出码仍 0）

## 跨平台

### Windows
- 可执行：官方免安装包解压的 `patchy.exe`
- 系统字体全量（221 家族），Arial 等可用

### Linux（AppImage，Ubuntu 22.04+，glibc ≥ 2.35）
- 官方 release：`PatchyLinux.AppImage`
- 无 FUSE 环境（容器）：`--appimage-extract` 后运行 `squashfs-root/AppRun`
- 无显示：`QT_QPA_PLATFORM=offscreen` `LANG=C.UTF-8`
- stderr 有 Qt offscreen 噪声 `This plugin does not support propagateSizeHints()/raise()`，无害
- Docker 依赖库清单见 `PsdEditorTest/poc/p5-scripts/Dockerfile`

Docker 快速跑法：

```bash
docker run --rm -e LANG=C.UTF-8 -e QT_QPA_PLATFORM=offscreen \
  -v "<工作目录>:/work" -w /work <image> bash -lc '
  mkdir -p /tmp/patchy && cp /work/PatchyLinux.AppImage /tmp/patchy/p.AppImage &&
  chmod +x /tmp/patchy/p.AppImage && cd /tmp/patchy && ./p.AppImage --appimage-extract &&
  PATCHY_USER_FONTS_DIR=/work/fonts /tmp/patchy/squashfs-root/AppRun --headless ...'
```

### 平台差异预期

| 项 | Windows | Linux |
| --- | --- | --- |
| 系统字体 | 全量 | 极简环境可能只有 DejaVu |
| 无 Arial 时 | 保留 Arial | 回退 DejaVu Sans + `[warn]` |
| storedFont（方正字体） | `FZLTHPro Global` | `FZLTH Pro Global`（带空格） |
| resolved family | `FZLTHPro Global` | `FZLTHPro Global` |
| 纯文字渲染 | DirectWrite | FreeType（~1% 抗锯齿像素差异） |
| 矢量/位图按钮导出 | — | 像素级一致 |
