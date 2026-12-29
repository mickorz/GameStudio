# Patchy 脚本 API 要点与坑（来自 POC 实测）

> 完整 API 参考：Patchy 仓库 `scripts/bundled/scripting-guide.md` 与 `patchy.d.ts`
> 可用脚本：`scripts/list-layers.js` `edit-text.js` `probe-fonts.js` `check-resolved.js`
> `button-adapt.js` `button-adapt-bitmap.js`

## 文档与图层

```js
var doc = app.activeDocument;
doc.width; doc.height;
doc.layers;                        // 顶层图层
doc.findLayer("B8 shape");         // 按名称查（找不到返回 undefined）
layer.name / .visible / .opacity / .blendMode
layer.isGroup / .isText / .isShape / .isSmartObject
layer.bounds                       // { x, y, width, height }
layer.remove()
```

- 图层类型：`group` / `text` / `shape` / `smartObject` / `pixel`
- 文字层：`layer.text` `layer.textFont` `layer.textRuns`（每个 run：text/font/style/size/color/bold）
- **文字转形状的 PSD**（`isText=false`）无法再当文字编辑

## 文字编辑

```js
layer.text = "新文本";                                  // 继承原 run 字体（中文可能回退！）
layer.setTextRuns([{ text: "开始游戏", font: "FZLTHPro Global" }]); // 推荐：显式字体
doc.addTextLayer(text, { font, size, color, x, y });
layer.resolvedTextFonts();  // [{ text, font, family, style }] 家族名=真实渲染字体
```

- 改文字时字号/颜色继承未指定的 run 属性
- `resolvedTextFonts().family` 才是引擎实际用的字体；`font` 是 PSD 存储名

## 形状（矢量）

```js
var st = shape.getShape();                 // st.liveShapes[0].geometry（live 形状）
shape.updateShape({ geometry: newGeo });   // 重设几何：只改 x/width，保留 radius
```

- **不要用 `layer.transform` 缩放合并矢量层**：bounds 会变但不产生渲染像素
  （导出只剩文字墨迹）。用 `updateShape({geometry})` 或 `transformShape`（仿射变换）
- **`radius` 与 `radii` 互斥**：`updateShape` 不接受 undefined 键，
  按实际存在条件构造（`roundedRectangle` 支持 `radius` 或四角独立 `radii`）
- 原始 path 形状（`liveShapes` 为空）需重建：
  `var fill = shape.getShape().fill; shape.remove(); doc.addShape(name, { type: "roundedRectangle", ..., fill })`
- 画布收紧：`doc.resizeCanvas(w, h, { anchor: "center" | "topLeft" })`、`doc.trim({ basedOn: "transparent" })`

## 像素（位图）

```js
var src = bg.getPixels();                  // { x, y, width, height, data: Uint8Array RGBA8 }
bg.setPixels({ x, y, width, height, data: out.buffer });
```

- 三切片策略：左右角固定列拷贝 + 中间按比例采样拉伸，逐列拷贝在脚本内用 Uint8Array 完成
- 底图无 alpha 时圆角带烘焙底色，导出四角不透明；有 alpha 则自然透明
- 采样映射：`源列 = cap + floor(offset * srcMidW / targetMidW)`，最右列钳制

## 文字描边（无图层样式 API 的替代方案）

脚本 API **没有**图层样式写入（UI 支持但 headless 未暴露），只能用字形轮廓 + 笔刷：

```js
var wp = textLayer.createWorkPath();       // 取字形轮廓路径（不破坏文字层）
var outline = ...;                          // 从 work path 取轮廓（见 button-adapt-bitmap.js）
var strokeLayer = doc.addLayer("文字描边");
strokeLayer.strokePath(outline, { ... });  // 笔刷直径 = 2 × 描边宽
doc.moveLayers([strokeLayer], { parentId: null, index: 1 }); // 放到文字层下面
// 用完删除 work path
```

坑：

- **描边必须在文字定位之后画**（`createWorkPath` 取当时位置的轮廓；先画后居中会错位）
- 描边是独立像素层，后续改文字不会自动跟随，需重新生成
- 文字 bounds 含行框留白（133px 字号 bounds 高 196，墨迹高 139）→ 对齐/校验以轮廓/墨迹为准

## 导出

```js
doc.exportAs("out.png");   // 格式完全由扩展名决定，不接受 format 选项
doc.exportAs("out.psd");   // 可编辑 PSD（原文字层仍是原生文字）
```

- `exportAs` 不改原文档路径/修改状态（save-a-copy 语义）
- PNG 与画布同分辨率，无截断
- 修改完需要落盘时才 `exportAs`（同一次脚本里先 preview 再 output）

## 其他

- `app.listFonts()` → `[{ family, styles, writingSystems }]`（只读探测）
- 脚本参数：`patchy.args.<key>`（字符串）
- 抛 `new Error(...)` → 退出码 4，并写 `[failed]`
- 警告 `[warn]` 不改变退出码（必须自己检查输出）
