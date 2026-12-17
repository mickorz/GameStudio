---
name: game-ui-design
version: 0.1.0
display_name: 游戏 UI 设计
display_name_en: Game UI Design
description: >
  Turn a GAME_BRIEF plus a Research Package into an original game UI Design
  Package: art direction, architecture, per-screen specs, tokens, traceability,
  HTML/CSS interactive prototype with real rendered previews, and a validation
  report from an actual runtime check. Use when designing game UI that must be
  original (not a competitor reskin) and directly consumable by a development agent.
description_zh: >-
  把 GAME_BRIEF 与 Research Package 转化为原创游戏 UI Design Package：美术方向、
  架构、逐屏规格、设计变量、决策追溯、HTML/CSS 可交互原型与真实渲染预览，
  以及来自实际运行检查的验证报告。当需要设计必须原创（非竞品改版）且可直接
  交开发 Agent 消费的游戏 UI 时使用。
---

# 游戏 UI 设计（Game UI Design）

把研究知识转化为**原创**、**可见**、**可追溯**的游戏 UI。两条铁律：
1. **Research Package 是强制输入**——没有它不得开始设计（study before you draw）。
2. **视觉结果是必需产物**——只写文档自评设计好 = 未完成；必须真实渲染、截图、对照、修正。

**先定美术方向，再画界面**（顺序不可颠倒）：Research 提供设计规律（pattern, not pixels）；
本 Skill 负责原创表达。直接继承参考游戏的配色/布局/组件外观 = 竞品改版，违果。

## 六阶段流程

### 阶段 1 · 需求与研究成果综合
读 GAME_BRIEF.md 与 Research Package（references/research-consumption.md）：
- 明确设计目标、界面范围、玩法约束、目标平台
- 对 Research 的每条 pattern 建议，决定 **采用 / 修改采用 / 拒绝**（写入 TRACEABILITY）
- 原创决策允许独立来源（requirement / constraint / invention），但必须登记

### 阶段 2 · 原创美术方向 → `ART_DIRECTION.md`
先于一切界面设计确定：主题与世界观关键词、色彩体系（一个品牌主色 + 必要语义色 +
玩法专属色，每色声明用途）、材质与造型语言、字体策略、组件形状语言（圆角尺度成文）。
对照检查：与参考游戏（知识库样本）的美术语言**不得同族**。

### 阶段 3 · UI 架构 → `UI_ARCHITECTURE.md` + `SCREEN_LIST.md`
界面结构、导航关系、HUD 分层（DOM overlay / 世界空间 / 场景内，声明渲染顺序与遮挡）、
状态与游戏流程的关系、每个 Screen 的存在理由（对应需求或研究结论）。

### 阶段 4 · 详细设计 → `SCREEN_DESIGN.md` · `COMPONENT_SPEC.md` · `INTERACTION_SPEC.md` · `DESIGN_TOKENS.json`
逐屏布局（bounds 用相对坐标）、组件规格（props/状态/行为）、交互规范
（输入归属唯一、pointer 生命周期、穿透规则）、设计变量（机器可读 tokens，
值必须与原型实际使用的值一一对应）。

### 阶段 5 · 视觉设计稿与原型（三层，见 references/visual-pipeline.md）
- **L1 结构线框**：信息层级与布局（灰阶）
- **L2 高保真设计稿**：原创美术风格完整表达（previews/*.png，每目标 Screen 至少 1 张）
- **L3 交互原型**：HTML/CSS/TS 可交互（prototype/index.html 单文件起步）：
  导航、按钮反馈、HUD、状态切换；游戏场景用原创占位资产 + 模拟状态数据，
  **不实现完整游戏核心玩法**

### 阶段 6 · 设计评审与修正 → `TRACEABILITY.json` + `VALIDATION_REPORT.md`
Runtime Validation Loop（必须至少完整一轮）：
渲染原型 → 截图 → 对照 ART_DIRECTION / DESIGN_TOKENS / SCREEN_DESIGN 逐项检查 →
发现问题登记 → 修正 → 复验；停在「找不到缺陷」而非「看起来还行」。
TRACEABILITY 无孤儿决策（每个 decisionId 有 target，每个 target 至少一条 basis）。

## 交付自检（全过才算完成；机检部分跑 scripts/validate-design.mjs）

| # | 要求 | 验证方式 |
| --- | --- | --- |
| D1 | 新 Session 能仅凭 GAME_BRIEF + Research Package 重做本流程 | 文件自足性 |
| D2 | 原创美术方向成立且与参考样本不同族 | ART_DIRECTION + 对照检查 |
| D3 | 全部设计文档齐全且相互一致 | validate-design.mjs |
| D4 | 每个目标 Screen 有实际视觉预览 | previews/ 清单对照 SCREEN_LIST |
| D5 | 核心 UI 流程有可交互原型 | prototype/ 可打开可操作 |
| D6 | Tokens 与原型实际值一致 | validate-design.mjs（键值抽取比对） |
| D7 | 决策可追溯，原创决策有独立来源 | TRACEABILITY 结构校验 |
| D8 | 实际渲染验证 ≥1 轮 | VALIDATION_REPORT 含截图与检查记录 |
| D9 | 未修改 Research Package 与知识库 | 只读边界校验 |
| D10 | 产物可交独立开发 Agent 消费 | 文件化完备、无未标记模糊内容 |

## 硬性规则

1. 研究 / 知识库只读（与 Research Skill 同边界）
2. Anti-Slop：禁紫罗兰渐变 CTA、全卡片玻璃拟态、无理由 sparkle；一意图一标签；
   全状态周期是设计而非默认样式
3. 游戏 Fidelity Laws（HUD 分层显式声明、输入归属唯一、操作反馈与游戏状态同步、
   适配声明、暂停/结算一等状态、帧预算声明）逐屏检查——详见 references/design-laws.md
4. 动效：高频操作不加动效；UI 动效 <300ms 强 ease-out；游戏表现动画不受此限
5. 产物内不允许未标记的模糊内容——假设/开放问题/待确认必须显式标记
   （assumption / open-question / needs-confirm）
