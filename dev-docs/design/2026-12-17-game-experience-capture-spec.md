# 动态游戏体验采集规范（Game Experience Capture Spec v2）

- 日期：2026-12-17
- 版本：v2（取代 `2026-12-17-gameplay-video-spec.md`，该文档定位偏差：单动作短视频录制 → 动态体验采集系统）
- 状态：待评审（P0 产出）；P1~P5 实施计划见第九节
- 消费方：GameLamma 首卡循环播放 / 灯箱章节跳转 / game-design-mcp（后续查询视频章节与关键帧）

---

## 一、方向修正：为什么 v1 不对

appllama 首卡实测（MONOPOLY GO! Welcome 屏，从页面播放器与灯箱章节列表读取）：

| 参数 | 实测值 |
| --- | --- |
| 实际时长 | **17.12 秒** |
| 分辨率 | **1080 × 2336**（原生竖屏） |
| 播放方式 | 静音循环 |
| 视频章节 | **6 个**，可点击跳转交互节点 |

章节内容（真实应用体验过程）：00:00 启动画面 → 00:01 通知授权弹窗 → 00:03 进入加载界面 → 00:07 资源加载至 49% → 00:11 加载进度停留 99% → 00:13 等待提示气泡。

**关键发现**：appllama 首卡不是"核心玩法宣传片"，而是**真实应用体验的连续录屏**——含启动、加载、等待等全过程，并可通过进度条与章节列表跳转到任意交互节点。对游戏设计研究而言，这比孤立的截图和短演示有价值得多：AI 与研究者可以看到界面随时间的变化、交互与反馈的因果关系。

v1（已废弃）的偏差对照：

| 对比项 | v1 | v2 |
| --- | --- | --- |
| 视频定位 | 单次核心交互的 4~6 秒演示 | 真实游戏体验的连续记录 |
| 时长 | 固定 4~6 秒 | 由完整体验流程决定（20~60 秒，上不封顶） |
| 录制范围 | 单个 Screen 的一次交互 | 一个完整 Flow（启动/引导/核心玩法/结算连续操作） |
| 帧率 | 截图序列 2fps 重编码 | 原生连续录制 30fps |
| 加载过程 | 尽量避免 | 有研究价值时保留 |
| 章节 | 无 | 按时间点标记交互节点（可跳转） |
| 数据归属 | 单个 Screen 字段 | 独立 Capture 资产（Flow / Capture Session 级） |
| 验收 | 编码参数合格 | 体验完整、动作连贯、可研究 |

**验收原则（v2 硬性）**：不得将低帧率截图序列重编码为 30fps 充数——验收以**真实动作连贯性**为准（逐帧检查蚂蚁出洞等快动画是否连续）。

## 二、核心原则：三源同步

**视频、截图、交互日志必须来自同一次游戏体验**——三者状态与时间点一一对应，不允许分别独立采集后拼接。

```text
一次 Capture Session（T0 对齐）
├── recording.mp4        连续录屏（30fps）
├── events.jsonl         交互事件（时间戳相对 T0）
├── chapters.json        章节节点（时间戳 → 语义标题 → screenId）
└── screens/*.png        关键帧截图（从视频指定时间点提取，非另行截图）
```

时间对齐实现：录屏开始瞬间记 `T0 = Date.now()`；每个 ego-browser 交互事件的 `ts` 记为 `Date.now() - T0`（毫秒）；章节起止同基准。截图用 `ffmpeg -ss <章节时间点>` 从视频中提取，保证画面与章节严格对应。

## 三、数据资产结构

```text
game-research/<game-id>/
├── captures/
│   ├── CAP-001-first-run/
│   │   ├── recording.mp4        连续录屏（规格见第五节）
│   │   ├── chapters.json        章节节点
│   │   ├── events.jsonl         交互事件流水（同 actions 语义 + 时间戳）
│   │   └── manifest.json        本次采集会话元数据（视口/时长/T0 依据）
│   └── CAP-002-gameplay/
│       └── （同构）
├── captures.json                资料包级 Capture 索引
├── screens/
│   └── img/SCR-xxx.png          关键帧截图（来源标注 captures/CAP-xxx@mm:ss）
└── screens.json / flows.json / ...
```

### chapters.json 条目格式

```json
{
  "id": "CH-004",
  "captureId": "CAP-001",
  "startTimeMs": 12000,
  "endTimeMs": 18000,
  "title": "修复珊瑚",
  "action": "drag",
  "screenId": "SCR-002",
  "description": "拖动修复工具至目标珊瑚，触发恢复动画"
}
```

- `screenId`：该章节结束时的界面状态 → 关联 screens.json（章节截图从视频该时间点提取，与 Screen 截图二选一或并存，记录提取来源）。
- `action`：进入该章节的交互类型（click/drag/hold/key/load 等）。

### captures.json 条目格式

```json
{
  "id": "CAP-001",
  "name": "first-run",
  "flowRef": "FLOW-001",
  "recording": "captures/CAP-001-first-run/recording.mp4",
  "durationMs": 32140,
  "viewport": { "width": 390, "height": 844, "dpr": 2 },
  "chapterCount": 6
}
```

## 四、采集工作流（六阶段同步）

```text
① 准备        ego-browser 打开游戏 · 视口判定 · 初始存档
② 体验脚本     制定 Flow：启动 → 引导 → 核心玩法 → 结算
③ 同步采集     连续录屏 30fps ∥ Agent 驱动交互（时间戳记录） ∥ 界面状态检测
④ 后处理       ffmpeg 裁剪/编码/压缩 + 关键帧提取
⑤ 章节生成     交互节点语义标注（Agent 录制时已知操作序列为主，必要时辅助帧差检测）
⑥ 入库展示     captures 入 DB → GameLamma 首卡循环 + 灯箱章节跳转
```

- **AI 操作**：由 **Agent 直接驱动 ego-browser** 完成（点击/滑动/拖拽按体验脚本时序执行并记录时间戳）。说明：评审建议中的 Midscene.js 本项目未引入，Agent 驱动 ego-browser 为等价能力，不新增外部依赖。
- **界面状态检测**：录制时 Agent 已知每次交互的目标与结果（exploration 同源）；章节边界优先取自交互时间戳，帧差检测（ffmpeg scene detection）仅作辅助校验。
- **关键帧提取**：`ffmpeg -ss <startTimeMs/1000> -i recording.mp4 -frames:v 1 <SCR-ID>.png`——Screen 截图改为从视频提取（三源同步的落点），原独立截图流程保留为无视频资料的回退方案。

## 五、录制技术方案

| 技术 | 职责 | 决策 |
| --- | --- | --- |
| ego-browser | 浏览器与游戏状态控制、交互执行 | 保留（唯一浏览器通道） |
| Agent（驱动 ego-browser） | AI 操作游戏 + 交互时间戳记录 | 现有等价能力，不引入 Midscene.js |
| **FFmpeg gdigrab 区域录屏** | 连续视频采集（30fps） | **MVP 优先验证** |
| FFmpeg 后处理 | 裁剪 / 编码 / 压缩 / 关键帧提取 | 使用 |
| 章节/关键帧提取 | 交互时间戳为主 + 帧差检测辅助 | Agent 已知序列为主 |
| CDP screenshot | 单屏关键图补充 | 保留，不再用于连续视频合成 |

### 录制参数（gdigrab 区域录屏）

```bash
# 游戏渲染区屏幕绝对坐标（页面 getBoundingClientRect + 浏览器窗口偏移换算，录制前锁定窗口）
ffmpeg -y -f gdigrab -framerate 30 -offset_x <X> -offset_y <Y> -video_size <W> <H> \
  -i desktop -t <时长> -c:v libx264 -pix_fmt yuv420p -preset veryfast -crf 23 \
  -movflags +faststart captures/CAP-xxx/recording.mp4
```

已知坑（实施时注意）：
1. **DPI 缩放**：Windows 缩放 125%/150% 时 gdigrab 坐标是物理像素，与 CSS 坐标换算需乘 dpr。
2. **录制区域偏移**：窗口拖动会失效——录制期间锁定窗口。
3. **重复帧**：静止画面 gdigrab 仍输出帧，编码时 `-r 30` 统一。
4. **帧率验收**：以真实动作连贯性为准——禁止把 2fps 截图序列重编码为 30fps 充数（v1 教训）。

## 六、GameLamma 消费端（需要新增）

1. **rail 首卡**：有 Capture 的游戏，首卡播放 `recording.mp4`（静音循环），替代单屏截图 deck 首位。
2. **灯箱章节跳转**：灯箱内视频进度条 + **Video chapters 章节列表**（对齐 appllama：点击章节跳到对应时间点）。
3. **数据入库**：captures 表（capture 级）+ chapters 表（章节级，含 screenId 关联）→ 章节点击跳转对应 Screen 的元素叠层。

## 七、验收清单（Golden Sample：蚂蚁搬画）

- [ ] 一次 Capture 覆盖完整核心体验 20~40 秒（进入关卡 → 蚂蚁搬运连续操作 → 进度变化 → 结果反馈）
- [ ] 30fps 原生录制，逐帧检查蚂蚁出洞等快动画连贯
- [ ] 章节按交互节点标注（可跳转），与 events.jsonl 时间戳一致
- [ ] 关键帧截图从视频提取（与章节画面严格对应）
- [ ] GameLamma 首卡循环播放 + 灯箱章节跳转可用
- [ ] 三源（视频/截图/日志）时间戳对齐抽查 3 个节点

## 八、执行计划

| 阶段 | 任务 | 优先级 |
| --- | --- | --- |
| P0 | 本规范重写（体验录制定位） | 最高（本文档） |
| P1 | 连续高清录制工具（gdigrab 管线脚本化） | 最高 |
| P2 | Agent 操作与时间戳记录（events.jsonl 同步落盘） | 高 |
| P3 | 章节自动生成与关键帧提取（脚本化） | 高 |
| P4 | GameLamma 播放器章节跳转（captures 入库 + 灯箱章节列表） | 高 |
| P5 | 纳入 game-design-capture / game-design-mcp 标准能力 | 中 |

第一轮 Golden Sample：蚂蚁搬画，20~40 秒完整核心体验（连续操作 + 蚂蚁搬运 + 进度变化 + 结果反馈），自动提取章节与截图，GameLamma 首卡循环 + 章节跳转，链路验证通过后扩展至其他游戏。

## 九、引用

- appllama 实测基准（播放器与灯箱章节列表，2026-12-17）：MONOPOLY GO! Welcome 17.12s / 1080×2336 / 6 章节
- v1 文档（定位偏差存档）：`2026-12-17-gameplay-video-spec.md`
- 采集流程：`.pi/skills/game-design-capture/references/capture-flow.md`
- 消费端实现现状：`gamelamma/src/components/ScreenRail.tsx`（rail + 灯箱，视频播放已支持，章节跳转待 P4）
