# 截图规范（Capture Profile）

设计参考库的截图是后续 UI 复刻的视觉证据，质量要求高于游戏测试截图。
同一资料包内所有截图应尽可能在同一采集环境下产生。

## 采集环境

| 项目 | 规范 |
| --- | --- |
| Viewport | 同一资料包保持一致（首屏确定后记录到 manifest，之后不改） |
| 横竖屏 | 按游戏实际方向确定（竖屏游戏 390x844 / 横屏 844x390，或游戏原生比例）。**判定流程见 capture-flow.md 阶段 0 步骤 2：先 390x844 探测响应式再定，禁止直接默认视口截图**；判定依据记入 manifest `environment.viewportDecision` |
| DPR | 记录 devicePixelRatio；同一资料包内保持一致 |
| 格式 | PNG（无压缩损失） |
| 位置 | `screens/img/SCR-<序号>-<slug>.png`；状态变体 `SCR-<序号>-<slug>-<state>.png` |

## 截图时机

| 场景 | 要求 |
| --- | --- |
| 加载状态 | 等待加载完成（loading 消失/首帧渲染）后再截图 |
| 转场状态 | 等目标界面稳定（转场动画结束），不截半转场画面 |
| 动态玩法 | 采集有代表性的时刻（开局满资源 / 典型对局中段），避开随机瞬间 |
| 弹窗 | 保留完整背景与遮罩（弹窗 + 底层界面同帧） |
| 濒危/异常状态 | 状态变化抓拍为 state 变体，允许截转场中的画面并注明 |

## 裁剪与边缘

- 裁剪范围 = 游戏有效渲染区域：去掉浏览器边框、黑色 letterbox、无关页面元素。
- ego-browser 的 `page.screenshot({ path })` 截取整个 viewport；若游戏只占
  viewport 一部分（如居中的游戏容器），用 `page.evaluate()` 读取容器
  `getBoundingClientRect()`，并记录裁剪偏移，供后续坐标换算。
- 优先用 viewport 设置对齐游戏原生比例，避免事后裁剪。

## 坐标系统记录

每个 Screen 的视觉分析依赖坐标换算，以下信息记入 screens.json 的
`viewport` 与 manifest：

- `viewport.width / height`：CSS 像素
- `dpr`：设备像素比
- `crop`：若截图经过裁剪，记录裁剪区域在 viewport 中的偏移 `{ x, y }`
- 原始图片像素尺寸：`宽度 x 高度 = viewport * dpr`（dedup.mjs 会从 PNG
  IHDR 读取并核对）

Element 的 `bounds` 一律用相对坐标（0~1，相对游戏有效渲染区域），与
DPR/分辨率无关。

## 截图前后观测

- DOM 游戏：截图前后的 `page.snapshot()` 保存到 `evidence/snapshots/`
  （`SCR-<序号>.snapshot.txt`），作为界面元素清单的证据来源。
- Canvas 游戏：snapshot 无内容，以截图 + 操作记录替代，snapshots/ 可省略。

## 命名

- Screen 主截图：`SCR-001-home.png`
- state 变体：`SCR-003-gameplay-warning.png`
- slug 用 kebab-case 英文短名；同一 Screen 的截图序号相同。

## 质量自检

每张截图落盘前快速核对：尺寸一致、无浏览器边框、画面稳定（非加载中）、
文件大于 0 字节。批量核调用 `scripts/dedup.mjs`。
