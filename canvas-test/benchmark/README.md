# 画布引擎对比基准（蚂蚁搬画 DOM 反推图层）

数据：`ant-design.op.json`（53 图层，390×844，design-reverse DOM 反推产物）
入口：`index.html`（链接带 ?v= 缓存参数——**改页面后必须换版本号**，浏览器对 http.server 静态文件的启发式缓存曾导致三轮"假空白"误判）

## 实测结论（2026-12-24）

| 引擎 | 渲染 | 交互 | 加载 | 结论 |
| --- | --- | --- | --- | --- |
| leafer-editor（CDN ESM，jsdelivr +esm 自动外链依赖） | 通过（图片/文本/frame 全还原） | 内置选择/拖拽 | 渲染 66ms | 可用，集成成本最低 |
| Konva（vanilla UMD，react-konva 需 npm 管线） | 通过（46% 像素覆盖，渲染 222ms） | 点击选中+拖拽（Transformer 需少量代码） | 渲染 222ms | 可用；react-konva CDN 免构建形态 esm.sh 绘制空白、jsdelivr 挂起——正式集成必须走 npm 构建管线 |
| mce（Vue3 + WebGL + jsdelivr +esm） | 部分通过（设计内容可见，EditorLayout 面板缺失） | 鼠标交互即崩溃（modern-canvas __hitWorld 对反推节点缺方法） | setDoc 完成 | 淘汰建议：Vue 生态 + 无头 UI 集成成本远超收益，且引擎级崩溃超出冻结范围 |

## 排查教训

1. **浏览器启发式缓存**：静态服务器无 Cache-Control 时，浏览器按 Last-Modified 启发式缓存——改版后必须换查询参数或加 no-cache 头，否则"改了没生效"的假象会污染全部诊断。
2. **Konva 像素诊断法**：`layer.getCanvas()._canvas.getContext('2d').getImageData()` 直读像素 opaque 比例，客观判定"渲染了没有"。
3. **视觉 AI 断言**：Midscene bridge assert 对画布类页面可做"有内容/空白"的客观裁决（本轮 mce 渲染验证即由此发现）。
