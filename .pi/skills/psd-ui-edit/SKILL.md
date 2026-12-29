---
name: psd-ui-edit
version: 0.1.0
display_name: 游戏 UI PSD 编辑
display_name_en: Game UI PSD Edit
description: >
  Edit real PSD game UI assets headlessly with Patchy: inspect layer trees,
  rewrite native text layers with explicit fonts (CJK-safe), resize vector or
  bitmap buttons to fit text (including 3-slice bitmap scaling and text stroke),
  export editable PSD + transparent PNG, and verify rendered fonts via
  resolvedTextFonts. Use when UI assets must keep original PSD styles
  (gradients, strokes, shadows) instead of being regenerated.
description_zh: >-
  用 Patchy headless 编辑真实 PSD 游戏 UI 资产：读图层树、按显式字体改写原生文字层
  （中文安全）、按钮按文字宽度自适应（矢量几何重设 / 位图三切片 / 文字描边）、
  导出可编辑 PSD 与透明 PNG，并用 resolvedTextFonts 校验实际渲染字体。
  当需要保留 PSD 原有美术样式（渐变、描边、阴影）而不是重生成图片时使用。
---

# 游戏 UI PSD 编辑（psd-ui-edit）

把 PSD 当作**参数化 UI 模板**来批量生产：文字、按钮宽度按参数改，原有图层样式原样保留。
底层引擎：Patchy 1.62（MIT，headless CLI + JS 脚本 API），跨平台 Windows exe / Linux AppImage
（P5 实测一致）。

## 何时使用

- 已有原生文字层的 PSD 按钮/标签/面板，要换成新文案（含中文）且保留字体、描边、渐变
- 按钮宽度需随文案长度自适应（矢量圆角矩形重设几何，或位图底图三切片拉伸）
- 要给位图按钮文字加描边，且保持文字层仍可编辑
- 需要产出「可编辑 PSD + 透明 PNG」双交付

不适用：文字已转成形状层的 PSD（`isText=false`）；需要重绘整套美术时用图像生成，而不是 PSD 编辑。

## 前置条件

1. **Patchy 可执行文件**（不入库，路径自备）：
   - Windows：官方 `PatchyWindowsNoInstaller` 解压后的 `patchy.exe`
   - Linux：官方 `PatchyLinux.AppImage`（容器内 `--appimage-extract` 后 `AppRun`）
2. **字体目录**（不入库，方正等商业字体按授权管理）：所有要渲染的字体都放进去，
   每次运行设置 `PATCHY_USER_FONTS_DIR` —— **PSD 只存字体名不存字体文件，漏设会静默替代**。
3. Node.js ≥ 18（只用于执行器脚本）。

## 标准流程（每步用 `scripts/psd-run.mjs`）

```bash
# 0. 字体：先探测家族名（文件名 ≠ 家族名）
node scripts/psd-run.mjs probe-fonts --patchy <patchy> --fonts <fontsDir> --out <outDir>

# 1. 读图层树（确认文字层 / 形状层名与格式）
node scripts/psd-run.mjs list-layers --patchy <patchy> --fonts <fontsDir> \
  --psd <input.psd> --out <outDir>

# 2. 执行任务（见下表），执行器自动完成「[done] 检查 + [warn] 拦截 + 产物存在 + resolved 字体校验」
```

| task | 用途 | 常用 `--arg` |
| --- | --- | --- |
| `probe-fonts` | 列出引擎可见字体（含 `writingSystems`），确认注入成功 | 无（不需要 `--psd`） |
| `list-layers` | 输出图层树 JSON（type/visible/bounds/text/runs） | 无 |
| `edit-text` | 改写原生文字层并导出 | `text` `font` `preview` `output` |
| `button-adapt` | 矢量圆角按钮按文字宽度重设几何 | `text` `font` `fontSize` `pad` `maxWidth` `radius` `shape` `preview` `output` |
| `button-adapt-bitmap` | 位图按钮三切片按文字宽度拉伸 | `text` `font` `cap` `fontSize` `pad` `maxWidth` `color` `strokeColor` `strokeWidth` `preview` `output` |
| `check-resolved` | 对已有 PSD 做引擎级字体解析校验 | 无（`--psd` 指向待检 PSD） |

执行器标准调用：

```bash
node scripts/psd-run.mjs button-adapt \
  --patchy <patchy> --fonts <fontsDir> \
  --psd <button-template.psd> --out <outDir> \
  --arg "text=开始游戏" --arg "font=FZLTHPro Global" \
  --arg "preview=btn.png" --arg "output=btn.psd"
```

- `--out` 目录即 Patchy 的工作目录（脚本相对路径产物落在此目录）
- `--arg font=...` 会自动作为期望字体用于 `resolvedTextFonts()` 校验
- 也可以用 `--expect-font "FZLTHPro Global"` 指定（脚本默认字体不传 `--arg font` 时）
- 返回 JSON：`{ ok, warnings, outputs, resolved, ... }`；**退出码 0 = 通过，1 = 失败**

## 硬性规则（违反必出坏产物）

1. **中文必须显式指定字体**：`setTextRuns([{text, font}])`；只写 `layer.text` 会继承原字体
   （Arial 无 CJK 字形 → 回退并 warning）
2. **每次会话都设 `PATCHY_USER_FONTS_DIR`**：读回、批量、CI 都是独立会话
3. **`[warn]` 即失败**：脚本输出中的 `[warn] layer.text: font ... fallback` 代表字体被替换，
   执行器默认已拦截（除非显式 `--allow-warn`）
4. **以 `resolvedTextFonts().family` 判断字体是否生效**，不要只信 `layer.textFont`；
   跨平台注意 Linux 会把 `FZLTHPro Global` 存成 `FZLTH Pro Global`（带空格），
   比较时忽略空白与大小写
5. **保留原生文字层**：导出后文字层必须仍 `isText=true`（非位图化）
6. **矢量形状缩放不要用 `layer.transform`**（会丢渲染像素）：
   用 `updateShape({geometry})` 重设几何或 `transformShape`
7. **`exportAs` 的格式只由扩展名决定**（不接受 format 选项）
8. 字体文件、Patchy 二进制不进 Git；产物 PSD/PNG 放输出目录

## 跨平台运行

- Windows：`--patchy <解压目录>/patchy.exe`
- Linux：AppImage（Ubuntu 22.04+）：
  ```bash
  mkdir -p /tmp/patchy && cp PatchyLinux.AppImage /tmp/patchy/p.AppImage &&
  chmod +x /tmp/patchy/p.AppImage && cd /tmp/patchy && ./p.AppImage --appimage-extract
  # --patchy /tmp/patchy/squashfs-root/AppRun；容器内 QT_QPA_PLATFORM=offscreen LANG=C.UTF-8
  ```
- 一致性预期：矢量/位图按钮输出像素级一致；纯文字 glyph 有 ~1% 抗锯齿差异
  （DirectWrite vs FreeType），以 ink_bbox / ink_px / resolved 字体为验收依据

## 参考

- `references/patchy-cli.md` — headless CLI 语法、退出码、输出标记、跨平台与 Docker
- `references/fonts.md` — 字体注入 → 探测 → 显式指定 → resolved 校验全流程与坑
- `references/script-api.md` — 脚本 API 要点（文字/形状/像素/路径/导出）
- `references/task-recipes.md` — 六个 task 的完整命令与参数示例
- 实测证据：`PsdEditorTest/Docs/POC执行结果.md`、`PsdEditorTest/Docs/Patchy字体动态注入指南.md`、
  `PsdEditorTest/Docs/P5-Linux兼容性测试报告.md`
