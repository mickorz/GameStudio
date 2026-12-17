# Plop 逐屏笔记

采样策略：桌面横屏 1499×714（dpr 1.25）单环境采集；核心进度用 Space 键/鼠标实测推进到 L5 全解锁；移动竖屏布局未采样。

## SCR-001 Home / Pop（默认 Clover）

- 用途：主界面 + 第一个玩具（pop 花瓣：点/划/Space 弹花瓣）。
- 布局：左上 logo（手写体倾斜）、右上三圆钮（夜/音/专注）、左下 Level 进度（星 + 数字 + 橙色渐变进度条）、底部中央玩具托盘（6 圆钮 pill）、中央舞台 canvas（宽 31.8% 高 66.7% 竖长区）。
- 配色：底 #fffefc 暖白，墨棕 #432b20，强调橙 #ffad12，圆钮白底 #fffdf9 带柔和立体阴影（inset 高光 + 落影）。
- 状态变体：dark（夜幕 #242941 系）、zen（全 UI 隐藏）、muted（喇叭 off）。
- 共性机制：discovery toast（顶部中央白 pill，新玩具解锁/门控提示，约 2s 自动消失）。

## SCR-002 Jelly

- 用途：握压果冻解压。交互：按住拖拽即时形变（squeezed 变体）。
- 提示：Hold, let go, then squeeze again.
- 到达方式特殊：解锁链自动切换跳过 Jelly，需 lap 完成窗口手动抢切（见 FLOW-001）。

## SCR-003 Meadow

- 用途：刮画揭图。交互：swipe 刮开遮盖层，刮开比例即环进度。
- 提示：Swipe to uncover the picture.

## SCR-004 Slice

- 用途：划线切片。交互：按住划线，切开即计进度；重复区域不重复计。

## SCR-005 Snap

- 用途：敲碎巧克力块。交互：tap 各碎块逐个开裂，敲满一环升级。
- 状态：cracked（55% 敲碎中）、progress（82% 临完成）。

## SCR-006 Garden（终局）

- 用途：拉环音乐盒花园，L5 封顶解锁。
- 交互：按住拉环下拽松开（Pull the ring down, then let go；Space pulls the ring）。
- 环满弹说明模态（dialog#box 圆角 36px + backdrop 模糊）。进入后锁定，无法切回其他玩具。
