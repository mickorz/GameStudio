# P6 · Pi Agent Skill 封装（psd-ui-edit）

> 日期：2026-12-29
> 阶段：`POC.md` 阶段表 P6（封装成 Pi Agent Skill）
> 交付位置：`.pi/skills/psd-ui-edit/`

## 一、为什么是 Skill 而不是一次性脚本

把 POC 验证过的「Patchy headless + JS 脚本」模式固化为可复用能力：
Agent 遇到「改 PSD 按钮文案 / 按文字拉宽按钮 / 加描边 / 校验字体」时按 Skill 流程执行，
而不是每次重新写脚本、重新踩字体回退与矢量 transform 的坑。

## 二、Skill 结构

```
.pi/skills/psd-ui-edit/
├── SKILL.md                       能力说明 + 标准流程 + 8 条硬性规则 + 跨平台说明
├── references/
│   ├── patchy-cli.md              headless CLI 语法/退出码/[warn] 约定/跨平台（含 Docker）
│   ├── fonts.md                   字体注入→探测→显式指定→resolved 校验全流程与坑
│   ├── script-api.md              脚本 API 要点（图层/文字/形状/像素/描边/导出）
│   └── task-recipes.md            6 个 task 的完整命令与参数
└── scripts/
    ├── psd-run.mjs                统一执行器（跨平台 + 自动校验）
    ├── list-layers.js             读图层树
    ├── edit-text.js               改文字（显式字体）
    ├── probe-fonts.js             app.listFonts() 探测
    ├── check-resolved.js          resolvedTextFonts() 校验
    ├── button-adapt.js            矢量按钮宽度自适应
    └── button-adapt-bitmap.js     位图按钮三切片 + 描边
```

## 三、执行器 psd-run.mjs 做了什么

统一入口：`node scripts/psd-run.mjs <task> --patchy <bin> --fonts <dir> --psd <in> --out <dir> --arg k=v`

1. 设置 `PATCHY_USER_FONTS_DIR`（每次会话）
2. 以 `--out` 为工作目录调用 `patchy --headless --run-script ...`
3. **硬校验**（任一失败 exit 1）：
   - Patchy 退出码 0 + 输出含 `[done]` + 无 `[error]`/`[failed]`
   - **无 `[warn]`**（字体回退警告 → 失败；`--allow-warn` 可显式放行）
   - `--arg preview/output` 产物文件存在
   - 产出 PSD 自动跑 `check-resolved.js`，校验 `resolvedTextFonts().family`
     与期望字体一致（期望字体取 `--expect-font` 或 `--arg font`；忽略空白/大小写，
     兼容 Linux 的 `FZLTH Pro Global` 存储差异）
4. stdout 输出 JSON 摘要（ok / warnings / outputs / resolved / payload），便于 Agent 解析

## 四、实测（Windows，Patchy 1.62 + FZLTHPro Global）

| 测试 | 结果 |
| --- | --- |
| `probe-fonts` | ok=true；fzhits 含 `FZLTHPro Global`（writingSystems 含 Simplified Chinese） |
| `edit-text` 中文 + 显式字体 | ok=true；resolved `FZLTHPro Global / Regular`；PNG/PSD 存在 |
| `edit-text` 中文不指定字体（负例） | ok=false；warnings 报 `font has no glyphs ... fallback: Arial` → 被拦截 |
| `button-adapt`（矢量） | ok=true；textW=98 buttonW=154 finalCanvas 154×45；resolved 正确 |
| `button-adapt-bitmap`（位图三切片） | ok=true；resolved 正确；PNG/PSD 存在 |

跨平台：P5 已验证同一批脚本在 Linux（Ubuntu 22.04 容器 + AppImage + offscreen）
与 Windows 功能一致（矢量/位图按钮像素级一致；字体注入 resolved 一致）。
Linux 调用时 `--patchy` 指向解压后的 `squashfs-root/AppRun`，环境加 `QT_QPA_PLATFORM=offscreen LANG=C.UTF-8`。

## 五、参考

- `../../.pi/skills/psd-ui-edit/SKILL.md`
- [POC执行结果.md](POC执行结果.md)、[Patchy字体动态注入指南.md](Patchy字体动态注入指南.md)、
  [P5-Linux兼容性测试报告.md](P5-Linux兼容性测试报告.md)
