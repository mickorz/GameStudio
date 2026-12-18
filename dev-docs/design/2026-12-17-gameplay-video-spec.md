# 游戏玩法视频制作需求规格（GameLamma inline video）

> **[已废弃 2026-12-17]** 本文档定位偏差（单动作短视频录制），已升级为《动态游戏体验采集规范 v2》：`2026-12-17-game-experience-capture-spec.md`。本文档仅作存档参考，勿按此实施。


- 日期：2026-12-17
- 状态：待评审（当前临时产出不达标，按本文档调整）
- 消费方：GameLamma rail 首卡 / 灯箱 inline video（对齐 appllama 效果）
- 关联：`game-research/<game-id>/` 资料包契约、`game-design-capture` skill

---

## 一、背景与目标

appllama 详情页 rail 首卡为**静音循环自动播放的玩法视频**（muted/loop/`#t=0.1` 跳首帧 + 主题色兜底），是页面的核心动态元素。GameLamma 展示层（rail 卡 / 灯箱）已完成视频播放支持，但**视频内容的制作方式**目前是临时脚本（定时截图序列合成），产出不达标。本文档定义正式的视频制作需求与管线。

## 二、当前临时产出的问题清单

| # | 问题 | 现状 | 目标 |
| --- | --- | --- | --- |
| P1 | **帧率过低** | 定时 `page.screenshot` 约 2fps，动画明显卡顿 | ≥24fps 流畅 |
| P2 | **帧与帧之间丢动作** | 截图间隔 280ms，蚂蚁出洞等快动画只采到跳跃帧 | 连续捕获，动作连贯 |
| P3 | **规格随意** | 5s / 780px 宽 / 63KB，无标准 | 统一规格（见下表） |
| P4 | **非标准管线** | 一次性 node 内联脚本，未沉淀为 skill 标准步骤 | 制作步骤纳入 `game-design-capture` 标准流程 |
| P5 | **命名/位置未规范化** | `screens/video/SCR-002-gameplay.mp4` 已定但未写入契约 | 写入 data-standards |

## 三、产出规格（v1）

| 参数 | 规格 | 说明 |
| --- | --- | --- |
| 视口 | 与所属资料包一致（竖屏游戏 390×844 dpr2） | 视频内容必须与截图同环境 |
| 时长 | **4~6 秒** | 一轮完整核心交互（触发 → 动画 → 反馈） |
| 帧率 | **≥24fps** | 流畅底线；30fps 更佳 |
| 分辨率 | 视口原生（390×844 CSS px × dpr），输出宽 ≥720px | 不缩水 |
| 编码 | H.264（libx264）+ yuv420p + `+faststart` | Web/移动兼容 |
| 音频 | **无**（站点 muted 播放，与 appllama 一致） | 不录声音 |
| 首帧 | 避免空白/加载帧（播放端 `#t=0.1` 跳首帧，录制时也应从画面稳定后开始） | |
| 大小 | ≤ 2MB / 条 | 超限降码率重出 |
| 数量 | 每资料包 1~2 条（核心玩法代表性样本） | 不逐屏录制 |

## 四、命名与存储规范

```text
game-research/<game-id>/screens/video/<SCR-ID>-<slug>.mp4
示例：screens/video/SCR-002-gameplay.mp4
```

- screens.json 的对应 Screen 增加字段：
  ```json
  { "id": "SCR-002", "...": "...", "video": "video/SCR-002-gameplay.mp4", "videoBg": "#241B15" }
  ```
- `videoBg`：视频加载前的主题兜底色（HEX，取该屏主背景色）。
- 契约/管线（已实现，无需重做）：schema `screen.video/videoBg` → DB 列 `video_path/video_bg` → rail 卡与灯箱 `<video muted loop autoplay>` 播放。

## 五、录制流程（正确管线）

### 方案 A：ffmpeg gdigrab 区域录屏（推荐，30fps 连续）

前置：游戏在 ego-browser（ego lite）中以**目标视口**打开并进入待录状态；确认浏览器窗口不遮挡游戏渲染区。

```bash
# 1. 用 CDP 突出游戏区域后，先取游戏渲染区的屏幕绝对坐标（ego evaluate getBoundingClientRect + window.screenX/Y 换算）
# 2. gdigrab 录制该屏幕区域（30fps，6 秒）
ffmpeg -y -f gdigrab -framerate 30 -t 6 -offset_x <X> -offset_y <Y> -video_size <W> <H> \
  -i desktop -c:v libx264 -pix_fmt yuv420p -movflags +faststart \
  game-research/<game-id>/screens/video/<SCR-ID>-<slug>.mp4
# 3. 录制期间在 ego-browser 中执行核心交互（点击/拖拽触发动画）
```

要点：
- 坐标换算：页面内元素 `getBoundingClientRect()` 得到视口坐标，加 `window.screenX + outerWidth - innerWidth` 等浏览器边框偏移得到屏幕绝对坐标；**录制前锁定窗口位置**（不拖动窗口）。
- 录制开始 → 立即执行核心交互脚本（ego-browser 触发动画）→ 6 秒后结束。
- 交互脚本应提前写好（与录屏并行触发，不抢录屏时机）。

### 方案 B：CDP 连续截图（备选，帧率受限）

`page.screenshot()` 循环间隔 ≥200ms（受截图耗时限制），适合低运动场景；一般场景用方案 A。

### 方案 C：游戏自带录制 / 引擎导出（如游戏支持）

优先级最高（画质与帧率原生），逐游戏评估。

## 六、验收清单

- [ ] 时长 4~6s、≥24fps、无卡顿掉帧
- [ ] 分辨率与资料包视口一致，画面无浏览器边框/无关元素
- [ ] H.264 yuv420p faststart，≤2MB
- [ ] 从画面稳定帧开始（无加载/空白帧）
- [ ] screens.json 已加 `video` + `videoBg`，validate PASS
- [ ] 站点 rail 首卡静音循环自动播放（ego-lite 实测 `playing:true`）
- [ ] 提交信息注明视频对应 SCR-ID

## 七、当前临时产出处置

- `antpixelpuzzle/screens/video/SCR-002-gameplay.mp4`（2fps/63KB）为**临时验证产出**：播放链路验证有效，画质不达标。
- 处置二选一（评审定）：a) 按方案 A 重录替换（推荐）；b) 暂留并在 screens.json `samplingNote` 标注"临时低帧率样本"。

## 八、引用

- appllama inline video 运行时实测：rail 首 tile `muted loop autoplay #t=0.1` + 主题色兜底 + `data-inline-video-state` 状态机
- 消费端实现：`gamelamma/src/components/ScreenRail.tsx`（rail 卡/灯箱 video 分支）、`ScreenDeck.tsx`（首页 deck）
- 契约：`packages/game-design-core/schemas/screen.schema.json`（screen.video/videoBg）、`gamelamma/schema.sql`（screens.video_path/video_bg）
- 采集流程：`.pi/skills/game-design-capture/references/capture-flow.md`（视频录制步骤待并入阶段 1 可选任务）
