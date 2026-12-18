# design-notes · 珊瑚修复站（Group C 实验任务）

> 五个界面的高保真 UI 设计与可交互原型。先研究（Research Package，validate-research PASS）、
> 后设计（Design Package，validate-design PASS），全部产物在本目录内自足。

## 设计思路（简述）

**世界观与美术**：玩家是「礁守」，界面气质是「安静的水下观察站」——冷调深海墨青做底，
暖色（珊瑚余烬橙）只给「生命与行动」：CTA、当前工具、结算回彩。核心视觉隐喻是
**白化 → 回彩**（珊瑚从灰白剪影到珊瑚色），它同时承担教学演示、结算仪式和长线目标的表达。
形状语言是有机大圆角 + pill + 圆头环（与参考游戏的像素直角/平面卡片反向差异化）。

**研究到设计的转化**（详见 research/patterns.md 的 P1~P11 与 TRACEABILITY 的 28 条决策）：
- 采纳的骨架：世界画布为场景本体、HUD 挂边角带（P2/P11）；常驻统计 HUD=状态投影（P3）；
  恢复路径常驻——「上浮补给」永远可达（P4）；圆点轨道进度（P7）；触控词汇 click/drag/hold
  映射为清理/移植/喂育（P10）。
- 修改采用的：教学从「5 步不可跳过」改为「3 步可跳过 + 关键词气泡」（P5，碎片时间约束）；
  锁定卡补上 antpixelpuzzle 缺失的解锁条件行 + toast（P6，正对 PAT-008 反例）；
  氧气分段条是知识库没有的资源形态，按 P3 的骨架原创扩展（研究盲区已声明）。
- invention 主导的：结算「区块复苏」仪式（白化→回彩 + 徽章 + 气泡迸发 + 轨道点亮 + 解锁
  预告内置主按钮）——知识库对结算零覆盖，需求要求仪式感；并从 plop 的「自动切换跳过玩具」
  反例得出约束：完成后必须让玩家自选去向。

**交互与状态**：UI 只读游戏状态快照，修改经唯一命令入口（cmd*）；暂停/上浮确认/结算都是
一等 overlay（蒙层冻结下层输入）；误操作可纠正（重复清理给出轻提示不惩罚）。

**工程实现**：prototype/index.html 单文件原型（无构建、双击可开），screens/ 五个独立文件
与原型同源生成（保证视觉与交互零漂移）；previews/ 的 L1/L2 截图全部来自 ego-browser
真实渲染，并用像素探针做了可量化验证（见 VALIDATION_REPORT）。

## 交付物清单

```
exports/group-c/
├── GAME_BRIEF.md            输入需求快照
├── research/                Research Package（games/patterns/3×screens/boards，校验 PASS）
├── ART_DIRECTION.md         原创美术方向（含与参考样本不同族对照检查）
├── UI_ARCHITECTURE.md       界面结构/导航/HUD 四层分层声明/状态机
├── SCREEN_LIST.md           五屏 + 状态矩阵（含未实现标记）
├── SCREEN_DESIGN.md         逐屏布局（相对坐标 bounds）与状态规格
├── COMPONENT_SPEC.md        11 个可复用组件规格
├── INTERACTION_SPEC.md      输入归属表/pointer 生命周期/穿透规则/帧预算声明
├── DESIGN_TOKENS.json       机器可读设计变量（20 色 + 圆角/间距/字阶/动效）
├── TRACEABILITY.json        28 条决策全量追溯（无孤儿）
├── VALIDATION_REPORT.md     Runtime Validation Loop 两轮记录（3 findings 均闭环）
├── prototype/index.html     L3 可交互原型（串联五屏，状态可模拟，双击即开）
├── screens/                 01-home / 02-level-select / 03-gameplay / 04-tutorial / 05-result
├── previews/                L1 灰阶 ×5 + L2 高保真 ×5 + 验证态 ×2（真实渲染截图）
└── design-notes.md          本文件
```

## 演示路径

打开 `prototype/index.html`：主界面 → 「区块地图」看四态卡片（点锁定卡有 toast）→
点「鹿角台地」进任务（首次自动进 3 步教学，可跳过）→ 清理（点海藻）/ 移植（切工具后拖
珊瑚苗到虚线礁位）/ 喂育（切工具后长按珊瑚）→ 健康度满自动进结算 → 「下一区块」续关。
暂停（左上）与氧气警告（操作消耗氧气至 <25% 有红晕脉冲）为验证态。

## 假设与待确认（显式标记）

- assumption：单指操作（多点触控忽略第二指）——基于 H5 休闲单手场景，未做用户验证。
- open-question：已完成区块是否允许重玩（当前禁用，若开放需设计重玩奖励差异化）。
- needs-confirm：激活工具钮 ember 光底强度（VALIDATION_REPORT Finding-3，tokens 0.12 偏温和）。
- unverified：真实移动设备帧率未测量（原型在桌面 Chromium 验证；INTERACTION_SPEC 已声明
  60fps 目标与合成器友好约束，实机测量列入开发期待办）。

## 实验统计（任务要求）

- **MCP 调用次数：51 次**（15 工具中的 11 个：list_games×1、get_game×3、list_game_screens×3、
  get_screen×9、get_flow×3、list_flows×1、list_patterns×2、get_pattern×12、list_ui_elements×1、
  list_boards×1、get_screen_asset×11；含 4 次入参格式试错与 4 次「服务端成功但本地过滤脚本
  崩溃」后的重发，均如实计入）。
- **知识库实读截图：11 张**（get_screen_asset 取回真实 PNG 后做程序化像素分析：主色聚类 +
  3×3 分区均色；另做状态对像素 diff×3——ant 0.2% 洞口局部、crispy 13.5% 主体形变、
  plop 40.3% 全屏 UI 隐藏）。方法说明：本会话模型无图像视觉通道，故「实读」以真实截图
  落盘 + 像素级程序分析实现，观察/推断标注遵循 evidence-rules（未依赖 JSON 转述）。
- **总耗时估计：约 2.5~3 小时等效工时**（研究含截图分析约 1h；设计文档约 0.7h；
  原型实现约 0.6h；截图/验证/修正闭环约 0.5h；报告与校验约 0.2h）。
