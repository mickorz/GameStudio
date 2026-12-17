# COMPONENT_SPEC — 可复用组件

## ToolUnlockModal
- props: { toolName: string; iconKind: "flask" | "probe" | "clipper"; steps: string[]; onConfirm; onSkip }
- states: default / pressed(按钮) / skipped
- 行为：onConfirm → 进入阶段 B；onSkip → 跳过教学直接阶段 C（toast 提示）
- 无障碍：按钮热区 ≥44px；文本对比度 ≥4.5:1（E2E8F0 on #0B1220 ✓）

## GuidedTargetRing
- props: { targetSelector: string; hint: string }
- 行为：虚线环定位到目标元素中心（呼吸 1.6s）；提示条 pointer-events:none
- 结束：外部调用 complete() → 提示条切换完成文案 → 240ms 后移除

## JellyPlaceholder（原创占位资产）
- props: { hue: number; size: number }
- 行为：CSS 圆角块 + 内高光模拟半透明果冻；press 事件对外转发（玩法层消费者决定反馈）
