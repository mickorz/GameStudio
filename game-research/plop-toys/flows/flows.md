# Plop 流程笔记

## FLOW-001 玩具解锁与切换链（verified）

- 进入条件：首屏默认 Clover（pop）。每个玩具有独立进度环（8 格）。
- 核心规则（实测）：
  1. **解锁**：完成当前玩具一环 → Level +1 → 解锁下一玩具（L1 Jelly → L2 Meadow → L3 Slice → L4 Snap → L5 Garden）。
  2. **自动切换**：L2 起环满升级时自动切到新解锁玩具（L1 解锁 Jelly 时观察到留在 pop，切换时机与环边界相关）。
  3. **手动切换门控**：未完成当前环时点击其他 pick 被拒，discovery 弹「<玩具名> Finish the lap to play any toy.」；**lap 完成升级瞬间有一小窗口放行手动切换**（ACT-015 在此窗口抢切 Jelly 成功）。
  4. **终局锁定**：进入 Garden（L5）后 pick 手动切换无响应，无法切回其他玩具。
- 证据：ACT-005~007（blocked 拒绝）、ACT-008~012（解锁链）、ACT-015（窗口抢切）。

## FLOW-002 Pop 升级环（verified）

- 进入条件：SCR-001 默认状态。
- 操作：点击花瓣 / 在花瓣上划动 / 按 Space（stage aria-label 官方说明）。
- 序列：每 pop 一瓣 fill +12.5%（13%/25%/…/100%）→ 满 8 瓣升级 → 新环 fill 归零。
- 证据：ACT-008（PROGRESS 日志逐瓣记录）。

## FLOW-003 显示与声音模式切换（verified）

- Nightfall：日/夜主题切换（body.dark，0.81s 过渡），夜间为暗紫夜幕 + 深色 UI 暖黄文字。
- Sound：静音 toggle（喇叭 on/off 图标）。
- Focus mode（zen）：隐藏 logo/托盘/进度条/discovery，玩具放大至约 88dvh。再点退出。
- 证据：ACT-002/003/004（各 state 变体截图）。

## FLOW-004 Garden 终局（verified）

- 进入条件：L5 解锁后自动切换（有延迟，观察约 2s+）。
- 玩法：拉环音乐盒——Pull the ring down, then let go；Space pulls the ring。
- 环满 → 弹出说明模态 dialog#box（Garden 标题 + 玩法 + Sound & controls + Play）。
- 注意：进入 Garden 后无法切回其他玩具（终局锁定）。
- 证据：ACT-012/013。
