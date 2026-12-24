**You:**

我最近在研究怎么给thress.js的游戏宣传录视频，看一下这个项目怎么实现的[https://github.com/doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) 能否参考

* * *

**ChatGPT:**

这个项目非常值得参考。尤其是你现在已经拥有 **Three.js 游戏源码，可以直接在本地启动游戏**，它提供了一条比传统浏览器实时录屏更有潜力的技术路线。

我看了 [github.com](https://github.com/doorlessai/explainer-video?utm_source=chatgpt.com) 的核心源码、架构文档、Skill 和视频渲染管线。

## 一、这个项目究竟做了什么？

它本质上是一个**基于代码的视频生产引擎 + AI 视频导演 Skill + 视频风格模板库**，而不是传统的 AI 视频生成工具。

GitHub Stars

**5,919**

视频模板

**132**

开源协议

**MIT**

当前版本

**4.0.0**

---

截至 2026-12-24，从 GitHub 仓库及 package.json 获取。

(Three.js) · (Canvas) · (Playwright) · (FFmpeg) · (Agent Skill) · (MCP)

[doorlessai.github.io](https://doorlessai.github.io/explainer-video/?utm_source=chatgpt.com)

它的核心思路是：

**不使用视频大模型生成游戏画面，而是直接通过代码控制画面，再将画面渲染成视频。**

这与 Three.js 游戏的技术底座天然契合。

## 二、它是如何实现视频录制的？

最值得参考的是它的 **Deterministic Frame Capture（确定性逐帧渲染）**，与你之前研究的 Midscene.js + ego-browser 实时录屏有本质区别。

**传统实时录屏**

F1

F2

丢帧

F4

丢帧

F6

游戏运行速度由真实时间决定

机器卡顿可能导致视频不流畅

---

**Explainer Video 确定性逐帧渲染**

F1

0ms

F2

33ms

F3

67ms

F4

100ms

F5

133ms

F6

167ms

每一帧都有独立的目标时间

等待渲染完成后，再生成下一帧

逐帧模式不要求游戏达到实时运行速度，最终视频可以保持固定帧率。

### 1. 它的核心录制代码

位于：[github.com](https://github.com/doorlessai/explainer-video/blob/main/core/render/render-video.mjs?utm_source=chatgpt.com)

核心逻辑可以简化为：

```javascript
for (let frame = 0; frame < totalFrames; frame++) {
    const t = startTime + frame / fps;

    await page.evaluate(
        t => window.seekTo(t),
        t
    );

    const buffer = await page.screenshot({
        type: "jpeg",
        quality: 92
    });

    ffmpeg.stdin.write(buffer);
}
```

具体流程：

1. 使用 Playwright-Core 启动 Headless Chrome。
2. 加载包含 Three.js 的 HTML 页面。
3. 通过 `capture=1` 进入录制模式。
4. 通过 `window.seekTo(t)` 控制场景时间。
5. 对当前页面截图。
6. 将图片通过管道直接传输给 FFmpeg。
7. 编码成 H.264 MP4。

**假设要录制一个 20 秒、60 FPS 的游戏宣传视频，就生成 1200 张画面。**

即使电脑花了两分钟才渲染完这 1200 张画面，最终视频仍然是 20 秒、60 FPS。

这个能力非常适合包含大量粒子、物理效果、阴影和后处理特效的 Three.js 游戏。

### 2. 浏览器本身就是视频渲染器

它并没有重新开发一套视频渲染引擎，而是充分利用浏览器的渲染能力。

**Chrome 浏览器**

Canvas 2D 层

字幕、粒子、转场、宣传文案

DOM / CSS / SVG 层

UI、文字、图标、信息展示

Three.js / WebGL 层

3D 模型、场景、动画、灯光、摄像机

↓

**Playwright 页面截图**

↓

**FFmpeg 视频编码**

MP4 + WebP 动态预览 + 封面

对应源码：[github.com](https://github.com/doorlessai/explainer-video/blob/main/core/runtime/stage.js?utm_source=chatgpt.com)。

这种分层结构对你的游戏尤其有用，因为你目前的 Three.js 游戏本身也是 DOM + WebGL 的混合结构。

## 三、哪些模块值得直接参考？

| 源码模块 | 功能 | 参考价值 |
| --- | --- | --- |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/core/render/render-video.mjs?utm_source=chatgpt.com) | 确定性逐帧渲染、视频导出 | (极高) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/core/runtime/stage.js?utm_source=chatgpt.com) | 时间控制、渲染层、横竖屏 | (极高) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/core/runtime/cinema.js?utm_source=chatgpt.com) | 分镜、字幕、转场 | (极高) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/skills/explainer-video/SKILL.md?utm_source=chatgpt.com) | AI 视频生产工作流 | (极高) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/skills/explainer-video/references/director-playbook.md?utm_source=chatgpt.com) | 视频导演规范 | (极高) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/core/render/readcheck.mjs?utm_source=chatgpt.com) | 视频画面自动化质检 | (高) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/core/build-film.mjs?utm_source=chatgpt.com) | 完整视频构建管线 | (高) |
| [github.com](https://github.com/doorlessai/explainer-video/tree/main/styles?utm_source=chatgpt.com) | 132 种视频风格模板 | (高) |
| [github.com](https://github.com/doorlessai/explainer-video/tree/main/core/audio?utm_source=chatgpt.com) | 旁白、音轨混合、响度处理 | (按需参考) |
| [github.com](https://github.com/doorlessai/explainer-video/blob/main/core/mcp/server.mjs?utm_source=chatgpt.com) | 风格查询、预览工作台 | (中等) |

值得注意的是，它当前的 MCP 主要提供风格查询和工作台能力，实际视频渲染还是通过 CLI 或 JS 函数完成的。

## 四、能不能直接应用到现有 Three.js 游戏？

**不能完全直接使用，但只要你能修改游戏源码，就具备很好的改造条件。**

最大的区别是时间控制机制。

Explainer Video 的场景：

```javascript
render(t) {
    object.rotation.y = t * 0.5;
    camera.position.x = Math.sin(t);
    renderer.render(scene, camera);
}
```

任意时刻调用 `render(5)`，都可以得到第 5 秒的场景。

但是普通 Three.js 游戏通常这样运行：

```javascript
function animate() {
    requestAnimationFrame(animate);

    const dt = clock.getDelta();

    updateGame(dt);
    updatePhysics(dt);
    updateParticles(dt);

    renderer.render(scene, camera);
}
```

游戏的当前画面依赖之前发生的物理碰撞、玩家操作和游戏状态。因此不能简单地修改时间参数就跳转到任意一帧。

### 我建议增加一个游戏拍摄模式（Capture Mode）

在正常游戏模式之外，添加一套专门用于视频录制的控制接口。

**Three.js Game Runtime**

共享游戏逻辑、物理、模型和特效

↓

**正常游戏模式**

---

真实时间驱动

玩家操作

实时物理计算

requestAnimationFrame

↓

**Capture Mode**

---

固定步长驱动

脚本控制操作

随机种子与状态重置

逐帧渲染导出

建议统一封装一个 TypeScript 接口：

```typescript
interface GameCaptureAdapter {
    // 初始化指定游戏场景
    loadScene(sceneId: string): Promise<void>;

    // 重置游戏状态及随机种子
    reset(seed: number): Promise<void>;

    // 进入拍摄模式
    enterCaptureMode(): Promise<void>;

    // 模拟玩家操作
    dispatch(action: GameAction): void;

    // 按固定时间步长推进游戏
    step(deltaTime: number): void;

    // 设置宣传视频专用摄像机
    setCamera(camera: CameraConfig): void;

    // 渲染当前游戏画面
    render(): void;

    // 获取游戏状态
    getState(): GameState;

    // 退出拍摄模式
    exitCaptureMode(): void;
}
```

对有状态的游戏，可以采用固定步长模拟，例如物理以 120 Hz运行，视频以 60 FPS 输出，每渲染一帧就推进两个物理步长。如果要实现任意时间点跳转，再通过初始状态重放或者状态快照恢复实现。

这样后续你的 Three.js 游戏只要实现这个接口，就可以接入统一的视频制作平台。

---

## 五、与之前的 Midscene.js 录屏方案有什么区别？

| 对比项 | Ego-browser + Midscene | Explainer Video 思路 |
| --- | --- | --- |
| 游戏控制 | AI 模拟玩家操作 | 程序化时间线 |
| 录制方式 | 浏览器实时录屏 | 离线逐帧渲染 |
| 是否需要修改游戏 | 通常不需要 | 需要适配 |
| 帧率 | 受运行性能影响 | 可固定 30/60 FPS |
| 重复录制一致性 | 较低 | 满足确定性条件后较高 |
| 慢动作 | 后期处理 | 可以控制模拟时间 |
| 摄像机运镜 | 受游戏原始视角限制 | 可以直接控制 |
| 游戏 UI | 原始 UI | 可以隐藏或重新组织 |
| 适用场景 | 真实游戏体验采集 | 高质量游戏宣传片 |

**我建议两套方案都保留，而不是用新方案替代 Midscene。**

- Midscene 用于探索游戏、获取玩法、发现精彩操作、采集真实游戏流程。
- Capture Mode 用于复现精彩操作、控制镜头、制作高质量宣传视频。

探索过程中产生的操作记录可以转换为拍摄脚本，但需要额外实现操作记录和时间线转换能力。

## 六、举例：你的脆皮捏捏 Three.js 游戏

假设现在要制作一个 20 秒的解压游戏宣传片。

![NEU Wax Crackle Mini Dumpling Squishy
 – trendy](https://images.openai.com/static-rsc-4/I6Aupu7S3gc3hLtYIIVNITLy1HiP1yfvvQgYxxGN9qCc9aq5yraJ9RW7qFwRmv_-UUFeNKM0Ve58NZkr84vSA5b30mwAxRzpXNwbOZ9nVeiyCaykZNuqF-hlXvSvDUwMXNfRfyoY-kyrcMwDN1oDNb1oAPAX1vPav8of8iSPXCc?purpose=inline) · 00:00 – 00:03

**黄金三秒 · 碎裂特写**

摄像机贴近物体，玩家按压，外壳瞬间开裂，以最有冲击力的画面开场。

---

![Buy 2021 Hot Sales Sensory Squeeze Toys Colorful Changing Gel Stress Ball Color Changing Ball Stress Ball Toys from Shenzhen Laimeisi Silicon Industry Co., Ltd., China | Tradewheel.com](https://images.openai.com/static-rsc-4/ILEWGDTgYZzftM505pldKuSVA34mePwbftsFOCwCi2fiGjE3BQuHhsWN-Ti6ASPSiEYBh-ModdbGQ0kfUDad7pZw2NRTK6nQwX_xXDY9Lvzsv2Ayv4Mw9z_GWxGAUcbiAonbPSb66i-WhlpFeIdKNOkdbD2o032bigRFjJ_dGV0?purpose=inline) · 00:03 – 00:07

**玩法展示**

展示多种可捏物体，快速切换材质与造型。

---

![Creative Easter egg 3D render. Surprise egg concept Egg shell explosion. Minimal holiday contemporary art idea or inspiration.](https://images.openai.com/static-rsc-4/BW246xwsD7QOF1B2riCFgpp25N1ZE39qwupLk8qBbI1yeEoYW-z_PIyCKkeUJi7CsqlWZ-Z-tgIQeR6k3LTetKTRKqEINmSk-eIilbaapmJXpx5PMcbrEeG3XTdrHFkZWBIR8Cpaz0wy5d33C7E8KShDnX666qjHAHLHY92p3n_ntmTN89Llb-jlov87Z6tU?purpose=inline) · 00:07 – 00:12

**核心爽点 · 慢动作**

摄像机环绕，减慢游戏模拟速度，突出裂纹扩散和碎片飞溅。

---

![Casa Willy](https://images.openai.com/static-rsc-4/wp5fXgbQAXhDlHRyYFsGNcv5m9lI9QYVQNnAvdbBcruiLMSkNybE0jdwVYlAnivz3XboB6ofvO9mIeAZPfArL-pwfv76lgSbVRpSRgwW7jSaG4iZ0SB7fyOQpv0kMrkjBaIerg7GADEJdt_h3tcVaDenPh9fl-j7IMxzR8lE0K8?purpose=inline) · 00:12 – 00:17

**内容丰富度**

连续展示不同材质、不同物体和破坏效果。

---

![Mystery Dumpling Squishy – Viral Squishy Dumpling Toy](https://images.openai.com/static-rsc-4/a-Umm4qNQ44SmgZdBtpLnwNYSoMkimgLzzPlAEWHleHtjPD_IGGM0yfRgZXUzR_2gjWFqNuTmVJF146o_z4pI7UYSogKtFktyvyPITx5SVZIPvnTaYgnBDiJObvZf2DuDZkJbAJc24AXsj9rv8mx-_o_PWhTAvkppwzwMmfmxEo?purpose=inline) · 00:17 – 00:20

**品牌收尾**

游戏主体、游戏名称和试玩引导。

以上图片为分镜视觉方向参考，并非你的游戏真实截图。实际成片应使用游戏自身渲染的画面。

传统录屏很难精确实现上述的慢动作、摄像机特写和物理效果同步。

但如果直接控制 Three.js 的游戏运行时，这些都可以作为脚本参数实现。

## 七、我建议的游戏宣传视频工作流架构

结合你现有的 AIGameHot、GameStudio 和 pi-agentic-workflow，可以把它发展成为一套 **Game Video Studio（游戏视频制作工作台）**。

**Game Library**

游戏源码 · 启动地址 · 场景 · 素材 · 游戏需求文档

↓

**Game Explorer**

ego-browser + Midscene.js

探索玩法、采集操作、识别游戏亮点

↓

**AI Video Director Skill**

宣传目标 · 分镜脚本 · 镜头设计 · 节奏编排

↓

**Video Timeline**

游戏操作轨 · 摄像机轨 · 字幕轨 · 特效轨 · 音频轨

↓

**Game Capture Engine**

Three.js Capture Adapter + Playwright 逐帧渲染

↓

**Video Post-Production**

FFmpeg · 转场 · 音轨混合 · 字幕合成

↓

**Video QA**

黑帧、静止帧、文字遮挡、帧率、画面质量、音画同步

↓

9:16

短视频

16:9

宣传片

WebP

动态预览

你之前定义的视频制作方法是音乐先行、黄金三秒、镜头踩点、高潮呈现最精彩的游戏画面。它们也可以固化到 Video Director Skill 和 Timeline 中，而不只是作为提示词存在。

## 八、另一个值得学习的地方：视频模板库

这个项目不是每次都让 AI 从零编写视频，而是把视频风格封装成可复用的资产。

例如：

```text
styles/
├── iphone-spatial-reel/
│   ├── STYLE.md
│   └── demo/
│       └── index.html
├── bento-keynote/
├── cyberpunk-glitch/
└── ...
```

每个 `STYLE.md` 中会定义：

- 美术风格
- 色彩与材质
- 分镜结构
- 摄像机运镜
- 字幕设计
- 转场效果
- 横竖屏构图规范
- 禁止出现的设计问题

我认为你完全可以建立一个专门针对游戏的 **Game Trailer Style Library**。

![ASMR Squishy Slicing Generators Gemini Image Prompt | PromptBase](https://images.openai.com/static-rsc-4/Kjh6XHJIWhNHgbdRwGhncmUpn6dXNF9xSAH-0XM-O8Do0tg2OgnH-Rw-QapztzAo1Fbu36Y2iA6WU45wDRHYJ2Wajc8oBB4U9oOceq_OtqVIH04RawAldT3AiQs2NlkqVMM4AHR44JDSJd3z9_O_phaa3gv6Dp0TWeixKUWj_zI?purpose=inline)

**ASMR 解压风格**

微距特写、慢动作、材质反馈

![DesignVille for Android - Download the APK from Uptodown](https://images.openai.com/static-rsc-4/UzHBKcr-E58c11zLvEbxcEkpTW2rUextnuKre2PH-ZcjmYih8N9P5KhmaUKvVBcSdlf-NZUUAjJmMXzU6R8p6UcWilLZvsIPjZgfC3N6XcaDx0BLadil0L0iTMw_KTvB-3lurjGpfn5dNJsjl3cXEyOMelJOxWVzyTX96lDVfxM?purpose=inline)

**休闲益智风格**

连续操作、快速解谜、成功反馈

![GLOW PRODUCTION | Animation & Games](https://images.openai.com/static-rsc-4/SNYq_wbFHz8b8NyPU5gGJdhKYnVS_Gd86L2wX914lwvHo_S_SKQykAm3Tr67NkqJB-G5CDumhfi7I2VWoD8IDwj2m9YhXcan8vbp5iCNQ7sRCv6I55-jig_WcATPPWNgROhpo7xDj7qQXcnUFhMR3IzKvsBjL-D_vFYYJ2j1DHA?purpose=inline)

**动作爽感风格**

高速剪辑、技能释放、冲击感

![Isometric Video Games Designs Midjourney Prompt | PromptBase](https://images.openai.com/static-rsc-4/Jkbce-f_0WX9S4OvyOmVjaH3U1dO_q35O0tlgeynFbuA1Yh2Z9HOCyehRC258CrIc8BQS2AdDSL0QHya8c977yZchPgOWDgVDYwRHqOg4liGEeUEiCN23pMWOM2iXqGA-j-cjDxtP8U4mttV6Ae0ZAu0whdmo2EA7jF82qKPIhk?purpose=inline)

**治愈经营风格**

平滑运镜、成长变化、氛围呈现

![Samsung launches immediate counter-campaign against iPhone Duo | News - Gameforce Mobile](https://images.openai.com/static-rsc-4/-935bcftipFDSLjEzcHyRUuvk2z3RHNO1dSIotbTy3kBobvvE8tVEmD4cXNVhvfIt3Im6JZ1gx9agjnpy_hLzkKyjWa_JzYc9For3tGtZlIydDecNiPgZyJ4cpe1InfcVKHDWTvVorXaz5zPYMJH71KmxzlnaptpYuQ_rui3q5E?purpose=inline)

**3D 游戏展示风格**

设备展示、界面特写、空间运镜

![LASERBREAK 3 - Physics Puzzle para Android & iOS - MiniReview](https://images.openai.com/static-rsc-4/BSGMbON7w5JpvIqgqgzYHCZP8RPI17ZA6GO-p-imxFhmWzATCAS48YaBQIh1NhNZoZ3ebS3a2bwWtkZ7sZBU7FkSfCYAJfTuBiFJkxDXKxiz_U_fIcApQ34iEI3wAGH9zcazNGSNSAGj7voobkzg3J2SpAsN51GCv51ODNQcdM0?purpose=inline)

**挑战悬念风格**

失败挑战、逆转、通关高潮

未来 AI 可以根据游戏类型自动选择宣传视频模板。

这与之前你研究的 Style Library 本质上是同一套产品思路，只不过这里复用的是视频导演与制作风格。

## 九、最小 MVP 实施计划

暂时不要开发完整的视频编辑器，也不要移植全部 132 个模板。优先验证高质量游戏画面能否稳定地自动生成。

| 阶段 | 任务 | 验收标准 |
| --- | --- | --- |
| P0 | 跑通 explainer-video 原项目 | 成功导出一个 1080p MP4 |
| P1 | 给自有脆皮捏捏游戏接入 Capture Adapter | 能通过代码控制游戏场景及操作 |
| P2 | 实现固定步长逐帧渲染 | 成功导出 10 秒、60 FPS 游戏视频 |
| P3 | 添加摄像机控制 | 支持特写、环绕、拉近、慢动作 |
| P4 | 实现分镜 JSON 协议 | 一个 JSON 文件可以驱动完整拍摄 |
| P5 | 封装 Game Trailer Skill | AI 可以编写分镜并调用渲染工具 |
| P6 | 添加视频质检与后期合成 | 自动输出完整竖屏宣传视频 |

第一阶段可以直接在你的 Windows 环境尝试：

```bash
git clone https://github.com/doorlessai/explainer-video.git
cd explainer-video
npm install
npm run serve
```

测试竖屏视频导出：

```bash
node core/render/render-video.mjs iphone-spatial-reel --aspect 9:16 --fps 60 --out out/demo.mp4
```

需要本地 Chrome/Chromium 和 FFmpeg。如果生成 WebP 或执行图像质检，还会涉及 Python、Pillow、NumPy 等依赖。

## 十、最终建议

从你的长期发展方向来看，我不建议直接 Fork 这个项目作为游戏宣传视频平台的底座，而是提取它的五项设计：

1. **确定性逐帧渲染引擎**
2. **可编程分镜时间线**
3. **AI 视频导演 Skill**
4. **视频风格模板库**
5. **自动化视频质量检测**

在此基础上，自行增加针对游戏的 Capture Adapter 和游戏状态控制能力。

需要注意，本次分析基于实际仓库源码的静态审查，尚未在你的本地游戏上验证。另外，原项目的画面质检属于抽样检测，并不能证明所有帧都正确；游戏物理、随机数、异步加载及音画同步也需要专项验证。

**最重要的转变是：不要仅仅把 Three.js 游戏当作被录屏的对象，而是把它本身当作一个可编程的 3D 电影拍摄引擎。**

你拥有游戏源码，这是实现这条技术路线最大的优势。

* * *

**You:**

我觉得核心 是怎么给一个现有的游戏，进行分析，并适配出对应的**Capture Mode**

* * *

**You:**

我觉得核心 是怎么给一个现有的游戏，进行分析，并适配出对应的**Capture Mode**

* * *

**ChatGPT:**

我认同。前面提到的逐帧渲染、分镜、FFmpeg、视频剪辑，其实都是相对标准化的能力。

**真正有技术壁垒的是：如何让 AI Agent 分析一个陌生的 Three.js 游戏，并自动将它改造成一个可编程、可控制、可重复拍摄的游戏运行时。**

我建议把这个能力单独作为一个项目来研究，暂时命名为 **Game Capture Adapter**。

# 一、重新定义核心目标

输入任意一个拥有修改权限的 Three.js 游戏源码，经过一套 Agent Skill 工作流，自动生成该游戏对应的 Capture Mode。

物理解压游戏

休闲益智游戏

3D 动作游戏

↓

**Game Capture Adapter Skill**

源码分析 → 运行时探测 → 适配设计 → 代码改造 → 自动验证

↓

**标准 Capture Mode API**

场景控制

时间控制

操作控制

状态控制

镜头控制

画面输出

↓

**统一游戏宣传视频渲染引擎**

不需要了解具体游戏的内部实现

最终，视频制作 Agent 不需要理解每一个游戏的源码，只需要理解标准化的 Capture API 和该游戏暴露出来的能力清单。

# 二、核心架构：通用 SDK + 游戏专属适配器

我不建议让 AI 针对每个游戏重新编写完整的 Capture Mode。

应该分成三层。

**L3 · Capture SDK**

通用层 · 所有游戏共享

- 虚拟时钟
- 固定步长调度器
- 输入事件调度
- 随机种子管理
- Capture API 协议
- 状态与事件记录

↓

**L2 · Game-specific Adapter**

适配层 · 由 AI 分析源码后生成

- 绑定游戏循环
- 绑定物理系统
- 绑定玩家操作
- 绑定 Three.js Camera
- 绑定游戏场景和状态
- 提供游戏专属动作

↓

**L1 · Original Game**

原始游戏 · 尽量少改动

(游戏逻辑) · (物理系统) · (3D 场景) · (UI) · (动画特效)

这样，同样是 Three.js 游戏，不管其内部代码结构如何变化，外部录制工具使用的始终是同一套 SDK 协议。

**通用能力由 SDK 实现，差异化能力由 Agent 生成。**

# 三、AI 应该如何分析一个陌生游戏？

我认为不能只是让 AI 阅读代码，然后直接修改游戏。应该建立一套结构化的源码分析规范。

## Step 1：游戏运行时架构分析

首先识别游戏的关键控制点。

| 分析模块 | 需要发现的内容 |
| --- | --- |
| 启动系统 | 游戏入口、初始化方法、资源加载完成条件 |
| 游戏循环 | requestAnimationFrame、setAnimationLoop、update 方法 |
| 时间系统 | Clock、deltaTime、performance.now、定时器 |
| 渲染系统 | Renderer、Scene、Camera、EffectComposer |
| 物理系统 | Rapier、Cannon、Ammo 或自定义物理 |
| 输入系统 | Pointer、Touch、Keyboard、Raycaster |
| 状态系统 | 游戏状态机、关卡、分数、胜负条件 |
| 动画系统 | AnimationMixer、Tween、GSAP、粒子 |
| 随机系统 | Math.random、随机种子、随机生成逻辑 |
| UI 系统 | DOM、Canvas UI、HUD、弹窗 |
| 音频系统 | Web Audio、音效事件、游戏原有音频 |
| 生命周期 | 开始、暂停、继续、重置、销毁 |

输出一份结构化分析文档：

```text
capture-analysis/
├── RUNTIME_ARCHITECTURE.md
├── GAME_LOOP_ANALYSIS.md
├── TIME_SOURCE_INVENTORY.md
├── INPUT_SYSTEM_MAP.md
├── SCENE_STATE_MAP.md
├── CAMERA_RENDER_MAP.md
└── runtime-map.json
```

这里特别重要的是：**每一个分析结论都必须能够追溯到真实的源码文件、函数及调用关系。**

不能让 AI 凭猜测生成适配代码。

## Step 2：动态运行时探测

静态代码分析还不够。

利用你已经在研究的 ego-browser，在实际运行游戏时验证源码分析结果。

**静态分析**

代码、AST、函数调用关系

- 游戏循环在哪里
- 输入如何传递
- 游戏状态如何更新

**动态分析**

ego-browser、运行时探针

- 哪些函数实际执行
- 哪些对象实际创建
- 操作产生哪些状态变化

↓

**经过运行时验证的控制点清单**

例如：

- 暂停游戏循环之后，是否还有粒子在持续运动？
- 禁用自动渲染后，手动调用 render 是否能输出正确画面？
- 游戏重新开始后，状态是否完全重置？
- 模拟 Pointer 操作，是否真的能触发对应游戏逻辑？
- 修改 Camera 后，游戏下一帧是否会自动覆盖 Camera 参数？

这些都是 Capture Mode 能否成立的关键。

# 四、不是所有游戏都需要同一种改造策略

我建议适配 Skill 首先判断游戏的可改造程度，再选择策略。

| 策略 | 改造方式 | 使用场景 |
| --- | --- | --- |
| A：外部接管 | Hook 游戏循环、虚拟时钟、输入事件 | 游戏架构简单 |
| B：桥接适配 | 暴露内部对象和关键控制函数 | 模块化 Three.js 游戏 |
| C：运行时重构 | 拆分更新、物理和渲染循环 | 游戏逻辑与渲染高度耦合 |
| D：实时录制降级 | 保留原始游戏循环，进行实时操作录制 | 无法可靠接管时间的游戏 |

对于有完整源码的游戏，**优先采用 B 方案，必要时局部使用 C 方案。**

不建议一上来就全局劫持 `Date.now()`、`Math.random()` 或 `requestAnimationFrame()`。这些做法虽然看起来通用，但很可能影响资源加载、第三方库、UI 动画甚至游戏正常运行。

# 五、Capture Mode 的八项原子能力

这是整个适配工作的核心需求基座。

**CAP-01 · 时间控制**

暂停真实时间驱动、固定步长推进、慢动作、单帧执行、独立模拟时间。

---

**CAP-02 · 游戏操作控制**

模拟点击、拖拽、滑动、多指操作，以及游戏专属动作。

---

**CAP-03 · 场景控制**

直接启动指定关卡、指定玩法场景、指定游戏物体。

---

**CAP-04 · 摄像机控制**

摄像机定位、目标跟随、FOV、旋转、推拉、独立拍摄镜头。

---

**CAP-05 · 游戏状态控制**

读取状态、重置状态、固定初始状态，可选的快照与恢复能力。

---

**CAP-06 · UI 控制**

隐藏 HUD、操作提示、菜单和弹窗，获得纯净游戏画面。

---

**CAP-07 · 渲染控制**

手动渲染、设置分辨率、画面比例、等待渲染完成。

---

**CAP-08 · 游戏事件观测**

记录碰撞、得分、碎裂、通关、特效触发、音效触发等事件。

正式编写需求时，这八项应该作为母需求，继续拆分成细粒度原子需求，而不是只停留在八个接口层面。

# 六、最关键的设计：游戏专属能力发现

不同游戏的操作并不一样。

例如：

| 游戏类型 | 专属动作 |
| --- | --- |
| 脆皮捏捏 | 按压物体、增加压力、释放、新建物体 |
| 切割类游戏 | 选择切割目标、移动刀具、执行切割 |
| 物理益智游戏 | 拖动、释放、触发机关 |
| 拼图游戏 | 选择拼图块、拖动到指定区域 |
| 跑酷游戏 | 跳跃、滑行、移动 |

所以除了统一的 Capture API，还需要一个 **Game Capture Manifest（游戏拍摄能力清单）**。

例如，给脆皮捏捏游戏生成：

```json
{
  "gameId": "crispy-squishy",
  "engine": "three.js",
  "captureVersion": "1.0.0",
  "capabilities": {
    "fixedStep": true,
    "cameraControl": true,
    "seededReset": true,
    "stateSnapshot": false,
    "hideHUD": true
  },
  "scenes": [
    {
      "id": "gameplay",
      "description": "核心按压玩法"
    }
  ],
  "actions": [
    {
      "id": "press",
      "description": "按压目标物体",
      "parameters": {
        "x": "number",
        "y": "number",
        "pressure": "number"
      }
    },
    {
      "id": "release",
      "description": "释放按压"
    },
    {
      "id": "spawnObject",
      "description": "生成新的可按压物体"
    }
  ],
  "events": [
    "object.pressed",
    "shell.cracked",
    "shell.broken",
    "fragment.spawned"
  ]
}
```

这是一个示意契约，并非已经从你的游戏源码中提取的实际接口。

有了这个 Manifest，视频导演 Agent 即使没有阅读游戏源码，也能知道这个游戏支持哪些拍摄操作。

类似 MCP Tool Discovery 的思路。

# 七、游戏改造前后的代码结构

假设有一个普通 Three.js 项目：

```text
game/
├── src/
│   ├── main.ts
│   ├── Game.ts
│   ├── Physics.ts
│   ├── Input.ts
│   └── Renderer.ts
└── package.json
```

适配之后：

```text
game/
├── src/
│   ├── main.ts
│   ├── Game.ts
│   ├── Physics.ts
│   ├── Input.ts
│   ├── Renderer.ts
│   │
│   └── capture/
│       ├── index.ts
│       ├── GameCaptureAdapter.ts
│       ├── SceneAdapter.ts
│       ├── InputAdapter.ts
│       ├── CameraAdapter.ts
│       ├── StateAdapter.ts
│       └── manifest.json
│
├── capture-tests/
│   ├── lifecycle.test.ts
│   ├── deterministic.test.ts
│   ├── replay.test.ts
│   └── regression.test.ts
│
└── capture-analysis/
```

游戏仍然可以正常启动，只是在指定参数下启用拍摄模式：

```text
http://localhost:5173/
```

正常游戏。

```text
http://localhost:5173/?capture=1
```

拍摄模式。

在拍摄模式下暴露统一的浏览器接口：

```typescript
interface CaptureAPI {
    ready(): Promise<void>;

    getManifest(): CaptureManifest;

    loadScene(id: string): Promise<void>;

    reset(seed: number): Promise<void>;

    dispatch(
        actionId: string,
        params: unknown
    ): Promise<void>;

    step(deltaTime: number): Promise<void>;

    render(): Promise<void>;

    setCamera(config: CameraConfig): void;

    getState(): GameState;

    setHUDVisible(visible: boolean): void;
}
```

外部只需要通过 `window.__GAME_CAPTURE__` 就可以控制游戏。

# 八、最难的技术问题：时间接管

我觉得首个 POC 应该重点验证这个问题，而不是关注视频效果。

- [ ] 正常游戏
- [x] Capture Mode

**Capture Scheduler**

外部程序控制虚拟时间

↓

**Game Update**

固定模拟步长，例如 1/120 秒

↓

Physics

Animation

Particles

↓

**Three.js Render**

由录制程序明确触发

↓

**Capture Frame**

完成当前帧后才推进下一帧

需要把原始的：

```typescript
function animate() {
    requestAnimationFrame(animate);

    const dt = clock.getDelta();

    game.update(dt);
    physics.update(dt);
    renderer.render(scene, camera);
}
```

改造成可以独立控制的结构：

```typescript
function simulate(dt: number) {
    game.update(dt);
    physics.update(dt);
}

function render() {
    renderer.render(scene, camera);
}
```

正常模式：

```typescript
function animate() {
    requestAnimationFrame(animate);

    simulate(clock.getDelta());
    render();
}
```

拍摄模式：

```typescript
capture.step = (dt) => {
    simulate(dt);
};

capture.render = () => {
    render();
};
```

上述只是最简单的改造示意。实际还要识别独立动画时钟、物理子步长、异步任务、事件队列等，保证没有系统偷偷使用真实时间。

**只有成功接管整个游戏的模拟时间，确定性逐帧录制才能真正实现。**

# 九、将整个适配过程做成 Skill Workflow

结合你现在的 pi-agentic-workflow 和 Durable 执行体系，我建议不要只做一个大型 Skill，而是由多个职责清晰的 Skill 组成工作流。

01 · **game-intake**

识别引擎、构建方式、启动入口

↓

02 · **game-runtime-analysis**

提取游戏运行时架构与控制点

↓

03 · **game-runtime-probe**

浏览器运行验证、动态探针

↓

04 · **capture-gap-analysis**

分析当前游戏与 Capture 规范的差距

↓

05 · **capture-adapter-design**

生成适配方案、接口和修改清单

↓

06 · **capture-adapter-implement**

实施 SDK 接入和游戏专属改造

↓

07 · **capture-capability-extract**

提取游戏专属动作及 Manifest

↓

08 · **capture-validation**

确定性、操作、渲染、正常模式回归

↓

09 · **capture-package**

输出可录制游戏及标准化能力清单

每个阶段都有明确的输入、输出文档、验收标准，并且能够独立执行和断点恢复。

这和你之前做的游戏模板需求基座工作流很相似。但这里的目标不是生成新游戏，而是**让已有游戏具备可编程拍摄能力**。

# 十、如何验证 AI 适配成功？

这个阶段必须有硬性验收标准，不能只是 AI 汇报说已经支持 Capture Mode。

| 编号 | 验收项 | 通过条件 |
| --- | --- | --- |
| T01 | 原始游戏启动 | 正常模式不受影响 |
| T02 | 拍摄模式启动 | Capture API 正确注册 |
| T03 | 游戏暂停 | 等待真实时间后，模拟状态没有变化 |
| T04 | 单步推进 | 模拟状态仅按指定时间推进 |
| T05 | 固定随机种子 | 相同初始条件下随机序列一致 |
| T06 | 操作执行 | 标准操作能触发真实游戏行为 |
| T07 | 重复回放 | 相同输入序列产生一致的关键游戏状态 |
| T08 | 摄像机控制 | 镜头参数不会被游戏循环意外覆盖 |
| T09 | UI 控制 | 隐藏 UI 后不影响游戏玩法 |
| T10 | 场景重置 | 不残留上一次录制的状态 |
| T11 | 视频输出 | 能逐帧导出连续、有变化且正确的画面 |
| T12 | 原始玩法回归 | 原有核心玩法验证通过 |

其中确定性验证建议分成三个等级：

- **D1 行为确定性**：相同操作产生相同的玩法结果。
- **D2 状态确定性**：关键游戏状态在相同模拟时间上一致。
- **D3 视觉确定性**：相同时间点的画面在规定误差范围内一致。

不必一开始就追求跨操作系统、跨 GPU 的像素级一致性，但 D1 和 D2 应作为确定性录制模式的基础验收条件。

# 十一、建议的工程结构

可以先在 GameStudio 下作为独立模块验证，成熟后再抽取到其他项目使用。

```text
packages/
├── game-capture-sdk/
│   ├── clock/
│   ├── scheduler/
│   ├── input/
│   ├── protocol/
│   └── events/
│
├── game-capture-analyzer/
│   ├── static-analysis/
│   ├── runtime-probe/
│   └── capability-discovery/
│
├── game-capture-validator/
│   ├── deterministic/
│   ├── replay/
│   └── regression/
│
└── game-capture-renderer/
    ├── browser/
    ├── frame-capture/
    └── ffmpeg/

skills/
└── game-capture-adapter/
    ├── SKILL.md
    ├── references/
    ├── templates/
    ├── scripts/
    └── workflows/
```

其中最值得参考 Explainer Video 的是最后一个 `game-capture-renderer`。

而前面三个 package，特别是 Analyzer 和 Adapter Skill，才是你需要自主研发的核心能力。

# 十二、第一阶段应该验证什么？

建议选择三个不同复杂度的自有游戏作为 Golden Sample。

| 样本 | 类型 | 主要验证目标 |
| --- | --- | --- |
| Sample A | 简单 Three.js 动画小游戏 | 时间接管、渲染接管 |
| Sample B | 脆皮捏捏 | 物理、粒子、输入、镜头控制 |
| Sample C | 多关卡交互游戏 | 场景切换、状态重置、操作回放 |

推进顺序：

1. **人工完成第一个游戏的 Capture Mode**，建立标准实现。
2. 从人工适配过程中提炼通用 SDK 和适配规范。
3. 编写 Agent Skill，让 AI 自动适配第二个游戏。
4. 使用第三个陌生游戏做盲测，验证 Skill 的泛化能力。
5. 根据失败情况完善分析规则和自动验收体系。

目前这些属于拟定架构，还没有在你的实际游戏源码中验证。我也不建议现在就承诺任意 Three.js 游戏都能够自动完成确定性适配。

**第一阶段不要做视频编辑器，不要做风格库，也不要做复杂的宣传片。唯一目标就是验证：AI 能否把一个现有游戏自动改造成符合统一 Capture Contract 的可拍摄游戏。**

一旦这个能力验证成功，后面的宣传视频生产、精彩操作回放、游戏自动化测试、玩法演示、游戏截图采集，都可以复用同一套底座。