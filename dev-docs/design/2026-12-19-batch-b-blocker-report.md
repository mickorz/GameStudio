# Batch B 技术阻塞报告：OpenPencil Core 浏览器嵌入不可行

- 日期：2026-12-19
- 状态：**Batch B 暂停**（技术阻塞）；等待 OpenPencil 团队提供浏览器兼容构建或确认替代方案
- 版本：@open-pencil/core v0.18.0 / @open-pencil/vue v0.18.0 / CLI v0.18.0

---

## 一、阻塞点

`@open-pencil/core` 的 `dist/index.js` 导入了 **40+ 个 Node.js 内置模块**（`node:path`、`node:url`、`node:fs`、`node:buffer` 等），其依赖链（`unifont`、`css-tree`、`undici` 等）也有深层 Node.js 依赖。

这些导入使 Vite/Rollup 在浏览器 bundle 阶段无法解析或运行——**不是 polyfill 能解决的问题**，而是包的模块架构设计为 Node.js 优先。

## 二、实际错误

```text
1. "dirname" is not exported by "__vite-browser-external"（node:path）
2. Could not load "...node-stdlib-browser/esm/mock/empty.js/promises" ENOENT（polyfill 路径断裂）
3. Multiple "node:buffer"/"node:assert" externalized for browser compatibility
```

## 三、已尝试方案

| # | 方案 | 结果 |
|---|---|---|
| 1 | `openPencil()` Vite 插件（官方推荐，`@open-pencil/core/node/vite`） | 提供 WASM/字体资源，不处理 Node 内置模块 polyfill |
| 2 | `vite-plugin-node-polyfills` | 引发 `node-stdlib-browser` 路径解析链断裂（`empty.js/promises` ENOENT） |
| 3 | 逐个补充 ajv/fast-deep-equal/fast-uri/json-schema-traverse/require-from-string | 依赖树太深，每补一个又暴露下一个缺失 |
| 4 | 移除 `@open-pencil/core` 主入口、只使用 `@open-pencil/vue` 子导出 | Vue SDK 的 peerDependency 强制引入 core → 无法绕过 |

## 四、可行性判断

| 路径 | 可行性 | 说明 |
|---|---|---|
| 浏览器内嵌 OpenPencil SDK（Batch B 原方案） | **v0.18.0 不可行** | 需 OpenPencil 团队提供浏览器兼容构建（tree-shake Node 依赖） |
| `.pen` 文件交换（CLI headless 生成 → OpenPencil 桌面/在线打开） | **可行** | CLI `eval`/`documents create` 已验证可独立运行（不依赖浏览器） |
| 替代画布库（excalidraw/tldraw/Konva） | **可行** | 浏览器原生，无 Node.js 依赖；但放弃 OpenPencil 生态 |

## 五、建议（按优先级）

1. **向 OpenPencil 提交 issue**：请求提供浏览器兼容构建（tree-shake Node.js 依赖或提供 `@open-pencil/core/browser` 导出），链接：https://github.com/web-infra-dev/midscene/issues
2. **短期方案：.pen 文件交换**——GameLamma 后端/脚本生成 .pen（元素→矩形/文字节点），用户在 OpenPencil 桌面/在线版打开编辑，导出回传
3. **中期方案：替代画布库 POC**——用 excalidraw 或 tldraw 实现「截图锁定背景 + 元素标注矩形 + 图层列表 + 属性面板」功能等价画布（浏览器原生无兼容问题）
4. **长期方案**：等 OpenPencil 提供浏览器构建后回归

## 六、已保留的可用成果

| 组件 | 状态 |
| --- | --- |
| Vue 子应用骨架（Vite+Vue3） | ✓ 构建通过（不含 @open-pencil/core 时） |
| postMessage bridge 协议 | ✓ 设计完成 |
| Batch A.1 画布坐标系修复 | ✓ 数值验收通过 |
| Batch A.2 图片尺寸契约修复 | ✓ 审计 JSON 已入库 |
| `@open-pencil/cli` headless | ✓ 已全局安装可用 |

## 七、结论

OpenPencil Core v0.18.0 的 Node.js 依赖架构使**浏览器内嵌编辑器（Batch B 原方案）在当前版本不可行**。建议改用 **CLI 生成 .pen 文件**（headless 已验证可行）作为短期方案，同时向 OpenPencil 团队反馈浏览器兼容需求作为长期方案。
