# INTERACTION_SPEC — 输入归属表

| 阶段 | 事件 | 消费者 | 穿透规则 |
| --- | --- | --- | --- |
| A | pointerdown/move/up（蒙版区域） | 教学 overlay（拦截） | 不穿透；玩法层冻结 |
| A | 「开始尝试」pointerdown | 主按钮（高亮 88% + scale 0.97） | 拦截 |
| A | 「稍后再学」pointerdown | 跳过链接 | 拦截 |
| B | pointer 全部 | 提示条 pointer-events:none → 目标环仅为视觉，事件到玩法层占位（selftest 中为空消费者） | 玩法层冻结（selftest 无玩法实现，预留） |
| B→C | 完成（定时 1.2s 或点击占位） | teachingComplete 命令 | overlay 移除后归还 |
| C | pointer | 玩法层（本样例未实现，预留） | 无 overlay |

pointer 生命周期：down 记录 → move 跟踪 → up 收束；教学阶段不发生跨消费者事件穿透。
