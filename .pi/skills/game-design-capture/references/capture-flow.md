# 采集主流程（Capture Flow）

五阶段执行。每阶段有明确的进入条件、动作与完成标准。
全程用 **ego-browser CLI** 驱动游戏（`ego-browser skill` 先读用法指南；
脚本写 UTF-8 .mjs 文件后 `ego-browser nodejs -e "await import('file:///...')"` 执行；
一个采集目标一个 TaskSpace，跨轮复用 page，结束 `finish()`），不引入外部自动化框架。

观测优先级：语义界面用 `page.snapshot()`（refs + locators），视觉确认与
坐标操作用 `page.screenshot()` + `page.mouse`；游戏多为 canvas/无语义 DOM，
准备好用鼠标坐标 + 截图循环工作。探索模式的选择与规则见
`exploration-rules.md`（DOM 模式 / Canvas 模式），截图质量要求见
`capture-profile.md`。

**核心纪律：采集小闭环。** 每采集一个界面立即完成五件事，不批量补写：

1. 观察当前游戏状态（截图 + snapshot）。
2. 判断是否为新 Screen（查已持久化的 screens.json 与 exploration.json）。
3. 保存截图与基础 Screen 记录（立即更新 screens.json）。
4. 追加操作及转换证据（actions.jsonl）。
5. 更新探索进度（exploration.json 的 entry 状态）。

这样上下文压缩或任务中断后，屏幕上的截图永远有对应的 Screen 数据，
已探索与待探索的入口都有记录，恢复采集不重复不遗漏。

## 阶段 0 · 准备

**进入条件**：拿到游戏入口（本地目录或 URL）与游戏 ID。

动作：
1. 本地构建：在游戏目录起静态服务器（如 `npx serve -p <port>` 或
   `python -m http.server`），记录 URL。单文件 HTML 也可直接 `file://` 打开
   （注意部分游戏依赖 http 协议的 fetch，优先起服务器）。
2. **方向判定（强制，禁止直接用默认视口截图）**——按 `capture-profile.md` 确定采集环境：
   a. 先以**手机竖屏视口 390×844（dpr 2, mobile）**加载游戏并 reload 一次（CDP
      `Emulation.setDeviceMetricsOverride` 会被 reload 重置，须先 reload 再设置）。
   b. 检测响应式布局：`document.documentElement.scrollWidth <= innerWidth`（无横向溢出）
      且核心交互元素落在视口内 → 有移动竖屏布局 → **竖屏采集**。
   c. 有横向溢出/核心元素不可达 → 改测桌面横屏（844×390 或默认视口）确认可用 →
      **横屏采集**，并在 manifest 记录 `"viewportDecision": "desktop-only"`。
   d. 判定结果与依据（断点命中情况/溢出检测结果）写入 manifest
      `environment.viewportDecision`，禁止不作判定直接截图。
   e. 判定完成后视口与 DPR 冻结，全程不再更改。
3. 建立 `game-research/<game-id>/` 目录骨架：
   ```
   game-research/<game-id>/
   ├── game.md
   ├── manifest.json
   ├── exploration.json
   ├── screens/
   │   ├── screens.md
   │   ├── screens.json
   │   └── img/
   ├── flows/
   │   ├── flows.md
   │   └── flows.json
   ├── design/
   │   └── design.md
   └── evidence/
       ├── actions.jsonl
       └── snapshots/
   ```
4. 写入 `game.md` 初稿：游戏名、来源 URL/路径、采集日期、用途声明
   （含他人游戏截图时注明"仅限内部参考"）。
5. `manifest.json` 初稿：`{ "gameId", "source", "capturedAt", "tool":
   "ego-browser", "environment", "screens": [], "flows": [], "unexplored": [] }`；
   `exploration.json` 初稿：`{ "entryScreen": null, "entries": [], "metrics": {} }`。

**完成标准**：目录骨架就绪，浏览器能打开游戏并看到首屏。

## 阶段 1 · 探索与采集（小闭环循环）

**进入条件**：阶段 0 完成。

动作（Agent 驱动，按 exploration-rules.md 的 DOM/Canvas 模式执行）：
1. 观测当前界面：DOM 模式用 `page.snapshot()`，Canvas 模式用
   `page.screenshot()` + 视觉识别。
2. 判重：按 exploration-rules.md 的判重规则表三分——不新增 / state 变体 /
   新增 Screen。判重依据是**已持久化的 screens.json**，不是内存。
3. 新 Screen：截图落盘 → 立即写入 screens.json 条目（基础字段，UI 细节
   阶段 2 补充）→ manifest.screens 追加 → exploration entry 标记 explored。
4. state 变体：截图落盘 → 追加到对应 Screen 的 states 数组。
5. 每次操作追加 actions.jsonl（含 fromScreen / target / coordinate / status）。
6. 操作产生的新入口登记进 exploration.json（状态 `pending`）。
7. 从 exploration.json 取下一个 `pending` 的入口继续，直到没有 pending。

**边界处理**：
- 需要长时游玩才能到达的状态 → 截当前进度，entry 标记 `blocked` 并注明。
- 需要付费/登录/随机才能到达 → 标记 `blocked` 并注明原因。
- 弹窗/浮层算独立 Screen（覆盖层状态），在 screens.json 标注 `overlayOf`。

**完成判定**：见 exploration-rules.md 第四节（三个条件 + 两个覆盖率）。
完成标准不是"没有按钮可点"，而是 exploration.json 中所有 entry 均非 pending
且首屏入口全部处理。

## 阶段 2 · 界面分析（补充细节，不创建 Screen）

**进入条件**：阶段 1 完成（screens.json 已有全部 Screen 的基础记录）。

动作（对每个 Screen）：
1. 读截图（视觉分析）+ 读对应的 DOM snapshot（`evidence/snapshots/`），
   补充：UI 元素清单（含 bounds 相对坐标、style、interaction）、配色 HEX、
   布局结构。
2. 状态变体逐个分析（disabled/warning 等的设计差异）。
3. 更新 `screens/screens.json` 的 elements/colors/states 字段。
4. 写入/更新 `screens/screens.md`：人读版逐屏笔记（用途、元素、配色、
   状态变体、与其他界面的关系、采样说明）。

**完成标准**：screens.json 与截图一一对应，每个 element 有 bounds 与
source 标记。

## 阶段 3 · 流程提取

**进入条件**：阶段 2 完成。

动作：
1. 按 evidence 的操作序列还原**状态转换图**：每个转换必须包含
   `trigger`（触发条件）、`target`（目标 Screen ID）、`verified`、
   `evidence`（引用 ACT 编号）。
2. 写入 `flows/flows.json`（entry / exits / screens / status）。
3. 按 flows.md 模板写 `flows/flows.md`：每个 Flow 一节
   （名称、进入条件、Screen 序列图、分支说明、验证状态）。
4. 转换关系同步回 screens.json 的 `transitions` 字段（含 evidence 引用）。

**完成标准**：从首屏出发，所有已采集 Screen 都能通过某条 Flow 到达；
到不了的 Screen 要么标记 unexplored 入口，要么注明孤岛原因。

## 阶段 4 · 设计提取与校验

**进入条件**：阶段 3 完成。

动作：
1. 汇总全部 Screen 的配色 → `design/design.md` 的设计规范节
   （调色板、字体观察、布局网格、动效观察）。
2. 提炼跨界面复用的设计模式（如"关卡完成的正反馈三连：全屏遮罩 +
   星级 + 音效"）写入 patterns 节。
3. 运行 `node scripts/validate.mjs game-research/<game-id>` 校验资料包。
4. 修复校验问题后，向用户输出收尾报告：
   采集统计（Screen/State/Flow 数量）、探索覆盖率与成功采集率、
   unexplored 清单、采样策略说明、资料包路径。

**完成标准**：validate.mjs 全部通过，报告输出给用户。

## 全局注意

- 游戏内广告（如 AdSense）界面截图一律跳过，在 screens.md 注明。
- 采集过程不要修改游戏文件本体。
- 所有产物写入 `game-research/` 目录，禁止散落到仓库其他位置。
- 中断恢复：TaskSpace 不存在或状态丢失时，从 exploration.json 与
  screens.json 读回进度，跳过已完成 entry，继续采集——不需要重开。
