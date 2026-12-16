# 采集主流程（Capture Flow）

五阶段执行。每阶段有明确的进入条件、动作与完成标准。
全程用 **ego-browser CLI** 驱动游戏（`ego-browser skill` 先读用法指南；
脚本写 UTF-8 .mjs 文件后 `ego-browser nodejs -e "await import('file:///...')"` 执行；
一个采集目标一个 TaskSpace，跨轮复用 page，结束 `finish()`），不引入外部自动化框架。

观测优先级：语义界面用 `page.snapshot()`（refs + locators），视觉确认与
坐标操作用 `page.screenshot()` + `page.mouse`；游戏多为 canvas/无语义 DOM，
准备好用鼠标坐标 + 截图循环工作。

## 阶段 0 · 准备

**进入条件**：拿到游戏入口（本地目录或 URL）与游戏 ID。

动作：
1. 本地构建：在游戏目录起静态服务器（如 `npx serve -p <port>` 或
   `python -m http.server`），记录 URL。单文件 HTML 也可直接 `file://` 打开
   （注意部分游戏依赖 http 协议的 fetch，优先起服务器）。
2. 建立 `game-research/<game-id>/` 目录骨架：
   ```
   game-research/<game-id>/
   ├── game.md
   ├── manifest.json
   ├── screens/
   │   ├── screens.md
   │   ├── screens.json
   │   └── img/
   ├── flows/
   │   └── flows.md
   ├── design/
   │   └── design.md
   └── evidence/
       └── actions.jsonl
   ```
3. 写入 `game.md` 初稿：游戏名、来源 URL/路径、采集日期、用途声明
   （含他人游戏截图时注明"仅限内部参考"）。
4. `manifest.json` 初稿：`{ "gameId", "source", "capturedAt", "tool": "pi-browser",
   "screens": [], "flows": [], "unexplored": [] }`。

**完成标准**：目录骨架就绪，浏览器能打开游戏并看到首屏。

## 阶段 1 · 探索与采集

**进入条件**：阶段 0 完成。

动作（Agent 驱动，非脚本盲跑）：
1. `page.snapshot()` 读取首屏结构与可交互元素，识别界面类型
   （首页 / 设置 / 玩法 / 结算 / 商店 / 引导……）。
2. `page.screenshot({ path })` 截取当前界面 → 存
   `screens/img/SCR-<序号>-<slug>.png`（slug 用 kebab-case 英文短名）。
3. **判重**：与 screens.json 已有条目比对（界面类型 + 关键元素集合 +
   DOM 特征）。同界面不同触发只保留首次截图，差异记入 flows 的触发条件。
   需要字节级核对时调用 `scripts/dedup.mjs`。
4. 记录当前界面到 evidence：`actions.jsonl` 追加一行
   `{ "ts", "action", "target", "resultScreen" }`。
5. 从 snapshot 中挑选**未探索的交互入口**（按钮/链接/标签页），逐个点击，
   递归执行 1~4。每个入口点击前后各截一张（触发前状态 + 到达状态）。
6. 探索深度控制：主流程优先；同一界面类型出现 3 次以上时只采代表性样本
   （如关卡 1 / 中段关 / 特殊机制关），标记采样策略。

**边界处理**：
- 需要长时游玩才能到达的状态 → 截当前进度，标记 `unexplored`。
- 需要付费/登录/随机才能到达 → 标记 `unexplored` 并注明原因。
- 弹窗/浮层算独立 Screen（覆盖层状态），在 screens.md 标注 `overlayOf`。

**完成标准**：主要界面类型均已采集，剩余未达界面已列入 unexplored。

## 阶段 2 · 界面分析

**进入条件**：截图采集完成。

动作（对每个 Screen）：
1. 读截图（视觉分析）+ 读对应 snapshot 的 DOM 信息，提取：
   - UI 元素清单：按钮 / 文本 / 进度条 / 弹窗 / 输入区 / 广告位……
   - 配色：主色 / 强调色 / 背景色（HEX）
   - 布局结构：区域划分（顶栏 / 主区 / 底栏 / 浮层）
2. 写入 `screens/screens.json`（数组，每项一个 Screen，格式见
   data-standards.md 的 Screen 格式）。
3. 写入 `screens/screens.md`：人读版逐屏笔记（每屏：用途、元素、配色、
   与其他界面的关系、采样说明）。

**完成标准**：screens.json 与截图一一对应，无缺 screenshot 字段的条目。

## 阶段 3 · 流程提取

**进入条件**：阶段 2 完成。

动作：
1. 按 evidence 的操作序列还原**状态转换图**：每个转换必须包含
   `trigger`（触发条件，如 `click_play` / `level_complete` / `timer_zero`）
   与 `target`（目标 Screen ID）。
2. 按 flows.md 模板写 `flows/flows.md`：每个 Flow 一节
   （名称、进入条件、Screen 序列图、分支说明）。
3. 转换关系同步回 screens.json 的 `transitions` 字段。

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
   采集统计（Screen/Flow 数量）、unexplored 清单、采样策略说明、
   资料包路径。

**完成标准**：validate.mjs 全部通过，报告输出给用户。

## 全局注意

- 游戏内广告（如 AdSense）界面截图一律跳过，在 screens.md 注明。
- 采集过程不要修改游戏文件本体。
- 所有产物写入 `game-research/` 目录，禁止散落到仓库其他位置。
