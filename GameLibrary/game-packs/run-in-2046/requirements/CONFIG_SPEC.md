# 配置与可调参数 — 跑酷2046

> 本项目为纯 ES Module 源码（无预置 JSON 配置层）。改玩法参数直接改下列源文件常量，
> 改完 `npm run build` 重新打包即可。行号基于上游 commit `43ba3ce`。

## 赛道与玩法（`template/core/course.js`）

| 参数 | 默认值 | 位置 | 作用 |
| --- | --- | --- | --- |
| `L` | `576` | 第 1 行 | 一圈赛道长度（米）——调大加长单圈 |
| `B` | `2.55` | 第 2 行 | 车道间距（米）——调大路面更宽 |
| `paceScale` | `1.2` | 第 11 行 | 全局节奏/配速缩放——调大跑得更快 |
| `forkWidth` | `3.35` | 第 12 行 | 分岔宽度 |
| `sections` | `[0,144,288,432]` | 第 13 行 | 四座街区在赛道上的分段起点 |
| `headings` | 14 个 `[d, yaw]` 点 | 第 14~29 行 | 赛道弯曲走向（可重画路线） |
| `level(s)` | 梯形起伏函数 | 第 56~66 行 | 赛道高度起伏曲线 |
| `map(day)` | 程序化生成 | 第 67 行起 | 障碍/分岔/金币/空洞生成；改 `variants`（第 84 行附近）可换关卡主题序列 |
| 跳跃高度表 | `{ jump:1.95, wall:0.85, bar:3.15, spring:5.3, zip:1.05 }` | 第 432 行 | 各动作的视觉抛物线高度倍率（×4p(1-p)） |

## 文案与 UI

| 项 | 位置 | 说明 |
| --- | --- | --- |
| 中英文案 | `template/copy.json` | 每个 key 为 `[zh, en]`；改文案不影响逻辑 |
| 页面标题 | `template/shell.html` 第 4 行 | `<title>跑酷2046 · Run in 2046</title>` |
| HUD/面板主题 | `template/interface.css` | 颜色/圆角/间距；换主题改 CSS 变量或对应类 |
| 存档键 | `template/main.js` 第 62 行 `'run2046.endless'` | 改字符串即清空/隔离旧存档 |

## 调试开关（`template/main.js`）

| 项 | 默认 | 行 | 说明 |
| --- | --- | --- | --- |
| `running` | `true` | 第 48 行 | 启动即跑（false 需手动开始） |
| `human` | `true` | 第 49 行 | 真实输入控制；false 用于自动演示/测试 |

## 构建（`template/package.json` / `build.mjs`）

| 项 | 默认 | 说明 |
| --- | --- | --- |
| three | `0.187.0` | 引擎版本（升级需重新验证渲染） |
| esbuild | `0.28.2` | 打包器（devDependency） |
| `minify` | `false`（`build.mjs`） | 改 `true` 可减小产物体积（调试符号丢失） |
| 产物 | `dist/index.html` | 单文件（内联 CSS + JS + THREE 许可注释） |

## 二次开发建议顺序

1. 换主题/命名：先改 `copy.json`、`interface.css`、`shell.html` 标题
2. 调手感：`paceScale`、`B`、`L`、跳跃高度表
3. 改关卡：`map(day)` 的 `variants` / `gate()` / `gems()` 分布
4. 每次修改后 `npm run build`，用浏览器打开 `dist/index.html` 实测（检查控制台无报错）
