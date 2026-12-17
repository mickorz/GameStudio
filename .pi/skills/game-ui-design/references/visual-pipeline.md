# 视觉管线（Visual Pipeline）与 Runtime Validation Loop

## 三层交付

| 层 | 产物 | 要求 | 工具 |
| --- | --- | --- | --- |
| L1 结构线框 | `previews/L1-<screen>.png` | 信息层级、布局分区、灰阶 | HTML/CSS 灰阶稿 → 截图 |
| L2 高保真设计稿 | `previews/<screen>.png` | 原创美术完整表达（= ART_DIRECTION 落地） | 同一 HTML 套用 tokens → 截图 |
| L3 交互原型 | `prototype/index.html` | 可点击/可切状态/可走流程 | 单文件 HTML+CSS+JS（无构建） |

实现策略：**HTML/CSS/TS**；游戏场景用原创占位资产（CSS 形状/渐变/SVG）与模拟状态
数据；状态切换用 JS 状态机驱动 DOM（不实现完整游戏核心玩法——当前验证的是
UI 设计生产能力）。

## Runtime Validation Loop（每轮五步，至少完整一轮）

1. **渲染**：浏览器打开 `prototype/index.html`（或 L2 稿）
2. **截图**：整屏 + 关键状态各一张，存 `VALIDATION_REPORT` 引用的路径
3. **对照检查**（逐项，不留「看起来还行」）：
   - ART_DIRECTION：配色/材质/形状语言是否与声明一致
   - DESIGN_TOKENS：原型实际取值与 tokens 文件逐键一致
   - SCREEN_DESIGN：布局、层级、bounds、状态覆盖
   - Fidelity Laws：分层声明/输入归属/反馈同步/适配
   - Anti-Slop：有无 AI 默认样式混入
4. **登记 finding**：每条问题记入 VALIDATION_REPORT（位置/预期/实际/严重度）
5. **修正 → 复验**：改原型或改文档（保持一致），复验同一检查清单

## 停止条件

- 全部检查项通过且无未处理 finding → 该轮闭环
- 有 finding 未处理 → 不得宣称完成
- 修正引入新问题 → 重新走第 3 步
