# GAME_UI_DESIGN_SKILL — 游戏 UI 设计 Skill 设计稿

> 版本：0.1.0-draft（Batch 4.0 设计评审稿）
> 落地形态：`.agents/skills/game-ui-design/`（Batch 4.3 编码时转正式 skill）
> 对标：Appllama `appllama-app-design-skill`（build 能力）
> 依赖：game-ui-research 的研究报告（强制输入）+ GameStudio MCP

## 一、能力陈述

本 Skill 在**设计或实现任何游戏 UI** 时使用：界面、HUD、交互流程、
组件、状态模型、动效、设计 tokens——并把研究报告转化为可交给代码
生成 Skill 的完整 UI 设计方案。

与 Appllama 的关键差异：**平台基线从 Expo/RN 改为游戏引擎**
（H5 Canvas / Three.js / Cocos），设计规范针对游戏特有问题
（HUD 与场景层级、输入归属、游戏循环同步、性能预算）。

## 二、最高准则：Study before you draw

不基于想象设计任何界面。流程：

1. 读 game-ui-research 的研究报告（无报告时先触发 research Skill）。
2. 提取 **pattern, not pixels**：布局骨架、信息层级、控制选择、间距
   节奏、主 CTA 位置、进度表达、反馈机制。
3. 设计**自己的**界面：沿用已验证的骨架，注入本产品的声音。
   1:1 照搬竞品既懒惰又有法律风险；无视用户已知的惯例更糟。

## 三、游戏平台基线（Platform Baseline）

按目标游戏声明技术栈，设计文档必须写明（默认值仅作假设）：

| 引擎 | UI 实现方式 | 输入 |
| --- | --- | --- |
| H5 DOM | HTML/CSS 叠加层 | Pointer Events / Click |
| Three.js | DOM overlay + WebGL 场景内拾取（Raycaster） | Pointer 生命周期 / 触摸 |
| Cocos | 引擎 UI 系统 | 触摸 / 事件系统 |
| Canvas2D | 自绘 UI 或 DOM overlay | 坐标命中 |

## 四、游戏 UI Fidelity Laws（违反任何一条 = finding）

1. **HUD 与场景层级显式声明**。每个 Screen 必须声明：哪些元素是 DOM
   overlay、哪些在世界空间（3D 内嵌）、渲染顺序与遮挡关系。
   蚂蚁搬画（DOM 为主）与脆皮捏捏（DOM 叠加 WebGL）的分层截然不同。
2. **屏幕空间与世界空间的边界**。跟随物体的标签用世界空间投影；
   全局 HUD 用屏幕空间。禁止混用坐标系统而不声明。
3. **输入归属唯一**。Pointer 事件（down/move/up）在同一 Screen 只归
   一个消费者（场景 Raycaster 或 UI 层），穿透规则显式声明
   （如 UI 面板区域拦截、场景区透传）。
4. **操作反馈与游戏状态同步**。UI 反馈（按钮高亮、数值跳动）必须与
   游戏循环同帧或明确异步；统计面板数值是状态的函数而非独立动画。
5. **适配声明**。横竖屏、DPR、安全区、游戏有效渲染区域（letterbox
   偏移）在 SCREEN_DESIGN 中显式给出，Element bounds 用相对坐标。
6. **暂停/恢复/结算是一等状态**。自由模式（无结算）也要显式声明
   "无结算"及原因；暂停层的输入冻结规则必须写明。
7. **帧预算声明**。每个 Screen 声明性能预算（drawcall 上限、顶点数、
   每帧分配），UI 动画不得引发游戏循环掉帧。

## 五、游戏 Anti-Slop Laws（默认禁令）

1. **No AI-default styling**：紫罗兰渐变 CTA、全卡片玻璃拟态、标题
   sparkle——调色与布局来自研究过的参考，不是先验。
2. **One accent, locked**：一个强调色贯穿全部界面（脆皮捏捏：橙红=
   破坏性操作高亮、粉=进行中——有声明规则即可，规则不许隐式）。
3. **形状锁定**：圆角尺度成文（"卡片 12px、按钮 pill、面板 8px"）。
4. **一意图一标签**："开始"与"立即开始"是同一意图，选一个。
5. **全状态周期交付**：空状态/加载/错误/禁用不是默认样式，是设计。
   （Golden Sample 反例：蚂蚁搬画 LOCKED 卡片无解锁引导——记录为
   竞品缺陷，自己的设计必须避免。）
6. **动效频率门限**（对齐 Appllama motion laws）：高频操作不加动效；
   指定目的（feedback/state/continuity/delight）；手势入场用弹簧；
   <300ms 强 ease-out；游戏循环内 UI 动画不占用物理帧预算。

## 六、State Architecture（游戏版）

- **游戏循环状态**（物理/形变/碎裂）与 **UI 状态**（面板开合/选中/
  输入）严格分离——UI 读取游戏状态的快照，不反向驱动。
- UI 统计面板（脆皮捏捏的破损%）是游戏状态的只读投影。
- 交互输入归属唯一（fidelity law 3）：pointerdown 的消费者在
  INTERACTION_SPEC 中逐 Screen 声明。

## 七、Runtime Validation Loop（不可协商）

界面不存在直到在真实运行中被看到。循环：

1. 实现 → 启动游戏（本地服务器 + ego-browser）。
2. 截图 + snapshot **实际看**：布局、光学居中、长内容截断、适配。
3. **全动效 pass**：完整流程录屏，逐帧检查（转场/按压反馈/弹窗/
   键盘/极端快速点击）。
4. 修复 → 重启 → 复验。停在"100% 缩放下找不到缺陷"，不是"看起来
   还行"。

工具：复用 game-design-capture 的 ego-browser 工作流（反向使用：
采集工具即验证工具）。

## 八、Definition of Done（每 Screen 清单，游戏版）

- [ ] 研究了 10+ 张同类型参考 Screen（via research boards）并能说出
      采用了哪个 pattern
- [ ] 分层声明：DOM overlay / 世界空间 / WebGL 场景的边界与渲染顺序
- [ ] 输入归属：pointer/key 事件的消费者逐个声明，穿透规则明确
- [ ] 全状态周期：default / pressed / cracked / destroyed / 空数据 /
      错误——每种状态有设计而非默认样式
- [ ] 适配：横竖屏、DPR、安全区、有效渲染区域声明
- [ ] 动效：全流程录屏逐帧检查，60fps 预算内，游戏循环不掉帧
- [ ] 统计/进度类 UI 与游戏状态同步方式声明
- [ ] 点击热区 ≥ 44px（或等比）；对比度在明暗主题下均通过
- [ ] TRACEABILITY：每个设计决策引用 pattern_ref/screen_ref

## 九、产物契约（game-design/projects/<new-game>/）

| 产物 | 内容 |
| --- | --- |
| `research/` | game-ui-research 的研究报告（输入，不可修改） |
| `UI_ARCHITECTURE.md` | Screen 清单架构图、分层声明（DOM/场景）、导航模型、技术栈 |
| `SCREEN_LIST.md` | 全部 Screen 及状态矩阵（含未实现标记） |
| `SCREEN_DESIGN.md` | 逐 Screen 设计：布局、元素、bounds、配色、动效 |
| `COMPONENT_SPEC.md` | 可复用组件规格（HUD/按钮/面板/弹窗 props 与行为） |
| `INTERACTION_SPEC.md` | 输入归属表、pointer 生命周期、穿透规则、手感映射 |
| `DESIGN_TOKENS.json` | 调色板/字号/间距/圆角/动效曲线（机器可读） |
| `TRACEABILITY.json` | 决策 → 证据链（pattern_ref/screen_ref/research 章节） |

## 十、验收标准（Batch 4.3）

- [ ] 每个设计决策可追溯（TRACEABILITY 无孤儿决策）
- [ ] 每个 Screen 的 DoD 清单全勾
- [ ] 产物齐全且相互一致（SCREEN_LIST ↔ SCREEN_DESIGN ↔ DESIGN_TOKENS）
- [ ] 研究报告中的 pattern 被显式采用或拒绝（拒绝有理由）
- [ ] Runtime loop 至少完整执行一轮（真实运行截图/录屏）
- [ ] 设计方案可直接交给代码生成 Skill（无歧义占位、无"待定"）
