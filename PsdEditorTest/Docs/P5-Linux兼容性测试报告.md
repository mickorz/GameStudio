# P5 · Windows / Linux 渲染一致性测试报告

> 日期：2026-12-29
> 对应阶段：`POC.md` 阶段表 P5（Windows 和 Linux 的渲染一致性）
> 测试对象：Patchy 1.62（Windows 免安装包 vs Linux AppImage）
> 产物：`poc/p5-win/`（Windows）、`poc/p5-linux/`（Linux）、`poc/p5-compare.txt`（对比结果）
> 脚本：`poc/p5-scripts/p5-suite.sh`（统一测试套件）、`poc/p5-scripts/compare.py`（对比）、`poc/p5-scripts/Dockerfile`

## 一、测试环境

| 项 | Windows | Linux（Docker） |
| --- | --- | --- |
| 宿主/容器 | Windows 11 | Ubuntu 22.04 容器（glibc 2.35 底线，符合 AppImage 要求） |
| Patchy | `tools/patchy/Patchy/patchy.exe` v1.62 | `PatchyLinux.AppImage` v1.62，`--appimage-extract` 后 `AppRun` |
| 显示 | headless | `QT_QPA_PLATFORM=offscreen`，`LANG=C.UTF-8`（无 X） |
| 系统字体 | Windows 全量（221 家族） | 仅 DejaVu（8 家族，容器极简环境） |
| 注入字体 | `PATCHY_USER_FONTS_DIR=poc/fonts` | 同左（`/work/poc/fonts`） |
| 运行依赖 | 自带 | `libgl1 libegl1 libxkbcommon0 libxkbcommon-x11-0 libx11-6 libxrender1 libfontconfig1 libfreetype6 libdbus-1-3 libglx0 libgomp1 libharfbuzz0b libpng libjpeg-turbo8 libtiff5 libwebp7 fonts-dejavu-core`（见 `poc/p5-scripts/Dockerfile`） |

在 Docker 内跑 Linux 侧可行：AppImage 自带 Qt 6.8 与 **offscreen** 平台插件，容器无需 FUSE
（`--appimage-extract`）、无需 X server。

## 二、测试方法

同一份 `poc/p5-suite.sh` 在两个平台执行相同的 13 个用例（相同 PSD/PNG 输入、相同脚本与参数），
输出目录分别为 `poc/p5-win/` 与 `poc/p5-linux/`，再用 `compare.py` 做 PNG 像素 diff 与结果 JSON 对比。

用例覆盖：

| 用例 | 内容 |
| --- | --- |
| p1-list-layers | 读 PSD 列图层 |
| p2-probe-fonts | `app.listFonts()` 字体探测（FZ 注入确认） |
| p2-latin | 改文字 `PLAY NOW`（原字体 Arial，不指定 font） |
| p2-fz | 改中文 `开始游戏` + 显式 `font=FZLTHPro Global` |
| p2-cjk-nofont | 改中文不指定 font（观察回退） |
| p2-resolved-fz | 读回 out-fz.psd，`resolvedTextFonts()` 引擎级确认 |
| p3-normal/long/autofit | 矢量按钮宽度自适应（`button-adapt.js`） |
| p3b-normal/long/autofit | 位图按钮三切片自适应（`button-adapt-bitmap.js`） |
| p3c-stroke | 位图按钮文字描边（`strokeColor=#5c0a16 strokeWidth=8`） |

## 三、结果总览

### 3.1 运行与功能（全部通过）

- Linux `--version` → `Patchy 1.62`，exit 0
- 13/13 用例 exit 0，无脚本错误
- Windows stderr 干净；Linux stderr 仅有 Qt offscreen 平台的
  `This plugin does not support propagateSizeHints()/raise()` 噪声（无害，可忽略）

### 3.2 结果 JSON 指标

| 用例 | 结果 | 说明 |
| --- | --- | --- |
| p1-list-layers | SAME | 图层树、类型、bounds、文字 runs 完全一致 |
| p2-latin | **DIFF（预期）** | Windows 保留 Arial；Linux 无 Arial → 回退 DejaVu Sans，产物里出现 `[warn] font not available...Arial`，`fontPreserved=false`（Win=true），run font 改写为 DejaVu Sans |
| p2-fz | SAME | 中文改写 + 显式字体：两平台结果 JSON 一致（after.font=FZLTHPro Global，字号/颜色保留） |
| p2-cjk-nofont | DIFF（预期） | 系统 CJK 回退不同：Win → DengXian；Linux → 回退 DejaVu Sans（+ `[warn] has no glyphs`） |
| p2-resolved-fz | **DIFF（存储名）** | `resolved.family` 两平台均为 `FZLTHPro Global` / Regular ✓；但 Linux 读回的 `storedFont` 为 **`FZLTH Pro Global`**（自动插入空格），Windows 为 `FZLTHPro Global` |
| p3-normal/long/autofit | SAME | 矢量按钮：textW / buttonW / geoRadius / finalCanvas 完全一致 |
| p3b-normal/long/autofit | SAME | 位图三切片：文字宽 / 按钮宽 / 最终画布尺寸完全一致 |
| p3c-stroke | SAME | 描边参数与输出尺寸一致 |

### 3.3 PNG 像素对比

| 产物 | 尺寸 | 差异像素 | 结论 |
| --- | --- | --- | --- |
| **btn-normal / btn-long / btn-autofit** | 154×45 / 250×45 / 347×45 | **0** | **像素级完全一致** |
| **bit-normal / bit-long / bit-autofit / bit-stroke** | 772×476 / 1304×476 / 1430×476 / 772×476 | **0** | **像素级完全一致** |
| out-latin | 360×280 | 1002（0.994%，仅文字区 175..299×22..41） | 字体回退差异（Arial vs DejaVu） |
| out-fz | 360×280 | 1081（1.072%，仅文字区 204..299×20..43） | 字形抗锯齿差异（见下） |
| out-cjk-nofont | 360×280 | 1236（1.226%，仅文字区 204..299×20..44） | 系统 CJK 回退不同 |

**out-fz 差异剖析**（证明不是布局/字体错误）：`ink_bbox` 两平台完全一致
`(20,20,310,264)`，`ink_px` 完全一致 `5244`；差异像素全落在被改写文字
`开始游戏` 的包围盒内（204..299×20..43），差异幅度分布在全部 8 档（AAF）。
即：**字形轮廓与位置一致，仅 DirectWrite（Win）与 FreeType（Linux）的抗锯齿像素不同**。
矢量/位图按钮产物（未含文字或文字走 PNG 拷贝）则完全逐像素一致。

### 3.4 字体注入与跨平台往返

| 验证 | 结果 |
| --- | --- |
| `PATCHY_USER_FONTS_DIR` 在 Linux 生效 | ✓ `app.listFonts()` 出现 `FZLTHPro Global`（Regular，writingSystems 含 Simplified Chinese） |
| Linux 显式字体改写中文 | ✓ 无 `[warn]`，PNG/PSD 导出成功 |
| Linux 引擎级 resolved | ✓ `family: FZLTHPro Global / Regular` |
| 无字体注入时 Linux 回退 | `DejaVu Sans / Book`（Windows 为 `Agency FB`）→ 字体管理必须注入 |
| **跨平台 PSD 往返**：Linux 导出的 out-fz.psd → Windows 打开 | ✓ resolved family `FZLTHPro Global / Regular` |
| **跨平台 PSD 往返**：Windows 导出的 out-fz.psd → Linux 打开 | ✓ resolved family `FZLTHPro Global / Regular` |

## 四、发现与建议

1. **Linux 侧完全可用**：Ubuntu 22.04 容器 + AppImage + offscreen 平台 headless 正常；
   13 用例全过；Docker 方案适合 CI。
2. **字体注入机制跨平台一致**（核心能力验证通过）：`PATCHY_USER_FONTS_DIR` 在 Linux 下同样
   让引擎真实渲染指定字体，跨平台 PSD 往返 resolved 均为 `FZLTHPro Global / Regular`。
3. **字体家族名写回有跨平台差异**：Linux 写出 PSD 时 `storedFont` 变为 `FZLTH Pro Global`
   （带空格），Windows 为 `FZLTHPro Global`。对该字体两端都能解析；但脚本/校验**不要用
   字符串全等比较 storedFont**，应以 `resolvedTextFonts().family` 或 App 的字体列表别名匹配。
4. **Linux 字体环境比 Windows 贫瘠是正常现象**：Arial 等系统字体在 Linux 不一定存在
   （本容器仅 DejaVu）。生产/CI 必须把**所有需要渲染的字体**（含拉丁 Arial）放进
   `PATCHY_USER_FONTS_DIR`，或安装 metric-compatible 字体（如 fonts-liberation）；
   否则会静默回退（p2-latin 实测回退 DejaVu Sans 并改写 run font）。
5. **文本渲染不追求逐像素一致**：字体轮廓/位置/墨迹像素数一致，仅抗锯齿像素有 ~1% 差异
   （DirectWrite vs FreeType）。验收标准建议：**几何/墨迹包围盒/ink_px 一致**，
   而非 PNG 字节相等。
6. **矢量和位图按钮结果逐像素一致**（P3/P3b/P3c），核心的生产场景（按钮自适应、描边）
   在 Linux 无差异。

## 五、复现命令

```bash
# Windows 侧（在 PsdEditorTest/poc 下）
PATCHY_USER_FONTS_DIR="$(pwd -W)/fonts" bash p5-scripts/p5-suite.sh ../tools/patchy/Patchy/patchy.exe p5-win

# Linux 侧（在 PsdEditorTest 下；AppImage 在 tools/patchy/）
MSYS_NO_PATHCONV=1 docker run --rm -e LANG=C.UTF-8 -e QT_QPA_PLATFORM=offscreen \
  -v "E:/WorkProjects/GameStudio/PsdEditorTest:/work" -w /work/poc patchy-p5:22.04 bash -lc '
  mkdir -p /tmp/patchy && cp /work/tools/patchy/PatchyLinux.AppImage /tmp/patchy/p.AppImage &&
  chmod +x /tmp/patchy/p.AppImage && cd /tmp/patchy && ./p.AppImage --appimage-extract >/dev/null &&
  cd /work/poc &&
  PATCHY_USER_FONTS_DIR=/work/poc/fonts bash /work/poc/p5-scripts/p5-suite.sh /tmp/patchy/squashfs-root/AppRun p5-linux'

# 对比
docker run --rm -v "E:/WorkProjects/GameStudio/PsdEditorTest:/work" -w /work patchy-p5:22.04 \
  python3 /work/poc/p5-scripts/compare.py
```

## 六、结论

**P5 通过**：Patchy 在 Linux（Ubuntu 22.04 + AppImage + offscreen）与 Windows 的功能行为
一致；字体注入机制在两端一致生效；矢量/位图按钮产物像素级一致；纯文字 glyph 存在
DirectWrite/FreeType 抗锯齿差异（约 1% 像素，形状/布局/墨迹量一致，可接受）。
进入 P6（Pi Agent Skill 封装）建议把「字体目录注入 + 字体家族名不经由 storedFont 全等
校验 + 接受 AA 差异」写入 Skill 约定。

## 引用

- Patchy Linux AppImage 说明：`thirdparties/Patchy/docs/appimage.md`
- 字体注入指南：[Patchy字体动态注入指南.md](Patchy字体动态注入指南.md)
- 上一阶段结果：[POC执行结果.md](POC执行结果.md)
