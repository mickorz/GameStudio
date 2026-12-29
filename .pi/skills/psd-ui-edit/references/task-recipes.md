# 任务配方（Task Recipes）

> 所有命令都在 Skill 根目录执行（`scripts/psd-run.mjs` 相对本 Skill）。
> `<patchy>` = Windows `patchy.exe` 或 Linux `squashfs-root/AppRun`；
> `<fonts>` = 字体目录（设置 PATCHY_USER_FONTS_DIR）。
> 执行器默认把任何 `[warn]` 判为失败（`--allow-warn` 可放行），并对产出的 PSD 自动做
> `resolvedTextFonts()` 校验。

## 0. 探测字体（确认注入生效 + 拿真实家族名）

```bash
node scripts/psd-run.mjs probe-fonts --patchy <patchy> --fonts <fonts> --out out
```

看返回 `payload.fzhits[].family` 与 `writingSystems`（须含 `Simplified Chinese`）。

## 1. 读图层树

```bash
node scripts/psd-run.mjs list-layers --patchy <patchy> --fonts <fonts> \
  --psd templates/button.psd --out out
```

`payload.layers[]` 看：文字层名、`runs[].font/size/color`、形状层名与 `bounds`。
**先确认目标文字层是 `isText: true`**（转形状的不能编辑）。

## 2. 改文字（保留样式）

```bash
node scripts/psd-run.mjs edit-text --patchy <patchy> --fonts <fonts> \
  --psd templates/button.psd --out out \
  --arg "text=开始游戏" --arg "font=FZLTHPro Global" \
  --arg "preview=button.png" --arg "output=button.psd"
```

- 中文必须带 `--arg font=<探测到的家族名>`（不带会继承 Arial → 回退 warning → ok=false）
- 产出校验：`resolved[].family` 应为期望字体，`payload.fontPreserved` 仅供参考
  （原字体与新字体不同时恒为 false）

## 3. 矢量按钮宽度自适应

```bash
node scripts/psd-run.mjs button-adapt --patchy <patchy> --fonts <fonts> \
  --psd templates/button-test.psd --out out \
  --arg "text=开始新的冒险旅程" --arg "font=FZLTHPro Global" \
  --arg "preview=btn.png" --arg "output=btn.psd"
```

可选参数：`fontSize=24` `pad=28` `maxWidth=400`（超限自动缩字号）`radius=12`
`shape=B8 shape`（形状层名）。
前提：模板里存在**可重建为 live 圆角矩形**的形状层（原始 path 也行，脚本会 `getShape().fill`
继承填充后重建）；只有 Background + 形状层的 160×80 按钮模板是 POC 已验证形态。
产出 `payload`：`textW` `buttonW` `buttonH` `finalCanvas{w,h}` `rebuilt`。

## 4. 位图按钮三切片自适应

```bash
node scripts/psd-run.mjs button-adapt-bitmap --patchy <patchy> --fonts <fonts> \
  --psd templates/圆角底图.png --out out \
  --arg "text=开始游戏" --arg "font=FZLTHPro Global" \
  --arg "preview=btn.png" --arg "output=btn.psd"
```

可选：`cap`（切片宽，默认 图高×0.32）`fontSize`（默认 图高×0.28）`pad`（默认 图高×0.25）
`maxWidth` `color`（文字色，默认 #1a1a1a）。输出尺寸 = 文字宽 + 2×pad（maxWidth 限的是文字宽）。

## 5. 文字描边（在 4 的基础上）

```bash
node scripts/psd-run.mjs button-adapt-bitmap --patchy <patchy> --fonts <fonts> \
  --psd templates/圆角底图.png --out out \
  --arg "text=开始游戏" --arg "font=FZLTHPro Global" \
  --arg "color=#ffffff" --arg "strokeColor=#5c0a16" --arg "strokeWidth=8" \
  --arg "preview=btn-stroke.png" --arg "output=btn-stroke.psd"
```

`strokeColor` 不传即关闭描边；`strokeWidth` 默认 6。描边生成独立像素层（见 script-api 坑）。

## 6. 已有 PSD 的字体回退体检

```bash
node scripts/psd-run.mjs check-resolved --patchy <patchy> --fonts <fonts> \
  --psd out/button.psd --out out --expect-font "FZLTHPro Global"
```

返回 `resolved[].family`；不匹配期望字体 exit 1（用于批量产出兜底）。

## 批量建议

- 一次任务一个输出子目录（`--out out/<name>`），避免产物路径互相覆盖
- 全流程 `[warn]` 零容忍（默认行为）；`[warn]` 出现即定位字体/参数问题，不要改 `--allow-warn` 掩盖
- 跨平台一致性验收：以 JSON 指标 + `resolved.family` + ink_bbox / ink_px 为准，
  不要求纯文字 PNG 逐像素相等（DirectWrite vs FreeType ~1% 抗锯齿差异）
