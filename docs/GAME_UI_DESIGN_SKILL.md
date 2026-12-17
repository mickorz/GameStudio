# GAME_UI_DESIGN_SKILL — 游戏 UI 设计 Skill 设计稿

> 版本：0.2.1（Batch 4.1-A 契约冻结版；0.2.0-draft 后按评审 F4~F6 收口）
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
2. **One brand accent + semantic + gameplay colors（D3）**：一个品牌主
   强调色贯穿全部界面；**必要的语义色**（危险/成功/稀有度/阵营）与
   **玩法专属色**（机制本体色，如脆皮捏捏的盒子功能色）允许并要求
   存在——每个颜色声明语义用途，禁止无理由增加颜色。
3. **形状锁定**：圆角尺度成文（"卡片 12px、按钮 pill、面板 8px"）。
4. **一意图一标签**："开始"与"立即开始"是同一意图，选一个。
5. **全状态周期交付**：空状态/加载/错误/禁用不是默认样式，是设计。
   （Golden Sample 反例：蚂蚁搬画 LOCKED 卡片无解锁引导——记录为
   竞品缺陷，自己的设计必须避免。）
6. **动效频率门限**（对齐 Appllama motion laws）：高频操作不加动效；
   指定目的（feedback/state/continuity/delight）；手势入场用弹簧；
   UI 动效 <300ms 强 ease-out；**游戏表现动画（物理反馈/碎裂/击打）
   不受此限，服从游戏本身的帧同步与设计节奏**；游戏循环内 UI 动画
   不占用物理帧预算。

## 六、State Architecture（游戏版，D1）

- **游戏循环状态**（物理/形变/碎裂）与 **UI 状态**（面板开合/选中/
  输入）状态归属严格分离。
- **UI 读取游戏状态**：只读快照（UI 统计面板是游戏状态的投影）。
- **UI 不直接修改游戏内部状态，但可通过明确的 Game Command 接口
  请求状态转换**：点暂停 → pause 命令；点重试 → restart 命令；
  选道具 → equip 命令。命令接口是 UI 与游戏状态机的唯一写入通道：

```text
Game State
    │
    │ Read-only Snapshot
    ▼
UI Projection ── User Input ──▶ Game Command ──▶ Game State Machine
```

- 交互输入归属唯一（fidelity law 3）：pointerdown 的消费者在
  INTERACTION_SPEC 中逐 Screen 声明。

## 七、锚点空间与渲染层分离（D2）

同一个元素的**锚点空间**与**最终渲染层**是两个独立维度
（如 3D 物体头顶血条：锚点在世界空间，渲染在 DOM）：

```json
{
  "anchorSpace": "world",
  "renderLayer": "dom-overlay",
  "coordinateSystem": "normalized-screen",
  "depthBehavior": "occlusion-aware"
}
```

合法组合覆盖：3D 世界标签 / HUD / 跟随角色血条 / 场景内悬浮按钮 /
Canvas 自绘 UI。

## 八、双工作模式（D4）

### Mode A · Design Only（设计阶段）

产出可交给代码生成 Skill 的 UI 方案：
- 生成 UI 架构 / Screen 设计 / 组件与交互规范 / 设计 tokens
- 生成设计预览或线框图
- 执行文档结构、布局约束和引用完整性校验
- **不要求 Runtime Validation**（方案尚未进入游戏运行环境）

### Mode B · Design + Runtime Validation（实现验证阶段）

- 生成或修改实际 UI → 启动游戏 → ego-browser 实际操作
- 截图/录屏/检查动效 → 对照 UI 设计方案 → 修复并回归
- 循环纪律（原 Runtime Validation Loop）：实现 → 启动游戏（本地服务器 +
  ego-browser）→ 截图 + snapshot 实际看 → 全动效 pass（转场/按压反馈/
  弹窗/键盘/极端快速点击）→ 修复 → 复验；停在「找不到缺陷」而非「看起来还行」
- **录屏工具需单独确认实际可用**（截图 API ≠ 视频录制 API，
  不要假设）

两个模式在流程中显式声明当前所处阶段。

## 九、Definition of Done（每 Screen 清单，游戏版，D5/D6）

- [ ] 研究参考分级达标（D5，顺序判定——先判 A，再判 B，其余一律 C）：
      A 级 = ≥10 Screen 且 ≥3 游戏（跨游戏充分）；不满足 A 时 B 级 = ≥5 Screen
      且 ≥2 游戏（有限对照，如 10 Screen/2 游戏归 B）；其余一律 C 级（单样本参考，
      显式标注局限）。State 截图不重复计为独立 Screen。
      未达标时结论标注级别与局限，不引入低相关资料凑数
- [ ] 分层声明：DOM overlay / 世界空间 / WebGL 场景的边界与渲染顺序
- [ ] 输入归属：pointer/key 事件的消费者逐个声明，穿透规则明确
- [ ] 全状态周期：default / pressed / cracked / destroyed / 空数据 /
      错误——每种状态有设计而非默认样式
- [ ] 适配：横竖屏、DPR、安全区、有效渲染区域声明
- [ ] 性能按目标设备档位声明（D6）：先声明目标设备与目标 FPS，
      据此计算帧预算（30FPS=33.3ms / 60FPS=16.7ms / 120FPS=8.3ms），
      UI 开销计入预算；最终在真实运行中测量，不凭空填写 drawcall 上限
- [ ] 点击热区按目标平台定义：触屏 ≥44px（或等比）；桌面鼠标按平台
      规范单独定义；对比度在明暗主题下均通过
- [ ] TRACEABILITY（F6，按 disposition 分级要求）：每个决策至少一条 basis；
      adopted/modified/rejected 决策必须引用 pattern_ref 或 screen_ref；
      original/assumption 决策标注 disposition 并引用 requirement/constraint/
      tech-limit/research-note 类 basis（原创设计可追溯但不强制 pattern 引用）

## 十、产物契约（game-design/projects/<new-game>/）

| 产物 | 内容 |
| --- | --- |
| `research/` | game-ui-research 的研究报告（输入，不可修改） |
| `UI_ARCHITECTURE.md` | Screen 清单架构图、分层声明（DOM/场景）、导航模型、技术栈 |
| `SCREEN_LIST.md` | 全部 Screen 及状态矩阵（含未实现标记） |
| `SCREEN_DESIGN.md` | 逐 Screen 设计：布局、元素、bounds、配色、动效 |
| `COMPONENT_SPEC.md` | 可复用组件规格（HUD/按钮/面板/弹窗 props 与行为） |
| `INTERACTION_SPEC.md` | 输入归属表、pointer 生命周期、穿透规则、手感映射 |
| `DESIGN_TOKENS.json` | 调色板/字号/间距/圆角/动效曲线（机器可读） |
| `TRACEABILITY.json` | 决策 → 证据链（schema 见下） |

**TRACEABILITY Schema（D7）**：设计决策不一定全部来自 Pattern——支持
用户需求/玩法约束/技术限制/设计知识库/AI 自主判断五种来源：

```json
{
  "decisionId": "DEC-001",
  "target": "SCR-001",
  "decision": "主操作按钮固定在底部中央",
  "disposition": "adopted",
  "basis": [
    { "type": "pattern", "ref": "antpixelpuzzle/PAT-001" },
    { "type": "requirement", "ref": "REQ-001" }
  ],
  "rationale": "符合主要操作路径，降低触达成本",
  "confidence": "medium"
}
```

- `disposition` 枚举：`adopted`（采用参考）/ `modified`（修改后采用）/
  `rejected`（拒绝参考）/ `original`（自主设计）/ `assumption`（假设）。
- `basis[].type` 枚举：`pattern` / `screen`（显式 screen_ref 引用）/ `requirement` /
  `constraint` / `tech-limit` / `research-note`。
- 拒绝参考必须写 rationale——证明研究了但决策不用，与没研究区分。

## 十一、验收标准（Batch 4.3；F5 按 Mode 分离）

### Mode A（Design Only）验收

- [ ] 每个设计决策可追溯（TRACEABILITY 无孤儿决策）
- [ ] 每个 Screen 的 DoD 清单全勾（Runtime 项除外——方案尚未进入运行环境）
- [ ] 产物齐全且相互一致（SCREEN_LIST ↔ SCREEN_DESIGN ↔ DESIGN_TOKENS）
- [ ] 研究报告中的 pattern 被显式采用或拒绝（拒绝有理由）
- [ ] 设计方案可直接交给代码生成 Skill（D8：**不允许存在未标记的模糊
      内容**——允许存在明确记录的假设、开放问题和待用户确认事项，
      各自用 assumption/open-question/needs-confirm 标记）

### Mode B（Design + Runtime Validation）追加验收

- [ ] Runtime loop 至少完整执行一轮（真实运行截图/录屏，录屏工具实际可用性需单独确认）
- [ ] 截图/动效对照设计方案逐项复验，停在「找不到缺陷」而非「看起来还行」
