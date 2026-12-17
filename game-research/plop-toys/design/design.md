# Plop 设计规范

> 来源：本地构建 plop-toys（plop.toys clone）。色值取自 index.html CSS 变量与截图取样。

## 调色板

| 用途 | HEX | 出现界面 |
| --- | --- | --- |
| 主墨色（文字/logo） | #432b20（夜间 #40281e） | 全部 |
| 房间底色（暖白） | #fffefc | 全部 |
| 纯白表面（圆钮/托盘/dialog） | #fff / #fffdf9 | 全部 |
| 强调橙（进度条渐变） | #ffcf37 → #ffad12（#ff9318 rising） | SCR-001~005 进度 |
| 主按钮黄（dialog primary） | #ffd244（inset 高光 #ffe990，落影 #e6970b） | SCR-006 dialog |
| 星标/解锁高亮 | #feb423（选中描边）/ #e99121 | 托盘/dialog |
| 说明文字土橙 | #765840 / #89715e（hint） | dialog/hint |
| 进度槽底 | #ebe5da（inset 阴影 #6a40161a） | 全部 |
| 夜幕底 | radial #353956 → #242941 → #141b32 → #101428 | SCR-001 dark |
| 夜间 UI 面 | linear #414760 → #30364e（文字 #fff6de） | SCR-001 dark |
| 遮罩 | #5b34182e + backdrop blur 10px | SCR-006 dialog |
| 选中 glow | #ffdf67 / 橙 #ff9318 | pick 按下 |

**配色逻辑**：单暖色系（奶油白 + 墨棕 + 橙金），无冷色参与（夜间模式换成蓝紫夜幕但保持同结构）；信息层级靠明度与阴影不靠线框；强调色只给进度与解锁时刻。

## 字体与排版

- 全站 Fredoka（圆体，300~700 可变字重）+ Arial Rounded MT Bold 兜底；woff2 本地自带。
- 数字用 font-variant-numeric: tabular-nums（进度计数）。
- 字号体系：logo SVG 手写体；leveltxt clamp(18px,2.28vmin,24px) 紧字距 -0.03em；hint clamp(15px,1.96vmin,19px) 弱色；dialog h1 28px/-0.03em；正文 16~17px 行高 1.28~1.35。
- 排版特征：字距普遍负值（-0.01 ~ -0.035em），大标题 text-wrap: balance。

## 布局网格

- 全屏 stage 居中单主体（--toy: min(66.7dvh, 84vw) 竖长区），无网格分栏。
- HUD 边距系统：--edge clamp(26px,3.3vw,64px)、--top/--bottom clamp、控件尺寸 clamp(50px,6.2vmin,64px)——全站 clamp(vmin/vw) 流式缩放。
- 托盘底部居中 pill（radius 90px）；进度左下；工具右上；toast 顶部中央。
- 响应式：portrait/landscape/矮屏三套 clamp 重算（CSS 变量单点驱动全布局）。

## 动效观察

- 弹性曲线贯穿：cubic-bezier(.15,.8,.25,1.36)（按钮按压回弹）、(.19,.8,.22,1.35)（pick 选中放大旋转 -7deg）、(.15,.87,.25,1.24)（dialog arrive 上浮）、ease-spring (.32,.72,0,1) 同族。
- 按压反馈：active translateY(3px) scale(.94) + 内阴影（物理按压感）。
- 夜幕过渡 0.81s 大时长径向渐变淡入；discovery 上弹 + 1.9s 延迟出现。
- 呼吸动画（breathing 1.28s alternate）待机时玩具轻微起伏。
- prefers-reduced-motion 全量禁用。

## 设计模式

1. **一环八格的进度隐喻**：所有玩具统一 8 格进度环，完成一环 = 升一级 = 解锁下一玩具；进度条只 3 元素（星 + 数字 + 轨道）。
2. **门控即引导**：锁定 pick 显示锁标 + 点击弹「After <上一玩具>」discovery——用提示而非禁用灰态传达解锁路径。
3. **lap 完成窗口的切换自由**：升级瞬间放行手动切换（Finish the lap to play any toy）——把门控文案写成机制说明。
4. **终局仪式感**：L5 Garden 独立玩法（拉环音乐盒）+ 说明模态 + 进入后锁定——终点模式与过程模式做明显区分。
5. **专注模式的克制**：zen 隐藏一切 UI 只留玩具本体并放大——解压品类的核心体验保护。
6. **触觉化阴影**：按钮 inset 顶部白高光 + 底部落影双层，按压时反转——拟物按压一致贯穿全站。
7. **同一 HUD 五种玩法**：托盘/进度/工具三组 HUD 跨玩具复用，玩具切换只换 stage 主体与 hint 文案——学习成本极低。
8. **可改进点**：升级自动切换会跳过部分玩具（Jelly 被跳过需 lap 窗口手动抢切），自动切换目标规则不透明，玩家容易错过玩法。
