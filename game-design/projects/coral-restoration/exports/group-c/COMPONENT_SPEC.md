# COMPONENT_SPEC · 可复用组件规格

> props / 状态 / 行为。原型即行为的可运行演示；开发 Agent 以本文 + prototype 一起消费。

## 1. PrimaryButton（pill CTA）
- props: `label`, `onTap`, `variant: solid|outline`, `subLabel?`（按钮内副文案，如解锁预告）
- 状态: default / pressed(scale .97, 80ms) / disabled(雾青灰 40%，无投影)
- 行为: tap 触发回调；不承载导航以外逻辑。solid 用 ember 渐变（ember→ember.deep），outline 1.5px 海雾白 40%。
- 尺寸: 高 0.095（主）/ 0.075（次），宽由容器 0.80。
- 全状态: 空文案编译期禁止（label 必填）；禁用态有明确样式非默认继承。

## 2. IconRoundButton（圆钮）
- props: `icon`(SVG id), `ariaLabel`, `onTap`
- 状态: default / pressed；44×44px 命中（Law：≥44px）。
- 用于: 返回、暂停、音效、设置。

## 3. ResourceMeter（资源计量条）
- props: `kind: oxygen|durability`, `value`(0~100), `segments?=6`（oxygen 用分段，durability 连续）
- 状态: normal / warning(oxygen<25: 条脉冲 + 数值转 danger) / 禁用(暂停冻结显示不变)
- 行为: 只读投影——值来自游戏状态快照（Law 4：数值=状态函数）；变化时条宽 transition 240ms ease-out。
- 构成: 图标(14px) + 条(高 6px，圆头) + tabular 数值。

## 4. HealthRing（健康度环）
- props: `value`(0~100), `size`: 40px(场景锚定)/32px(卡片)
- 状态: charging(240ms 充能) / full(sprout 实心 + 微光晕一次)
- 行为: 纯展示；满值触发 finishMission（由游戏层决定，组件只发事件）。

## 5. ReefCard（区块卡）
- props: `block{id,name,thumb,health,targetLevel,order}`, `state: completed|inProgress|unlocked|locked`, `onTap`
- 状态（全周期）:
  - completed: 满环+勾，按压禁用（已完成可重玩？默认禁用，长按留待 open-question）
  - inProgress: 环 xx% + 「修复中」
  - unlocked: 「可修复」点标 + 可按
  - locked: 55% 压暗 + 锁图标 + `Lv.N 解锁 · 当前 Lv.M` 条件行；onTap → 摇晃 240ms + toast（不改导航）
- 命中 ≥48px 高；整卡热区唯一（内部不嵌按钮）。

## 6. ChapterTrack（章节轨道）
- props: `total:12`, `completed:n`, `current:index`
- 形态: 圆点轨道，completed 实心 sprout / current 呼吸描边 / locked 空心暗点；右端 `n/12` tabular。
- 行为: 只读；新完成时最新点亮格有 240ms 充能（continuity）。

## 7. ToolButton（工具钮）
- props: `tool: clean|plant|feed`, `active`, `durability?`, `onSelect`
- 状态: active(ember 描边+底色 12%)/ inactive(雾青描边) / depleted(耐久耗尽: 琥珀→雾青灰 + 禁用)
- 行为: onSelect 切换当前触控词汇（click/drag/hold 映射，见 INTERACTION_SPEC）；高频切换无动效（仅状态变化）。

## 8. TutorialDialog（教学弹窗）
- props: `step:{index,total,eyebrow,title,figure,ctaLabel}`, `onStart`, `onSkip`
- 状态: enter(240ms 淡入+上移 8px) / active / exit(240ms)
- 行为: 唯一出口=主按钮（结构承 PAT-004）+ 跳过文字钮；激活时下层输入冻结。

## 9. BubbleTip（引导气泡）
- props: `anchorRect`, `html`(含 `<em>` 关键词高亮), `autoHideMs?=0`
- 形态: 16px 圆角 + 单侧三角 + 呼吸浮动 2s（continuity）；关键词 ember 着色。
- 行为: 定位由游戏层传入锚点矩形；不拦截输入（pointer-events:none，输入仍归场景）。

## 10. StatChip（统计行）
- props: `icon`, `label`, `value`(tabular)
- 用于结算统计卡；数值来自模拟游戏数据（状态投影）。

## 11. Toast
- props: `text`, `durationMs=1600`
- 行为: 底部上浮 160ms → 停留 → 下潜淡出；队列不叠放（后到替换）。
- 全状态: 无按钮；用于锁定引导（P6）与「已清理」纠错反馈。
