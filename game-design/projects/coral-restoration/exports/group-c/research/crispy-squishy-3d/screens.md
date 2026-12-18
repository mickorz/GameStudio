# crispy-squishy-3d 逐屏研究笔记

> 采集：竖屏 390×844 dpr2；verified 包；hybrid 渲染（WebGL 场景 + DOM UI 层）。
> 截图实证方式同 antpixelpuzzle 笔记头部说明（程序化像素分析）。

## SCR-001 · 主面板（模式选择）（type=home）

- 分层观察：**全屏 3D 场景 canvas 打底**（`crispy-squishy-3d/SCR-001/ELM-001`，bounds 0,0,1,1，webgl_scene 层）+ DOM 三个竖排全宽模式大按钮（直接开捏 / 从头制作 / 自由建模，`crispy-squishy-3d/SCR-001/ELM-002` / `crispy-squishy-3d/SCR-001/ELM-003` / `crispy-squishy-3d/SCR-001/ELM-004`，各 80% 宽 × 9% 高，间距 11%）+ 底部场景主题横列表（5 主题，`crispy-squishy-3d/SCR-001/ELM-005`）+ 顶部功能钮组（`crispy-squishy-3d/SCR-001/ELM-006`）。
- 像素实证：avgLum=90 中暗调；主聚类 #222233(21%)/#222222(14%)，暖紫褐 #553344/#443355 点缀——「3D 工坊氛围打底 + 亮色 CTA」结构（观察）。JSON 声明 primary #ffd244 黄与背景 #1a1a1a。
- 转移：点击直接开捏 → SCR-002（verified，ACT-003）。

## SCR-002 · 开捏模式（type=gameplay）

- 分层观察：捏捏主体占场景中心 80%×50%（`crispy-squishy-3d/SCR-002/ELM-001`，webgl_scene，hold 交互）；DOM 顶部步骤导航（1 配方 / 2 灌模 / 3 封蜡 / 4 开捏，`crispy-squishy-3d/SCR-002/ELM-002`）+ 右上功能钮组（`crispy-squishy-3d/SCR-002/ELM-003`）+ 右下视角切换钮（`crispy-squishy-3d/SCR-002/ELM-004`）。UI 全部挂边角，中心留给世界物体。
- 像素实证：avgLum=126 明显亮于主面板（场景即内容）；场景青灰聚类 #668888(16%)，中心亮块 #ccc3b7=捏捏本体。状态对像素 diff：STATE-002-01 变化 13.5%，bbox=[17,100..373,619] 覆盖主体区且中心格 #ccc3b7→#c3b9af——按压形变直接反映在画面中心（观察）。
- 统计面板：玩法屏常驻四项实时数值（脆壳破损% / 塑性形变% / 脱壳片 / 咔嚓次数），随交互即时变化（crispy-squishy-3d/PAT-001）。「数值与交互同帧同步」为推断（离散截图无法证明同帧性）。
- 恢复路径：工具栏常驻「探回复原（青色）」与「新脆壳」——破坏—恢复成对出现（crispy-squishy-3d/PAT-007）。
- 盲区：从头制作三步流程、自由建模、成品库内页均未采集（unexplored）。
