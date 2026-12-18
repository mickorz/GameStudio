# Batch 4.4 执行计划（三组对照实验 · T0~T7）

> 冻结依据：4.3 评审（T0~T7 裁决）+ 本计划（T0 已完成部分随本计划登记）
> 实验方案本体：dev-docs/design/2026-12-17-batch4-4-ab-test-plan.md（含数据基线条款）

## T0 · 原型验证问题修复 ✅（2026-12-17）

### T0-1 真实点击（P0-1）
- 根因确认并修复：`.teaching` Stage B 残留整页拦截 → 容器 `pointer-events:none`
- 验证：CDP `Input.dispatchMouseEvent` 真实输入管线（经 hit-testing，非合成事件）
  ——「开始尝试」→ Stage B、「果冻中心」→ Stage C 完成/交还，**6/6 PASS**
- 证据：`dev-examples/batch44-t0/cdp-click-verify.mjs` + `shots/stage-*-real-click.png`
- 评审禁止项复核：未使用 `?stage=c` / 合成 PointerEvent 作为交互证据 ✓

### T0-2 移动端截图口径（P0-2）
- 同源记录（shots/metrics.json）：`--window-size=390,844` 下 headless 实测
  **innerWidth 504×714**（≠390×844）——评审观察的"裁切"实为视口偏差
- 修复：`Emulation.setDeviceMetricsOverride(390,844,DPR2)` 精确锁定
- previews 四张重截：**780×1688px（390×844@2x）**，PNG IHDR 实测留档

## T1 · 知识库快照冻结 ✅（登记方法 + 当前示例）

- 方法：实验开始时点记录 `git rev-parse HEAD` + 每包 `computeFingerprint()`
  指纹清单（`dev-docs/design/2026-12-17-batch4-4-knowledge-snapshot.json`）
- 当前示例（生成时点）：commit `58832a3`、3 包 83 文件、指纹清单已生成
- 执行时点：T3 开跑前重新生成并登记（以当时 checkout 为准）
- 可用样本清单：以该快照下 discoverPackages PASS 为准（并行重组期间以 PASS 集合为准）

## T2 · GAME_BRIEF 冻结 ✅

- 冻结稿：`game-design/projects/coral-restoration/GAME_BRIEF.md`
  ——原创游戏《珊瑚礁修复站》，五界面范围（主界面/关卡选择/核心玩法/新手教学/结算），
  **不含任何参考游戏提示**（三组分发时去除本状态行以上元信息）
- 冻结后任何组不得要求修改 BRIEF；发现歧义按各组自行理解处理并记录

## T3 · 三个独立 Session 生成（待执行）

- 每组一个全新 Session；A/B 组环境不注入 GameStudio Skill/MCP；
  C 组加载 Research + Design Skill 与 MCP（快照 commit）
- 记录：Session 隔离声明、生成耗时、Token 消耗、交互过程异常

## T4 · 真实浏览器运行与截图（待执行）

- 三组原型各自 headless 真实渲染 + 流程走查截图（口径：390×844@2x，
  Emulation 锁定——沿用 T0 验证过的 cdp-click-verify 模式）
- 交互可走通性检查（核心流程串联：主界面→选关→玩法→教学→结算）

## T5 · 匿名盲评（待执行）

- 5 界面 × 3 组匿名随机排序；五维权重（30/25/20/15/15，冻结版）逐维打分
- 评语留档；评审者不知组别

## T6 · 分析（待执行）

- 质量得分对比 + 成本（耗时/Token）对比 + C 组知识贡献归因
  （TRACEABILITY 引用了哪些快照知识、Research 发现了什么新知识）

## T7 · 定向改进（待执行，视 T6 结果）

## 遗留登记（4.3 评审 P1-3 + 并行冲突）

- validate-design 的语义性局限（D6 使用≠渲染/D7 语义一致性）由 T5 盲评人工补足
- E5 补链的蚂蚁 PAT-008 actions 在并行重组中覆盖，待资料包稳定后核对恢复
