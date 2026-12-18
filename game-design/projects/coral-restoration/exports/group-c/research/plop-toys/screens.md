# plop-toys 逐屏研究笔记

> 采集：竖屏 390×844 dpr2（横屏桌面截图归档 evidence/archive-desktop）；**partially_verified** 包。
> 截图实证方式同 antpixelpuzzle 笔记头部说明（程序化像素分析）。

## SCR-001 · Home / Pop 玩具（Clover 默认）（type=home）

- 结构观察：**主屏即玩法**——Stage 舞台 canvas 占中带 87.5vw（`plop-toys/SCR-001/ELM-001`，canvas2d，click 交互）+ 底部玩具托盘 pill（6 pick 近全宽，`plop-toys/SCR-001/ELM-002`）+ 右上圆钮组（Nightfall/Sound/Focus，`plop-toys/SCR-001/ELM-003`）+ **左下进度指示**（星 + 数字 + 圆点轨道，`plop-toys/SCR-001/ELM-004`，fill #ffad12）。
- 像素实证：avgLum=224 亮色主题；白底聚类 64%，珊瑚红 #ff3355 点缀，中带暖色 #ea9775=玩具本体（观察）。JSON：primary #432b20 / accent #ffad12 / background #fffefc。
- 状态实证：STATE-001-02（zen 态）相对基础态 diff 40.3%，bbox 几乎全屏 [15,26..375,816] 且白色占比 64%→72%——专注模式隐藏全部 UI 只留玩具（观察；对应 plop-toys/PAT-004 的 observation 正文）。
- 解锁链：pop 满 8 瓣升级（L1 解锁 Jelly，ACT-003）；L2 升级自动切换（ACT-006）——升级在**同屏内**发生，无独立结算页（观察）。
- 反例：升级自动切换跳过玩具、discovery 解锁 toast 时序未命中（unexplored 明示）→ 见 plop-toys/PAT-008。

## SCR-003 · Meadow 玩具（划动揭画）（type=gameplay）

- 结构：同 Stage 骨架（`plop-toys/SCR-003/ELM-001`，drag 交互）+ 托盘（`plop-toys/SCR-003/ELM-002`，Meadow 高亮）。
- 像素实证：亮色 meadow 场景，绿色聚类（#55cc66/#77dd66）= 刮开露出的草地画，中心 #85c76d（观察）。刮满一环 L3 升级自动切 Slice（ACT-008）。

## SCR-004 · Slice 玩具（划线切片）（type=gameplay）

- 结构同上（`plop-toys/SCR-004/ELM-001` drag + `plop-toys/SCR-004/ELM-002` 托盘）；竖屏初始态采样，切片推进在桌面布局完成。
- 盲区：Snap 敲碎完整过程、L4 环尾、Garden 终局（依赖 L5）、解锁 toast 均未采集（unexplored）。

## 数据质量警示（影响跨游戏综合）

- plop-toys/PAT-001（名称「一环八格的进度隐喻」）observation 正文实为「深色背景与玩具画布一体」；plop-toys/PAT-004（名称「终局仪式感」）observation 正文实为「专注模式隐藏 UI」。两处名称与正文错位，observationConfidence 均 medium。本研究按 **observation 正文**采信，「终局仪式感」作为设计目标在知识库中**无正文证据**（Garden 终局未采集）——已列入全局盲区。
