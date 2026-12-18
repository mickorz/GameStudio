# Batch 4.4-T0/T1/T2 执行报告（原型验证修复 + 实验环境冻结）

> 完成日期：2026-12-17
> 依据：4.3 评审（88/100 有条件通过，T0 两项 P0 + T1/T2 准备）

## T0 · 原型验证问题修复 ✅

### T0-1 真实点击（P0-1）

- **根因确认**（评审源码判断正确）：`.teaching` fixed 容器 Stage B 残留整页拦截，
  真实点击无法命中果冻；此前 stage C 截图用 `?stage=c` + 合成事件绕过命中检测
- **根因修复**：Stage B 起容器 `pointer-events:none`（ring/hint 原本即 none），
  真实点击穿透到玩法层目标
- **验证**：CDP `Input.dispatchMouseEvent`（浏览器真实输入管线，经 hit-testing——
  即 ego-browser 类工具底层实现），零 JS 合成 PointerEvent：
  - 真实点击「开始尝试」按钮中心 → Stage B（模态移除、容器不拦截、目标环可见）✓
  - 真实坐标点击果冻中心 → 完成提示展示 → teaching 移除、控制权交还 ✓（6/6 PASS）
- 证据：`dev-examples/batch44-t0/cdp-click-verify.mjs` +
  `shots/stage-B-real-click.png`、`stage-C-real-click.png`、`metrics.json`（同源视口记录）

### T0-2 移动端截图口径（P0-2）

- 同源记录证实：`--window-size=390,844` 下 headless **实测 innerWidth 504×714**
  ——评审观察的「右侧裁切」实为视口偏差（此前 previews 全部是 504×714 渲染）
- 修复：`Emulation.setDeviceMetricsOverride(390,844,DPR2)` 精确锁定 +
  重截 previews 四张：**PNG IHDR 实测 780×1688px（390×844@2x）**
- 视觉复验（新口径四张）：布局/主色/目标环/完成文案正确呈现，Round 2 闭环

## T1 · 知识库快照冻结 ✅

- 方法：实验开始时点 `git rev-parse HEAD` + 每包 `computeFingerprint()` 指纹清单
  → `dev-docs/design/2026-12-17-batch4-4-knowledge-snapshot.json`
- 当前示例：commit `58832a3`，3 包 83 文件指纹已生成
- 执行纪律：T3 开跑前重新生成登记；期间并行重组不影响实验（以 PASS 集合为准）

## T2 · GAME_BRIEF 冻结 ✅

- `game-design/projects/coral-restoration/GAME_BRIEF.md`（冻结稿）：
  原创《珊瑚礁修复站》——五界面范围（主界面/关卡选择/核心玩法/新手教学/结算），
  **不含任何参考游戏提示**；三组分发时去除冻结元信息
- 附加条款：冻结后任何组不得要求修改 BRIEF；歧义按各组自行理解处理并记录

## 执行计划固化

`dev-docs/design/2026-12-17-batch4-4-execution-plan.md`：T0 完成、T1/T2 冻结登记、
T3（三独立 Session 生成）→ T4（真实浏览器运行截图，沿用 T0 的 CDP Emulation 模式）→
T5（匿名盲评）→ T6（质量/成本/归因分析）→ T7（定向改进）。

## 遗留登记

- E5 补链的蚂蚁 PAT-008 actions 在并行重组中被覆盖——待资料包稳定后核对恢复
- validate-design 语义性局限（P1-3）由 4.4-T5 盲评人工补足（不重构）
