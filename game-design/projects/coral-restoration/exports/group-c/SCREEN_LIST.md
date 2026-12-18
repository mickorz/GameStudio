# SCREEN_LIST · 全部 Screen 与状态矩阵

> 实现状态：全部 5 屏实现（HTML 高保真 + 原型可交互 + previews 截图）。
> 状态矩阵中的状态均纳入 SCREEN_DESIGN 对应小节；原型覆盖 标 [P] 的状态。

| Screen | 名称 | 类型 | 实现状态 | 状态清单 |
|---|---|---|---|---|
| SCR-001 | 主界面（珊瑚修复站） | home | 已实现 | ready [P]；进入动效（淡入） |
| SCR-002 | 区块选择（新芽湾礁区） | level-select | 已实现 | 卡片四态：in-progress [P] / unlocked [P] / completed [P] / locked [P]；locked 点击 toast [P] |
| SCR-003 | 核心玩法（潜航作业） | gameplay | 已实现 | playing [P] / oxygen-warning [P] / paused [P] / surface-confirm [P]（放弃确认） |
| SCR-004 | 新手教学 | onboarding(overlay of SCR-003) | 已实现 | step1 清理 [P] / step2 移植 [P] / step3 喂育 [P] / bubble 引导态 [P] / 完成 [P] |
| SCR-005 | 结算（区块复苏） | result(overlay) | 已实现 | 仪式态 [P] / 统计态 [P]（合一屏两段式呈现） |

未实现（显式标记，不参与交付校验）：SCR-100 设置页（Home 设置钮的目标页，原型中以 toast 占位）、SCR-101 图鉴页（同前）。
