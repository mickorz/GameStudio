# VALIDATION REPORT — ui-design-selftest（SCR-001 Runtime Validation Loop）

- research-hash: 73f466bf554d8dc6f9125784ef7b5360da8425919b8c2cb39c0867231f8f7e9d
- 渲染环境：Chrome headless（本机 390×844 视口，DPR 1）；原型为单文件 HTML+CSS+JS
- 检查清单：ART_DIRECTION 落地 / DESIGN_TOKENS 逐键一致 / SCREEN_DESIGN 布局与状态 /
  Fidelity Laws（分层·输入归属·动效门限）/ Anti-Slop

## Round 1

### 截图
- L1 线框：previews/L1-SCR-001.png（灰阶，信息层级）
- L2 高保真：previews/SCR-001.png（阶段 A 模态卡）
- L3 流程：previews/SCR-001-stage-B.png（场上引导）/ SCR-001-stage-C.png（完成交还）

### 检查记录

| 检查项 | 结果 |
| --- | --- |
| 主按钮荧光青 #22D3EE 系 + 深色文字 | 符合（视觉核查） |
| 面板深色半透明 + 圆角（描边色相截图分辨率下不可辨，以 CSS panelStroke 代码确证） | 符合 |
| eyebrow / 烧瓶图标 / 三步编号列表 | 符合 |
| Anti-Slop：无紫罗兰渐变、无玻璃拟态紫光、无 sparkle | 符合 |
| 跳过链接「稍后再学」可见性 | **finding F1：链接被裁切不可见** |

### F1 · 跳过链接裁切
- 位置：阶段 A 模态卡底部
- 预期：链接完整可见、热区 ≥44px
- 实际：inline-block 布局导致链接溢出卡片右缘（截图中不可辨）
- 严重度：中（影响逃生口可用性）
- 修正：改为 block + width 100% + margin auto 居中
- 复验：✅ 修复确认（截图复验 + 800px 宽幅实证链接居中）

### F2 · 「卡片右缘顶出屏幕」（误判排除）
- 视觉核查报告 390 宽截图中卡片右缘不可见
- 实证：800px 宽幅截图实测卡片左缘 80px / 右缘 720px——**10%/10% 完全对称居中**，
  几何无误；390 截图中的观感为视觉误判
- 处理：登记为误判排除，不改代码

## Round 1 结论

全部检查项闭环（1 项修复复验通过、1 项误判排除），无未处理 finding——**本轮闭环**。

## 遗留（不阻塞交付）

- 触屏真机热区（≥44px 物理像素换算 DPR 2）未在真机实测——assumption 标记
- 果冻实验体为 CSS 占位资产，真实玩法层集成由开发阶段完成

## Round 2 · T0 验收复验（4.3 评审 P0-1/P0-2，2026-12-17）

### P0-1 真实点击验证（评审要求：真实坐标点击，禁止合成事件证据）

- 根因确认（评审源码判断正确）：`.teaching` fixed 容器 Stage B 仍覆盖整页拦截点击——
  此前 stage C 截图用 `?stage=c` + `dispatchEvent` 合成事件绕过了命中检测，不构成证据
- 根因修复：Stage B 起对容器设 `pointer-events: none`（ring/hint 原本即 none），
  真实点击穿透到玩法层目标
- 验证工具：Chrome DevTools Protocol `Input.dispatchMouseEvent`（浏览器真实输入管线，
  经正常 hit-testing——即 ego-browser 类工具的底层实现），零合成 PointerEvent
- 结果（`dev-examples/batch44-t0/cdp-click-verify.mjs`，6/6 PASS）：
  1. 视口实测 390×844（Emulation 锁定）
  2. 真实点击「开始尝试」按钮中心 → Stage B（模态移除）✓
  3. Stage B 教学容器 pointer-events:none ✓（不再拦截）
  4. 目标环可见 ✓
  5. **真实坐标点击果冻中心 → Stage C 完成提示展示** ✓
  6. teaching 移除、控制权交还玩法层 ✓
- 真实交互截图：`dev-examples/batch44-t0/shots/stage-B-real-click.png`、`stage-C-real-click.png`
- 遗留：容器脚本对失败路径补 chrome 进程清理（防僵尸占 profile）

### P0-2 移动端截图裁切根因（评审要求的同源记录）

同一次采集中记录（`shots/metrics.json`）：

| 项 | 值 |
| --- | --- |
| `--window-size=390,844` 下 headless 实测 innerWidth×innerHeight | **504×714（不是 390×844！）** |
| Emulation.setDeviceMetricsOverride(390,844,DPR2) 后实测 | **390×844** ✓ |
| 截图实际尺寸（PNG IHDR，Emulation 口径重截） | **780×1688px = 390×844 @ DPR2** ✓ |

**结论**：P0-2 根因是 headless `--window-size` 视口不可靠（实测 504×714）——
此前 previews 确实不是 390 视口（评审对裁切的观察成立，但机制是视口偏差而非布局问题）。
修复：改用 CDP Emulation 精确锁定，previews 四张全部重截为 780×1688（390×844@2x）。

### 视觉复验（新口径预览）

L1/L2/stage B/C 四张重截后经视觉通道复核：布局层级、荧光青主色、目标环、
完成文案均正确呈现；无未处理 finding——Round 2 闭环。
