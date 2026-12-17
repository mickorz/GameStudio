# SCREEN_DESIGN — SCR-001 新工具解锁教学

基准：竖屏 390×844（DPR 2），bounds 相对坐标。

## 阶段 A · 模态教学卡
- 蒙版：全屏 colors.bg 70% 透明度覆盖，拦截输入
- 卡片（培养皿面板）：x 0.10 / y 0.30 / w 0.80 / h 0.34；圆角 16px；panel 底 + 荧光青 12% 描边
  - eyebrow「NEW TOOL」（等宽 11px，textDim，宽字距）
  - 工具图标：CSS 荧光青烧瓶（40×48，居中）
  - 标题「戳压探头已解锁」（textPrimary 18px semibold）
  - 三步说明（textSecondary 13px，行高 1.6）：按压 → 观察形变 → 松手恢复
  - 主按钮「开始尝试」（pill，primary 实心 + 深色文字，w 0.44 居中，h 44px 热区）
  - 跳过链接「稍后再学」（textDim 下划线，热区 ≥44px）——不强制阅读（原创决策 DEC-004）

## 阶段 B · 场上标记引导
- 目标环：虚线圆环（primary，2px，直径 96px）套在果冻实验体上，轻微呼吸动效（1.6s 循环）
- 提示条：底部 y 0.78 / w 0.86 居中培养皿面板，「按压果冻，观察它的形变」
  （textPrimary 14px；pointer-events:none）

## 阶段 C · 完成交还
- 提示条内容切换「很好！继续实验」（accentAmber），1.2s 后淡出（240ms ease-out）
- 教学 overlay 移除，输入归还玩法层

## 全状态周期（Anti-Slop 5）
| 状态 | 设计 |
| --- | --- |
| default | 阶段 A 呈现 |
| pressed（按钮） | 主按钮亮度 88% + 缩放 0.97 |
| skipped | 阶段跳过链接点击 → 直接进入阶段 C（提示「已跳过，可从工具栏重看」） |
| 错误（资源缺失） | 图标位显示占位方块 + toast「资源加载失败」（accentMagenta） |

## 动效（Anti-Slop 6）
模态入场 240ms ease-out（scale 0.96→1 + fade）；目标环呼吸 1.6s 循环；完成条淡出 240ms。
