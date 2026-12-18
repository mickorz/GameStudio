# UI_ARCHITECTURE · 界面结构与导航

## 1 · Screen 总览与导航图

```mermaid
flowchart TD
    A[SCR-001 主界面] --> B[SCR-002 区块选择]
    A --> A1[继续修复 直达上次区块]
    B --> C[SCR-003 玩法]
    B --> B1[锁定卡 点击出 toast 引导]
    C --> D[SCR-004 教学 overlay 首次]
    C --> E[暂停 overlay]
    D --> C
    E --> C
    E --> B
    C --> F[SCR-005 结算 overlay 区块完成]
    F --> B
    F --> C
```

- SCR-004 / SCR-005 / 暂停层是 **overlay**（不替换场景，带蒙层压暗），SCR-001/002/003 是**一级屏**。
- 「继续修复」直达 SCR-003：保留上次区块上下文（快捷入口，Home 次按钮也可进地图）。

## 2 · HUD 分层声明（Fidelity Law 1/2：锚点空间 × 渲染层分离）

| 层 | 内容 | anchorSpace | renderLayer | coordinateSystem | depthBehavior |
|---|---|---|---|---|---|
| L0 | 水下场景（渐变海色/光柱/气泡/礁石剪影/珊瑚目标/鱼群） | world | canvas-scene（CSS/SVG 绘制） | normalized-screen | 被 UI 遮挡 |
| L1 | 珊瑚目标标签 + 健康度环 | world（锚定珊瑚上方 8%） | dom-overlay（世界投影） | world-anchored（x 随珊瑚，y=锚点上方） | 不遮挡操作热区，pointer-events:none |
| L2 | 顶部状态带（返回/深度/氧气/耐久）、目标提示条、底部工具带 | screen | dom-overlay | normalized-screen | 拦截其自身热区 |
| L3 | 教学/暂停/结算 overlay + 蒙层 | screen | dom-overlay(fullscreen) | normalized-screen | 拦截全部输入（冻结下层） |

- 渲染顺序（后画在上）：L0 → L1 → L2 → L3。DOM overlay 在场景之上，无世界空间混用坐标系统。
- 中心「珊瑚操作区」（屏幕 0.28~0.66 纵带）不被 L2/L3 常驻元素覆盖；L2 只占顶部 ≤12% 与底部 ≥84% 带。

## 3 · 状态与游戏流程的关系（State Architecture）

```
Game State（模拟：区块表/氧气/耐久/工具/珊瑚健康度/教学步/结算数据）
   │ 只读快照 read()
   ▼
UI Projection（HUD 数值、健康度环、按钮可用态、进度轨道）
   ▲
   │ User Input（唯一入口 ui.dispatch(cmd)）
Game Command（startMission / pauseGame / resumeGame / retryMission / setTool /
              cleanAction / plantAction / feedAction / surfaceConfirm / finishMission / nextMission）
```

- UI 永不直改状态；暂停层激活时 `inputFrozen=true`，L0/L1/L2 全部 pointer 事件被 L3 蒙层吞掉。
- 结算是一等状态：区块健康度满 → `finishMission` → SCR-005 overlay（本作必有结算，非自由模式，无需声明「无结算」豁免）。

## 4 · 每 Screen 的存在理由

| Screen | 理由（requirement / research） |
|---|---|
| SCR-001 主界面 | requirement：品牌呈现、入口、第一印象；research P1（入口聚合层级） |
| SCR-002 区块选择 | requirement：10+ 区块/章节推进/解锁；research P6（锁定卡带解锁路径）、P7（轨道进度） |
| SCR-003 玩法 | requirement：清理/移植/喂育 + 资源规划；research P2/P3/P4/P10/P11 |
| SCR-004 教学 | requirement：首个任务渐进引导；research P5（强制序列+气泡混合） |
| SCR-005 结算 | requirement：奖励反馈 + 仪式感；research P8（零直接证据 → invention 主导）+ P8 旁证约束 |

## 5 · 未实现标记

- 原型不实现：账号/存储持久化、音效、多语言、真实游戏数值平衡（状态可模拟）——均不影响五屏 UI 交付。
