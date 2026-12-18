# patterns.md · 跨游戏综合（→ coral-restoration 适用性）

> 三级标注纪律：观察（截图/DOM 可证）/ 推断（句尾标）/ 未验证（标原因）。
> 泛化置信度按「确认支持的独立游戏数」：≥3 游戏=high；2 游戏=medium；1 游戏=low。
> 适用性结论 = Design Skill 默认方向；推翻需写明理由。

## P1 · Home 的两种形态：入口聚合 vs 主屏即玩法

- 观察：antpixelpuzzle Home 承担品牌 + 双入口（每日一关全宽条 + 选关网格）（`antpixelpuzzle/SCR-001/ELM-003`、`antpixelpuzzle/SCR-001/ELM-004`）；crispy 主面板为「全屏场景打底 + 三模式竖排大按钮 + 底部主题列表」（`crispy-squishy-3d/SCR-001/ELM-002`、`crispy-squishy-3d/SCR-001/ELM-005`）；plop 无传统 Home，主屏即玩法（`plop-toys/SCR-001/ELM-001`）。三款均为「一个大主操作 + 少量次入口」的层级（观察）。
- 解读：休闲游戏 Home 的职责由进度结构决定：有关卡进度 → Home 聚合入口 + 选关一体；无进度 → 主屏即玩法（推断）。
- 适用性：**修改采用**——本作有 10+ 区块进度结构，选关独立成屏（界面 2），Home 只保留品牌呈现 + 主入口（开始/继续）+ 长线目标摘要；主按钮 80% 宽、次入口挂边角的层级骨架沿用（`crispy-squishy-3d/SCR-001/ELM-002` 的 0.8×0.09 大按钮量级）。
- 泛化置信度：medium（3 游戏 3 种形态，共性仅「层级」本身）。

## P2 · 世界画布为场景本体，HUD 挂边角带

- 观察：world_canvas 家族 7 实例 × 3 游戏（list_ui_elements 统计）；ant 画布居中 44.6% 宽、顶部工具条 0.037 高、底部 HUD 0.153 高（`antpixelpuzzle/SCR-002/ELM-001`、`antpixelpuzzle/SCR-002/ELM-002`、`antpixelpuzzle/SCR-002/ELM-003`）；crispy 全屏 webgl 场景、UI 挂四角（`crispy-squishy-3d/SCR-002/ELM-001`、`crispy-squishy-3d/SCR-002/ELM-003`）；plop Stage 87.5vw 中带 + 底部托盘（`plop-toys/SCR-001/ELM-001`、`plop-toys/SCR-001/ELM-002`）（观察）。
- 解读：三款都把画面中心让给世界，UI 收缩为边角悬浮带；HUD 与场景层显式分离（dom_overlay vs canvas2d/webgl_scene）（观察）。
- 适用性：**采用**——水下场景 canvas 占满或居中，HUD 收缩为顶部状态带 + 底部工具带，中心留给珊瑚操作区。
- 泛化置信度：high（3 游戏一致）。

## P3 · 常驻统计 HUD 即状态投影

- 观察：crispy 玩法屏常驻四项实时数值（脆壳破损% / 塑性形变% / 脱壳片 / 咔嚓次数），随交互即时变化（crispy-squishy-3d/PAT-001，`crispy-squishy-3d/SCR-002`）；ant 的 HUD 数字盒子直接是操作对象（点击出动蚂蚁）（`antpixelpuzzle/SCR-002/ELM-003`）（观察）。「数值与操作同帧刷新」为推断（离散截图无法证明同帧）。
- 解读：数值面板既是玩法反馈也是状态权威来源——UI 是游戏状态的函数而非独立动画（观察 + 推断）。
- 适用性：**修改采用**——氧气/工具耐久为本作新增资源语义，知识库无倒计时类先例（盲区）：氧气用可见余量条（分段刻度），健康度用区块级进度（复用 P7 圆点轨道骨架），数值跳动与状态同步。
- 泛化置信度：medium（2 游戏：crispy 数值面板、ant 可操作 HUD）。

## P4 · 破坏—恢复成对，恢复路径常驻

- 观察：crispy 工具栏常驻「探回复原（青色）」与「新脆壳」按钮，恢复操作始终可达（crispy-squishy-3d/PAT-007，`crispy-squishy-3d/SCR-002/ELM-003` 所在工具栏）（观察）。
- 解读：允许破坏/消耗的同时保证恢复路径永远可见，避免不可逆挫败（观察）。
- 适用性：**采用**——氧气耗尽/操作失误不允许死局：常驻「上浮补给」路径 + 工具切换随时可换；失误可纠正（BRIEF 体验目标）。
- 泛化置信度：low（1 游戏；但与本作需求强共鸣）。

## P5 · 教学两极：强制弹窗序列 vs 自解释控件，首任务取中间态

- 观察：ant 新机制教学为固定结构 5 步强制弹窗（NEW MECHANIC eyebrow + 标题 + 图示 + 唯一确认钮），唯一出口防跳过（`antpixelpuzzle/SCR-004/ELM-001`；antpixelpuzzle/PAT-004）；同时玩法屏首入有引导气泡：橙色高亮关键词 + 指向箭头（antpixelpuzzle/PAT-006，证据 `antpixelpuzzle/SCR-002/ELM-003`）；plop 则无显式教学，托盘图标承担模式选择与教学双重职责（plop-toys/PAT-002，`plop-toys/SCR-001/ELM-002`）（观察）。
- 解读：机制越复杂越靠强制序列，机制越简单越靠空间自解释；两者可按任务阶段混用（推断）。
- 适用性：**修改采用**——首个任务用 3 步强制序列（每步一图一按钮，结构同 PAT-004）覆盖「清理→移植→喂育」三操作，之后降级为关键词高亮气泡（PAT-006 骨架）；加「跳过教学」出口（休闲用户 3~5 分钟碎片时间，强制 5 步偏重——本作改动）。
- 泛化置信度：medium（2 游戏两极，无第三方样本）。

## P6 · 锁定卡必须带解锁路径（反例驱动）

- 观察（反例）：ant LOCKED 关卡卡 disabled 压暗，无任何点击引导、无解锁条件说明（antpixelpuzzle/PAT-008，`antpixelpuzzle/SCR-001/ELM-005`）；对照（正例）：plop 托盘以图标呈现全部玩法、未解锁项可预期（plop-toys/PAT-002，`plop-toys/SCR-001/ELM-002`）（观察）。
- 解读：禁用态缺失解锁路径说明是转化引导缺口；锁定不是终点而是目标预告（观察）。
- 适用性：**修改采用**——本作锁定区块卡附「解锁条件 + 当前进度」（如「修复等级 2 解锁 · 当前 1.4」），点击给出 toast 指引而非无声。
- 泛化置信度：medium（1 正例 + 1 反例覆盖两端）。

## P7 · 进度表达：星/数字 + 圆点轨道 + 环形隐喻

- 观察：plop 左下进度指示 = 星 + 数字 + 圆点轨道（`plop-toys/SCR-001/ELM-004`）；升级为「8 瓣一圈」环计数（plop-toys/FLOW-002，同屏内完成，ACT-003）；ant 选关卡自带编号（NO.01）与 2 列网格顺序即进度（`antpixelpuzzle/SCR-001/ELM-004`）（观察）。
- 解读：长线进度用「可数的小单元循环」表达（8 瓣=1 环；区块=1 章），比百分比更有收集感（推断）。
- 适用性：**采用**——区块健康度用环形/分段进度，章节进度用圆点轨道 + 区块计数（ reef 12 区块），完成一个区块 = 填满一格轨道。
- 泛化置信度：medium（2 游戏）。

## P8 · 完成事件仪式感

- 观察：知识库**无直接证据**——ant 结算界面未采集（`antpixelpuzzle` unexplored「关卡完成/失败结算界面」）；plop Garden 终局未采集（`plop-toys` unexplored）。plop-toys/PAT-004 名称「终局仪式感」但 observation 正文是「专注模式隐藏 UI」，数据错位（观察到的错位本身）；plop 升级仅在左下角进度数字变化 + 自动切换玩具（`plop-toys/SCR-001/ELM-004`，ACT-006），仪式感弱（观察）。
- 解读：知识库样本的完成反馈都偏克制，仪式感是未验证空白（未验证：采集未覆盖，原因见各包 unexplored）。
- 适用性：**invention 主导**——结算与仪式感由 Design Skill 从 requirement（「完成事件需要仪式感」）原创设计；Research 只提供一条旁证约束：升级/完成不宜打断心流（plop 自动切换的教训见 plop-toys/PAT-008 反例方向）。
- 泛化置信度：low（零直接证据）。

## P9 · 暗色沉浸 + 场景氛围打底，配色必须原创

- 观察：ant 暗棕底 #1E140D + amber 主色（`antpixelpuzzle/SCR-001` colors；像素聚类 #221111/#ffeedd）；crispy 全屏 3D 氛围打底 + 黄 CTA（`crispy-squishy-3d/SCR-001/ELM-001`、colors #ffd244）；plop 亮白底 + 珊瑚红点缀（`plop-toys/SCR-001` 像素白 64% + #ff3355）（观察）。
- 解读：三款用「场景氛围打底、UI 轻挂」保证沉浸，但配色是各家的品牌资产——规律可学，色板不可搬（观察）。
- 适用性：**采用骨架 / 拒绝色板**——本作用原创水下色系（深海青绿 + 珊瑚橙强调色，具体见 Design Skill 的 ART_DIRECTION），骨架沿用「氛围打底 + 高对比 CTA」。
- 泛化置信度：high（3 游戏一致：场景打底 + 品牌色各异）。

## P10 · 触控词汇：click / drag / hold 三件套

- 观察：ant inputModes pointer-click/drag（`antpixelpuzzle` manifest）；crispy pointer-click/hold/drag，捏捏主体 hold 挤压（`crispy-squishy-3d/SCR-002/ELM-001` interaction）；plop pointer-click/drag/hold + Meadow drag 刮画（`plop-toys/SCR-003/ELM-001` interaction）（观察）。
- 解读：休闲品类已收敛出三种核心触控词汇，操作类型与语义一一对应（观察）。
- 适用性：**采用**——清理=点按（click，碎片清除）、移植=拖动（drag，从苗床拖到礁位）、喂育=长按（hold，持续喂养）；工具切换即切换当前激活词汇。
- 泛化置信度：high（3 游戏全部落在该词汇集内）。

## P11 · 布局量级：竖屏 390×844，主画布 ≥44% 宽，触控目标 ≥44px 等比

- 观察：ant 画布宽 0.4457、crispy 主体 0.8 宽、plop Stage 0.875 宽；ant 顶部工具条高 0.0366（≈31px）、底部 HUD 高 0.153（观察；三包 viewport 均为 390×844 dpr2）。
- 解读：玩法内容区占屏 44%~87% 视信息密度；工具条压扁挂顶、操作区挂底是稳定量级（观察）。
- 适用性：**采用**——水下场景全宽打底，顶部状态带 ≤12% 高，底部工具带 12%~15% 高，主操作按钮高 ≥0.09（对齐 `crispy-squishy-3d/SCR-001/ELM-002` 的 0.09）。
- 泛化置信度：high（3 游戏同 viewport 一致量级）。

## 正反案例速查

| # | 正例 | 反例 | 教训 |
|---|------|------|------|
| 1 | plop 托盘可预期解锁（plop-toys/PAT-002） | ant LOCKED 无引导（antpixelpuzzle/PAT-008） | 禁用态必须带解锁路径 |
| 2 | ant 教学气泡关键词高亮（antpixelpuzzle/PAT-006） | ant 教学 5 步不可跳过（antpixelpuzzle/PAT-004） | 强引导要限时长/可跳过 |
| 3 | crispy 恢复常驻（crispy-squishy-3d/PAT-007） | plop 自动切换跳过玩具（plop-toys/PAT-008 unexplored 旁证） | 完成切换不要打断/跳过玩家预期 |
