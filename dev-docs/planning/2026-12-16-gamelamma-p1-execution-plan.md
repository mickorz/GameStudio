# GameLamma P1 详细执行计划（三大独有视图）

- 日期：2026-12-16
- 前置：P0 已完成（tag `gamelamma-p0`，总验收通过）
- 依据：dev-docs/design/2026-12-16-appllama-replica-game-research-portal.md 清单 B5/B6/B7
- 范围：T9 元素标注叠层、T10 流程图视图、T11 设计规范页

---

## 一、目标与验收（一句话）

游戏详情页内可看到：**截图上 hover 出元素标注框**（B5）、**exploration 交互图可视化**（B6）、**design.md 色板卡片可复制 HEX**（B7）。三者均以 `localhost:3000` 实测验收，build 零错误。

## 二、数据支撑（已就位，无需改表）

| 视图 | 数据 | 现状 |
| --- | --- | --- |
| T9 叠层 | `elements` 表 bounds_json `{x,y,width,height}` 归一化 0~1、style_json 色值 | 已入库（29+10 条） |
| T10 流程图 | `screens`（节点）+ `explorations`（边 screen→result，含自环状态循环）+ `flows`（分组） | 已入库（3+3 条 flow） |
| T11 设计规范 | `design_docs.doc_md` 原文 + `palette_json` [{purpose,hex,scenes}] | 已入库（16+8 色） |

**P1 零 schema 变更、零 ingest 变更**——P0 数据层一次到位，这是当初设计 6 表的直接回报。

## 三、任务分解

### T9 元素标注叠层（规模 L）

**做什么**：单屏页（`/games/[gameId]/screens/[screenId]`）从「截图 + 元素表格」升级为「截图 + 标注叠层 + 联动列表」。

**产出**：

```text
src/app/games/[gameId]/screens/[screenId]/page.tsx   改造：保留 SSR 取数，图区换叠层组件
src/components/ScreenOverlay.tsx                      新增（客户端岛屿）：叠层 + 列表联动
```

**交互设计**：
- 叠层：截图容器 `relative`，SVG `absolute` 铺满，每个元素一个 `rect`（bounds 直接乘图宽高，`vector-effect="non-scaling-stroke"` 保证线宽一致）
- 联动：hover 框 ↔ 高亮列表行（共享 `activeId` state，`useState`）；反向 hover 列表行也高亮对应框
- 框样式：默认 `stroke-brand/50`；激活 `stroke-brand` 实线 + 半透明填充 `fill-brand/15`
- 元素有 textColor 时，激活框边色跟随该色（style_json 里取）
- 无 bounds 的元素只在列表出现，不画框（表格兜底）
- 点击框/行：弹出该元素详情浮层（type/name/position/style），再点击关闭

**验收**：
1. antpixelpuzzle SCR-001（29 元素）叠层框全部渲染，位置与截图内容对应（目测 3 个以上元素）
2. hover 框高亮列表行、hover 行高亮框，双向联动
3. 构建通过，交互无控制台报错（浏览器实测）

### T10 流程图视图（规模 L）

**做什么**：新增 `/games/[gameId]/flows` 页面，exploration 交互图 SVG 可视化；详情页「交互探索记录」表格区加跳转入口。

**产出**：

```text
src/app/games/[gameId]/flows/page.tsx                新增（SSR 取数 + 传参）
src/components/FlowGraph.tsx                         新增（客户端岛屿）：SVG 有向图
src/lib/layout.ts                                    新增：纯函数布局算法（节点摆位）
```

**布局算法（自写，不引图库）**：
- 层次布局：以 flow 的 entry 屏为根，按探索边 BFS 分层；同层水平排列
- 边：三次贝塞尔曲线，箭头 marker；自环（screen→screen 状态循环）画节点右侧回环小弧
- 边标注：触发元素名（超长截断 12 字符 + 省略号）；skipped 边虚线灰色
- 节点：圆角矩形 = 屏幕名 + screen_id；点击跳 `/games/<id>/screens/<sid>`
- 单 flow 多入口或断链时按连通分量依次排布；视图提供 flow 标签切换（复用 TagNav）
- 画布固定 viewBox 自适应缩放，超宽出横向滚动

**验收**：
1. antpixelpuzzle FLOW-001（SCR-001→SCR-002→返回）：3 节点 2 条正向边 + 1 条返回边渲染正确
2. SCR-001→SCR-001 自环（ENT-003 disabled 按钮、ACT-002 状态循环）显示为回环弧线
3. 节点点击跳对应单屏页；crispy-squishy-3d（10 条探索记录）同样渲染
4. 构建通过

### T11 设计规范页（规模 S）

**做什么**：新增 `/games/[gameId]/design` 页；详情页指标卡下方加入口按钮。

**产出**：

```text
src/app/games/[gameId]/design/page.tsx               新增（SSR）
src/components/PaletteCard.tsx                       新增（客户端岛屿）：色板卡片 + 复制按钮
```

**页面结构**：
1. 色板区：`palette_json` 渲染色卡网格（色块 + purpose + hex + scenes），点击色块 `navigator.clipboard.writeText(hex)`，按钮反馈「已复制」2 秒
2. design.md 原文渲染（marked，复用 T7 详情页的 prose 样式）
3. 顶部返回详情页链接

**验收**：
1. 两包 design 页色卡数量与 palette_json 长度一致（16 / 8）
2. 点击色块 HEX 进入剪贴板（浏览器实测）
3. design.md 表格/标题渲染正常

## 四、依赖关系

```mermaid
flowchart TD
    P0[P0 骨架已完成] --> T9[T9 元素标注叠层]
    P0 --> T10[T10 流程图视图]
    P0 --> T11[T11 设计规范页]
    T9 --> T10R[T10 详情页加跳转入口]
    T11E[T11 详情页加入口] --> T11
    T9 --> P1D[P1 完成打 tag gamelamma-p1]
    T10 --> P1D
    T11 --> P1D
```

三个任务互不依赖，可并行推进；串行执行时建议顺序 T11（最小）→ T9 → T10（最大），先易后难。共享改动只有详情页两处入口（各一行 Link）。

## 五、风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| bounds 标注与截图内容错位 | 叠层不可信 | 截图与采集同 viewport（manifest.environment），坐标同源；验收时人工目测 3 个元素；错位包进 P1 报告并回查采集 skill |
| 布局算法边交叉过多 | 图不可读 | BFS 分层 + 同层排序减少交叉；自环/双向边特殊绘制；不做力导向（YAGNI，两包规模小） |
| styled-jsx/客户端组件水合问题 | 交互失效 | 岛屿组件只收纯数据 props（JSON 可序列化），不带函数；`"use client"` 仅加在交互组件 |
| clipboard API 非安全上下文不可用 | 复制失败 | 仅 http://localhost 与 https 下可用（服务器部署自带 https）；失败时降级显示 hex 文本选中 |
| SVG 文本超长溢出节点框 | 版面破 | 文本截断函数 + 节点宽度按最长文本预估 |

## 六、提交策略与进度记录

- 顺序 T11 → T9 → T10，每任务一个 commit（`feat(gamelamma): T9 元素标注叠层…`），完成即 push
- **每阶段提交前必跑样式对齐检查**：`node --experimental-strip-types scripts/style-align-check.mts`（2026-12-16 评审要求新增；基线自 appllama 归档反解冻结，MISS 项须修复或在脚本 WAIVERS 登记豁免理由）
- 进度同步更新 `dev-docs/progress/执行进度.md`（P1 状态行 + 任务行）
- P1 全部完成：打 tag `gamelamma-p1`，成稿 `dev-docs/progress-result/P1-执行报告.md`
- 方案级变更回填设计文档

## 七、引用

- 设计依据：dev-docs/design/2026-12-16-appllama-replica-game-research-portal.md（清单 B5/B6/B7）
- P0 计划与验收：dev-docs/planning/2026-12-16-gamelamma-execution-plan.md、dev-docs/progress-result/P0-执行报告.md
- 数据契约：game-research/*/screens/screens.json（elements.bounds 归一化坐标）、exploration.json（交互边）
- React 岛屿模式：Next.js App Router Client Components 文档 https://nextjs.org/docs/app/building-your-application/rendering/client-components
- SVG marker 与贝塞尔：MDN SVG 文档 https://developer.mozilla.org/docs/Web/SVG
