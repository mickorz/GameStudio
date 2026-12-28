# 画布引擎对比基准（蚂蚁搬画 DOM 反推图层）

数据：`ant-design.op.json`（53 图层，390×844，design-reverse DOM 反推产物，坐标为绝对坐标）
入口：`index.html`（链接带 ?v= 缓存参数——**改页面后必须换版本号**，浏览器对 http.server 静态文件的启发式缓存曾导致三轮"假空白"误判）

## 实测结论（2026-12-24 首测，2026-12-26 修复 + 重测）

| 引擎 | 渲染 | 交互 | 加载 | 结论 |
| --- | --- | --- | --- | --- |
| leafer-editor（CDN UMD，leafer-editor@2 全局构建） | 通过（图片/文本/frame 全还原，含画板背景） | 内置选择/拖拽 | 渲染 64ms | 可用，集成成本最低；层级以 Frame/Group 嵌套保留 |
| Konva（vanilla UMD） | 通过（含画板背景，53 层） | 点击选中 + Transformer，叶子可拖拽/缩放/旋转 | 渲染约 150ms | 可用；react-konva CDN 免构建形态 esm.sh 绘制空白、jsdelivr 挂起——正式集成必须走 npm 构建管线 |
| mce（Vue3 + WebGL，CDN +esm） | 通过（画布 + 左侧 Layers 图层栏均正常） | 点击选中/拖拽正常，`__hitWorld` 崩溃**未再复现** | setDoc 完成 | 可用；CDN 免构建集成有三个坑（见勘误 2），npm 构建管线天然规避 |

## 勘误（2026-12-26）

1. **leafer v1 丢失层级结构**：全部子元素递归 `tree.add` 平铺到根节点，渲染侥幸正确（数据是绝对坐标），但父子关系全丢。v2 改为 Frame/Group 嵌套（`clipContent` 或带背景色的容器用 Frame，纯容器用 Group），子元素坐标减父链偏移转为相对坐标，画板根节点 SCR-001 也纳入层级。
2. **mce v1"左侧图层栏缺失 + 鼠标交互崩溃"的两大结论均被推翻**，实际是三个集成层问题叠加，非引擎限制：
   - `EditorLayoutItem` 未 import/未注册（mce 官方导出清单里有，props `name/position/size`），模板中被当作原生元素渲染；
   - 未引入 `mce/dist/index.css`（布局组件全靠样式表）；
   - **最关键：双 Vue 实例**。jsdelivr 的 `mce/+esm` 把内部依赖重写为 `https://cdn.jsdelivr.net/npm/vue@3.5.47/+esm` 绝对 URL，而 importmap 的 `"vue"` 映射到 unpkg——页面出现两个独立 Vue 实例，mce 组件的响应式全部断链（EditorLayout 输出空白、Layer 树渲染为注释占位）。**应用必须 import 与 mce/+esm 内部完全相同的 vue URL**，且因 +esm 是 runtime-only（无模板编译器），应用层组件需用 render 函数而非 `template`。
   - 附带坑：不要手动调用 `editor.setup()`（EditorLayout 组件内部会调用，重复执行导致图层树渲染失败，官方 playground 从不手动调用）；不要把 editor 实例放进 Vue `data()`（会被套 reactive 代理，破坏内部 shallowRef 与事件系统，render 里应引用模块级原始实例）。
   - 修复后：EditorLayout + EditorLayers 图层栏正常渲染，点击选中/拖拽/右键均无崩溃。
3. **konva v1 无编辑器能力**：无 Transformer、无显式拖拽（Konva 默认 `draggable=false`，v1 从未开启，此前"点击选中可拖动"的说法不成立）。v2 补 Group 嵌套 + 同样的坐标转换 + 画板根节点纳入 + 叶子 `draggable` + 点击挂 Transformer（可拖拽/缩放/旋转）。
4. **CDN latest 版本漂移**：`mce/+esm`、`vue@3` 等不带版本号的 CDN URL 两天内可解析到不同版本，症状随之漂移。基准页所有依赖必须钉死版本（当前 mce@0.36.52 → 内部 vue@3.5.47，升级 mce 时两处必须同步）。

## 游戏按钮用例（九宫格底图 + 圆角 + 文字自适应，2026-12-28）

首轮 DOM 反推数据的按钮是网页 DOM 容器（纯色/无填充），无游戏 UI 素材。为此新增三个按钮用例页：底图由页面内离屏 canvas 程序生成（圆角渐变描边按钮图 200×60，边距 20，角片含完整圆角），切成 9 片后各引擎拼装；宽度 = 文字实测宽 + 左右 padding，高度 = 字号 + 上下 padding，覆盖短文字、长文字（水平拉伸）、大字号（垂直拉伸）三个用例；每页「切换文字」按钮验证自适应重排。

| 引擎 | 实现 | 九宫格能力 |
| --- | --- | --- |
| Konva | 预切片 9 个 Konva.Image 拉伸拼装（原生 crop 亦可单图实现） | 无内置九宫格，但 crop 能力强，实现成本最低 |
| leafer | 预切片 9 个 Rect（fill image mode:stretch）拼装；无公开切片/裁剪 API | 无原生支持，依赖上层预切片 |
| mce | 无九宫格概念（modern-canvas 无 borderImage），Frame + 9 个 image 子元素 + text 拼装；文字自适应需整组重建（重新 setDoc） | 无原生支持，拼装后节点数膨胀（1 按钮 10 节点），增量更新成本最高 |

选型含义：三个引擎都无开箱即用的九宫格控件，GameStudio 适配层需统一封装 `NinePatchButton`（预切片 + 布局公式已验证可行）；Konva 的 crop 单图方案与 leafer 的预切片方案均可，MCE 每次文字变化需重建文档子树，Agent 批量改文字场景成本明显更高。

入口：`button-leafer.html` / `button-konva.html` / `button-mce.html`（截图存档 `dev-examples/button-ninepatch-shots/`）。

## 排查教训

1. **浏览器启发式缓存**：静态服务器无 Cache-Control 时，浏览器按 Last-Modified 启发式缓存——改版后必须换查询参数或加 no-cache 头（`serve.py` 已带 no-store），否则"改了没生效"的假象会污染全部诊断。
2. **CDN 免构建形态先验证模块实例唯一性**：jsdelivr +esm 会把依赖重写为自己的绝对 URL，importmap 只对裸说明符生效——两者混用时极易产生双框架实例（vue/react 双实例都是灾难级且症状诡异）。先比对 +esm 产物头部 import 语句再定集成方案。
3. **组件不显示先查自己的集成清单**：import 是否齐全（含默认导出与具名导出）、组件是否注册、样式表是否引入、实例是否被框架代理污染，然后才轮到怀疑引擎。
4. **Konva 像素诊断法**：`layer.getCanvas()._canvas.getContext('2d').getImageData()` 直读像素 opaque 比例，客观判定"渲染了没有"。
5. **视觉 AI 断言**：Midscene bridge assert 对画布类页面可做"有内容/空白"的客观裁决；文本断言对 DOM 面板（如图层栏）同样有效。
6. **自动化断言入口**：三个基准页均暴露 `window.__bench`，供脚本读取引擎状态（图层计数、树结构）做客观断言。
