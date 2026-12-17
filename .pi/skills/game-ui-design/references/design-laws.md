# 设计法则（Design Laws）——游戏 UI 专属约束

> 对齐 Appllama：Study before you draw / Pattern, not pixels / Fidelity Laws / Runtime Loop。
> 本文件是游戏平台化落地。违反任何一条 = 评审 finding。

## 平台基线（按目标引擎声明）

| 引擎 | UI 实现 | 输入 |
| --- | --- | --- |
| H5 DOM | HTML/CSS 叠加层 | Pointer / Click |
| Three.js | DOM overlay + WebGL 场内 Raycaster | Pointer 生命周期 / 触摸 |
| Cocos | 引擎 UI 系统 | 触摸 / 事件系统 |
| Canvas2D | 自绘 UI 或 DOM overlay | 坐标命中 |

## Fidelity Laws（逐屏检查）

1. **HUD 与场景层级显式声明**：哪些元素 DOM overlay、哪些世界空间、渲染顺序与遮挡。
2. **屏幕空间 vs 世界空间**：跟随物体的标签用世界空间投影；全局 HUD 用屏幕空间；
   禁止混用坐标系统而不声明。
3. **输入归属唯一**：同一 Screen 的 pointer 事件只归一个消费者（场景 Raycaster 或 UI 层）；
   穿透规则显式声明（UI 面板拦截 / 场景区透传）。
4. **操作反馈与游戏状态同步**：UI 反馈（高亮/数值跳动）与游戏循环同帧或明确异步；
   统计面板数值是状态的函数，不是独立动画。
5. **适配声明**：横竖屏、DPR、安全区、有效渲染区域（letterbox 偏移）显式给出；
   Element bounds 用相对坐标。
6. **暂停/恢复/结算是一等状态**：自由模式也要显式声明「无结算」及原因；
   暂停层的输入冻结规则必须写明。
7. **帧预算声明**：目标设备档位与 FPS（30=33.3ms / 60=16.7ms / 120=8.3ms），
   UI 开销计入预算；真实运行测量，不凭空填数。

## 状态架构（State Architecture）

```
Game State
    │ Read-only Snapshot（只读快照）
    ▼
UI Projection ── User Input ──▶ Game Command ──▶ Game State Machine
```

- 游戏循环状态（物理/形变/破坏）与 UI 状态（面板开合/选中）严格分离
- UI 只读游戏状态快照；修改经由**唯一**的 Game Command 接口
  （点暂停 → pause 命令；重试 → restart 命令）

## 锚点空间与渲染层分离

同一元素的**锚点空间**与**最终渲染层**是两个独立维度：

```json
{ "anchorSpace": "world", "renderLayer": "dom-overlay",
  "coordinateSystem": "normalized-screen", "depthBehavior": "occlusion-aware" }
```

合法组合覆盖：3D 世界标签 / HUD / 跟随角色血条 / 场景内悬浮按钮 / Canvas 自绘 UI。

## Anti-Slop Laws（默认禁令）

1. **No AI-default styling**：禁紫罗兰渐变 CTA、全卡片玻璃拟态、标题 sparkle——
   调色与布局来自研究的 pattern，不是先验
2. **一品牌主色 + 语义色 + 玩法专属色**：每个颜色声明语义用途，禁止无理由加色
3. **形状锁定**：圆角尺度成文（如「卡片 12px、按钮 pill、面板 8px」）
4. **一意图一标签**：「开始」与「立即开始」是同一意图，选一个
5. **全状态周期交付**：空 / 加载 / 错误 / 禁用 / 按压不是默认样式，是设计
6. **动效频率门限**：高频操作不加动效；动效须有目的（feedback/state/continuity/delight）；
   手势入场用弹簧；UI 动效 <300ms 强 ease-out；游戏表现动画不受此限，服从帧同步

## 命中热区与可及性

- 触屏 ≥44px（或等比）；桌面按平台规范单独定义
- 对比度在明暗主题下均通过
