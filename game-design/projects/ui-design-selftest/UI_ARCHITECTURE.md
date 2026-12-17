# UI 架构 — 《果冻实验室》

## Screen 结构（本样例范围）
- SCR-001 新工具解锁教学（全屏场景 overlay）：玩法层（果冻实验体）之上叠加
  - 阶段 A：模态教学卡（ToolUnlockModal，面板=培养皿）
  - 阶段 B：场上标记引导（虚线目标环 + 提示条，模态收起后）
  - 阶段 C：完成交还（完成条淡出，控制权回到玩法层）

## 导航关系
SCR-001 由玩法层「解锁事件」触发，结束后返回玩法层（无独立导航页）。

## HUD 分层（Fidelity Law 1/2）
| 层 | 内容 | 渲染顺序 |
| --- | --- | --- |
| 玩法层（canvas） | 果冻实验体 | 0 |
| HUD overlay（DOM） | 顶部状态条（关卡/工具栏） | 10 |
| 教学 overlay（DOM） | SCR-001 全部元素 | 20（拦截输入，阶段 C 仅提示条不拦截） |

## 输入归属（Fidelity Law 3）
- 阶段 A/B：教学 overlay 独占 pointer（玩法层冻结）
- 阶段 C：提示条 pointer-events:none，玩法层恢复

## 状态与游戏流程（Fidelity Law 6）
- 无结算界面（自由解压模式）——显式声明：本作无结算，进度以工具解锁数表达
- 解锁事件由 Game Command `unlockTool(id)` 触发；教学完成发 `teachingComplete(id)`

## 帧预算（Fidelity Law 7）
目标 60FPS（16.7ms）；教学 overlay 为静态 DOM + CSS 过渡（<300ms），无逐帧 JS 动画。
