# antpixelpuzzle 逐屏研究笔记

> 采集：竖屏 390×844 dpr2（ego-browser）；verified 包。截图实证方式说明：本会话以
> get_screen_asset 取回真实 PNG 后做程序化像素分析（主色聚类 + 3×3 分区均色 + 状态对像素 diff），
> 非 JSON 转述；无视觉通道，故「画面观感」级描述不如下列量化观察精确。

## SCR-001 · Home / Level Select（type=home）

- 结构观察：单屏同时承担品牌首页与选关。顶部微信扫码卡（`antpixelpuzzle/SCR-001/ELM-001`，横条 65.6% 宽）、中部「每日一关」全宽深色条（`antpixelpuzzle/SCR-001/ELM-003`，91.8% 宽，click → SCR-003）、底部 2 列关卡卡网格可滚动（`antpixelpuzzle/SCR-001/ELM-004` 唯一解锁关、`antpixelpuzzle/SCR-001/ELM-005` LOCKED 网格卡；卡片完整高 0.263，首屏底部裁切提示可滚动）。
- 像素实证：主色聚类 #221111(50%) + #332211(11%)，暖奶油 #ffeedd(3%) 与浅蓝 #88ccee(3%) 点缀；3×3 网格中左列/上带更亮（卡片所在区）；avgLum=71（暗色沉浸底 + 亮卡片）。与 JSON 声明的 background #1E140D / primary #F7B93E 一致（观察）。
- 解锁表达：仅 NO.01 可玩（samplingNote），LOCKED 卡 disabled 压暗、**无任何解锁条件提示**（见 PAT-008 反例，`antpixelpuzzle/SCR-001/ELM-005`）。
- 转移：点击 NO.01 → SCR-002（verified，ACT-003）；点击每日一关 → SCR-003（verified，ACT-006）。

## SCR-002 · Gameplay NO.01 太阳蛋（type=gameplay）

- 分层观察：canvas2d 世界画布居中竖长（宽 44.6%，`antpixelpuzzle/SCR-002/ELM-001`）+ DOM 顶部工具钮组（返回/音乐/提示 4 钮，`antpixelpuzzle/SCR-002/ELM-002`，top-center）+ DOM 底部 HUD 数字盒子（2×3 网格点击出动蚂蚁，`antpixelpuzzle/SCR-002/ELM-003`，bottom-center）。HUD 不遮画布主体，挂上下带。
- 像素实证：截图 1160×1005（画布区放大采样），avgLum=37 深暗；中列亮（#4b463c，画布本体）、左右列暗（#1b120d）。状态对像素 diff：STATE-002-01 相对基础态仅 0.2% 像素变化，bbox=[393,756..657,846] 集中在**底部中心洞口区**——与「蚂蚁出洞」状态语义吻合，状态变化局部且克制（观察）。
- 引导气泡：玩法屏首入出现引导气泡，橙色高亮关键词 + 指向箭头（PAT-006，证据挂 `antpixelpuzzle/SCR-002/ELM-003`）。
- 转移：顶部返回 → SCR-001（verified，ACT-005）。

## SCR-003 · Daily Challenge 第49期（type=gameplay）

- 结构同 SCR-002 画布骨架（`antpixelpuzzle/SCR-003/ELM-001`，同位同宽 44.6%）；进入即触发 5 步教学序列 → SCR-004（verified，ACT-007）。
- 未验证：提示消耗后的提示内容（unexplored 明示为避免消耗未采集）。

## SCR-004 · 每日一关教学序列（type=onboarding，overlayOf=SCR-003）

- 结构观察：居中弹窗（60%×40%，`antpixelpuzzle/SCR-004/ELM-001`，bg #4D382A 圆角）= NEW MECHANIC eyebrow + 像素标题 + SVG 图示 + 强制确认按钮；5 步序列（STATE-004-01..05）逐步引入机制，唯一出口推进（PAT-004）。
- 像素实证：step1 avgLum=27 全屏压暗（蒙层），中心格 #423324=弹窗体；step5 avgLum=71，中心格 #ae9f7b 且出现奶油/薄荷色聚类（#ffee99/#aaeedd）——末步展示 intro 插画，视觉重心从「压暗背景」转到「插画内容」（观察）。
- 转移：5 步走完 → SCR-003（verified，ACT-008）。
- 盲区：教学内文案逐字内容（截图可证关键词高亮，全文转录未做）。
