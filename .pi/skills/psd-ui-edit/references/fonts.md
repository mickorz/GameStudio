# 字体注入与校验（Font Lifecycle）

> 实测来源：`PsdEditorTest/Docs/Patchy字体动态注入指南.md`、`POC执行结果.md` P2/P2.1

## 为什么必须管理字体

PSD 只存**字体家族名**，不存字体文件。渲染会话（打开、改字、导出、读回验证、CI）
在本机找不到该字体时会**静默替代**为其它字体并写一条 `[warn]`，退出码仍是 0。
游戏 UI 生产对字形一致性要求高 → 替代不可接受，字体是一等资产。

已实测的替代现象：

| 场景 | Windows 实际渲染 | Linux 极简容器实际渲染 |
| --- | --- | --- |
| 用 Arial 图层写中文、不指定字体 | DengXian（等线） | 回退 DejaVu Sans（无 CJK 字形） |
| PSD 存 FZLTHPro Global 但字体不可用 | Agency FB | DejaVu Sans |
| 无 Arial 时写英文 | 保留 Arial | 回退 DejaVu Sans（run font 被改写） |

## 标准注入流程

1. **字体放受管目录**：`fonts/`（不入 Git；商业字体按授权分发）
2. **每次会话设置环境变量**（推荐，隔离、可 CI）：

   ```bash
   PATCHY_USER_FONTS_DIR=<字体目录> patchy --headless ...
   ```

   也可永久安装到 `%APPDATA%\RTsoft\Patchy\user-fonts\`（Windows），但不推荐用于自动化。
3. **探测家族名**（文件名 ≠ 家族名，必须 `app.listFonts()` 确认）：

   ```bash
   node scripts/psd-run.mjs probe-fonts --patchy <patchy> --fonts <fonts/> --out <out>
   ```

   检查输出 `fzhits` 中存在目标 `family`，且 `writingSystems` 含 `Simplified Chinese`。
   例：`FZLTHProGlobal-Regular.TTF` → 家族名 **`FZLTHPro Global`**。
4. **显式指定字体写入**：

   ```js
   layer.setTextRuns([{ text: "开始游戏", font: "FZLTHPro Global" }]);
   // 新建文字层同样支持
   doc.addTextLayer("开始游戏", { font: "FZLTHPro Global", size: 24, x: 50, y: 40 });
   ```

   只写 `layer.text = "开始游戏"` 会继承原 run 字体 → 无 CJK 字形则回退。
5. **校验实际渲染字体**（引擎级）：

   ```js
   layer.resolvedTextFonts(); // [{ text, font, family, style }]
   ```

   - `font` = PSD 存储的字体名；`family` = 本次会话真正解析到的字体
   - `family` 与期望不符 = 发生了替代，产物不合格
   - `psd-run.mjs` 会在产出 PSD 后自动执行该步并校验

## 常见坑

1. **家族名探测不可省略**：名称由字体 name 表决定（Win/Mac 名可能不同）
2. **每个会话都要能访问字体**：漏设只静默替代，必须用 resolved 校验兜底
3. **警告必须当失败**：输出中 `^\[warn\]` 行（`font not available` / `has no glyphs ... fallback`）；
   `psd-run.mjs` 默认把任何 `[warn]` 判失败
4. **样式覆盖未完全验证**：字体只有 Regular 时指定 Bold 行为未验证；生产字体建议带全套字重或用 Regular
5. **跨平台 storedFont 差异**：Linux 写回的 PSD `storedFont` 可能为 `FZLTH Pro Global`（带空格），
   Windows 为 `FZLTHPro Global`；跨平台校验应比较 `resolvedTextFonts().family` 并忽略空白/大小写
6. **Linux 缺少拉丁系统字体**：容器/服务器必须把所需拉丁字体（Arial 等）也注入字体目录，
   或安装 metric-compatible 字体（如 fonts-liberation）；否则会回退并改写 run font
7. 字体文件不入 Git（版权）；仓库只记录路径与版本

## 批量生产建议

- 任务入口统一 `export PATCHY_USER_FONTS_DIR=...`
- 每个产出追加 resolved 校验（执行器已内置）
- 输出文件 grep `[warn]`/`[error]`，非零即失败
- 多套字体版本用多个目录并存切换
