# INTERACTION_SPEC · 输入规范

## 1 · 输入归属表（Law 3：每屏 pointer 事件只归一个消费者）

| Screen | 区域 | 归属 | 事件 |
|---|---|---|---|
| SCR-001 | 主按钮/次按钮/圆钮 | UI 层 | tap |
| SCR-002 | 区块卡（四态）、返回、轨道（无交互） | UI 层 | tap（locked → toast，不改导航） |
| SCR-003 | 场景操作区（0.22~0.82 纵带，去除 L2 条带） | 场景层（原型中以点击目标元素模拟 Raycaster） | tap（清理）/ drag（移植）/ hold≥350ms（喂育） |
| SCR-003 | 顶部状态带 / 底部工具带 | UI 层（拦截自身热区） | tap |
| SCR-004 | 教学弹窗/按钮 | UI 层（蒙层冻结下层全部输入） | tap |
| SCR-005 | 结算按钮组 | UI 层（蒙层冻结下层） | tap |

穿透规则（显式声明）：
- L2 状态带/工具带 **拦截** 其 bounds 内事件，不透传场景。
- L1 世界锚定标签 `pointer-events:none`，事件透传到场景。
- L3 蒙层存在时，L0/L1/L2 全部输入被吞（inputFrozen），恢复后回到原状态（暂停不丢进度）。
- 场景内不可操作区域（远景礁石/气泡）事件由场景层吞掉但无响应（不做误操作惩罚）。

## 2 · Pointer 生命周期（场景触控词汇）

```
pointerdown → 记录 t0,x0,y0，target=命中元素
  ├─ pointermove 超出 12px 位移 → 判定 drag（移植：苗→礁位，落点吸附 0.12 屏距内）
  ├─ 持续 ≥350ms 无位移 → 判定 hold（喂育：环形充能随按增长，pointerup 停止并保留进度）
  └─ pointerup 且 <350ms 且位移 <12px → 判定 tap（清理：命中海藻则清除，否则目标轻晃纠错提示）
pointercancel → 中止当前手势（拖拽回弹苗床，长按进度保留）
```

- 多点触控：原型只响应首个 pointerId（single-touch），第二指事件忽略——H5 休闲玩家单手操作假设（assumption，见 design-notes）。
- 防误触：UI 层 tap 有 80ms 按压态先行；场景 tap 命中判定半径 24px（触屏容差）。

## 3 · 键盘/无障碍（H5 最低承诺）

- 全部可点元素为 `<button>` 或带 `role="button" tabindex`；Enter/Space 触发与 tap 同路径。
- 对比度：海雾白 #EAF6F4 于礁面板 #0B3140 对比 ≈ 9.7:1；雾青灰 #9FB8B5 于 #0B3140 ≈ 4.6:1（≥4.5 通过）。ember CTA 上白字 ≈ 3.2:1——大字号（20px bold）达标 AA Large；正文不使用 ember 底白字。

## 4 · 屏间导航协议

- 前进：淡入 240ms；返回：无动效直接切（高频导航零负担）。
- SCR-003 → SCR-005 由 `finishMission` 命令触发（健康度满），玩家不可主动跳过结算（结算是一等状态）。
- 暂停层「返回地图」直接结束本次任务（进度保留在该区块 inProgress 值）。

## 5 · 帧预算声明（Law 7）

- 目标设备档位：中端移动 H5（2019+ 机型），目标 60fps（16.7ms）。
- UI 开销：DOM overlay 静态布局 + 动画仅 transform/opacity（合成层），无逐帧 JS 布局；场景为 CSS 渐变 + 少量 SVG/CSS 粒子（气泡 ×6、鱼 ×3、光柱 ×2），均 GPU 合成友好。
- 原型验证环境为桌面浏览器截图，真实设备帧率需运行时测量（unverified——标记为开发期待办，不在本设计期宣称数值）。
