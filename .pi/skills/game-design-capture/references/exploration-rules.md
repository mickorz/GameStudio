# 探索规则（Exploration Rules）

定义 Agent 如何判断"该点哪里"、界面变化的取舍、以及"什么时候算采完了"。
分 DOM 与 Canvas 两种探索模式；入口状态机与覆盖率指标见 exploration.json。

## 零、API 合规

> **所有浏览器 API 必须以当前 `ego-browser skill` 指南为准。** 不得直接套用
> Playwright API 名称、参数和语义；未经指南确认的方法禁止调用。本文件的
> API 名称已对照 ego-browser v2.2.1 指南核实（waitForLoadState/waitForSelector/
> waitForTimeout/fill/selectOption/click/press/mouse.*/keyboard.* 均在指南中），
> ego-browser 升级后必须重新核对。

## 一、双模式探索

### DOM 模式（有语义界面的页面）

适用：首页、设置、商店、结算、关卡列表等常规 DOM 界面。

流程：
1. `page.snapshot()` 读取语义树，收集可交互元素（按钮/链接/标签页/输入）。
2. 每个可交互元素登记为 exploration entry（状态 `pending`）。
3. 逐个操作：`click` / `fill` / `selectOption`，用 `loc=` 或 refs 定位。
4. 操作后 `waitForLoadState()` 或 `waitForSelector()` 等稳定，再截图与 snapshot。
5. 结果回写 entry（`explored` + result）或 `failed`。

### Canvas 模式（Canvas/WebGL 游戏）

适用：核心玩法画面。snapshot 通常只能看到一个 Canvas 节点，**没有语义**。

流程：
1. `page.screenshot({ path })` 获取当前画面，用视觉分析（读图）识别：
   可点击区域、HUD 元素、状态指示（生命/进度/倒计时）。
2. 操作类型按游戏交互选择（API 以 `ego-browser skill` 当前指南为准）：
   - 点击：`page.mouse.click(x, y, { label })`
   - 拖拽/滑动：`mouse.move` + `mouse.down` + `mouse.up` 序列
   - 长按：`mouse.down` → `waitForTimeout` → `mouse.up`
   - 键盘：`keyboard.press` / `keyboard.type`
3. 操作后截图对比，判定画面是否进入新状态。
4. 坐标来自截图的相对位置换算：`cssX = relX * viewportWidth`。

注意：canvas 内坐标需要考虑 CSS 缩放（canvas 像素 ≠ CSS 像素时用
`canvas.getBoundingClientRect()` 换算，可在 `page.evaluate()` 里读取）。

## 二、界面变化取舍（判重规则）

| 界面变化 | 处理方式 |
| --- | --- |
| 分数/计数变化 | 不新增截图 |
| 普通关卡内容变化 | 代表性采样（首关/中段/特殊关各一） |
| 按钮禁用/道具耗尽/濒危警告 | 保存为 Screen 的 state 变体 |
| 出现特殊玩法机制 | 保存为 state 变体 |
| 弹出功能弹窗（设置/商店/确认框） | 新增 Screen（`overlayOf` 指向底层） |
| 页面结构改变（导航/布局变化） | 新增 Screen |
| 纯动画帧变化 | 不新增截图 |

原则：**有设计参考价值的状态变化保留，无信息量的时序变化丢弃**。

## 三、入口状态机（exploration.json）

每个已发现的可交互入口登记一条 entry：

| 状态 | 含义 |
| --- | --- |
| `pending` | 已发现，尚未探索 |
| `explored` | 已操作，结果已采集（`result` 记录到达的 Screen） |
| `blocked` | 因条件限制无法到达（需登录/付费/随机），必填 `reason` |
| `skipped` | 按采集范围主动跳过，必填 `reason` |
| `failed` | 操作失败，待检查 |

操作产生新入口时立即追加；状态变化立即更新。**中断恢复的依据就是本文件**。

## 四、完成判定

阶段 1 的退出条件不是"没有按钮可点"，而是同时满足：

1. 所有 entry 均非 `pending`（每个已发现入口都有结论）。
2. `entryScreen`（首屏）的全部入口已处理。
3. 当前屏幕快照中不再出现未登记的可交互元素。

两个覆盖率（只能衡量已发现入口，不能证明隐藏界面已穷尽）：

```text
探索覆盖率 = (explored + blocked + skipped) / 总入口数
成功采集率 = explored / 总入口数
```

写入 manifest 的 unexplored 数组的条目 = `blocked` 与 `failed` 的 entry 汇总。
