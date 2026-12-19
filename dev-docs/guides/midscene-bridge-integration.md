# Midscene Bridge × Ego Browser 集成完整记录（Pi Agent 通道验证）

- 日期：2026-12-17 ~ 2026-12-19
- 目标：验证 `Pi Agent → Midscene 官方 Skill → Bridge → Ego Browser` 全链路可用（AI 操作游戏页面）
- 结果：**P0.5 Smoke Test 7/7 全部 PASS**
- 关联：`dev-docs/design/2026-12-17-game-experience-capture-spec.md`（体验采集规范 v2 的 AI 操作环节）

---

## 一、背景

game-experience-capture-spec v2 评审建议引入 Midscene 作为 AI 操作游戏的通道。验证目标：**Pi Agent 通过 Midscene 官方 CLI（Bridge 模式）控制 Ego Browser 中已打开的 H5 游戏**，不启动新浏览器、不用 CDP 替代、不脱离 Ego Browser 体系。

## 二、环境准备（三步）

### 1. midscene-skills Submodule（REF-002）

```bash
gh repo clone web-infra-dev/midscene-skills thirdparties/midscene-skills -- -b main --depth 50
git submodule add -b main https://github.com/web-infra-dev/midscene-skills.git thirdparties/midscene-skills
# REFERENCES.md 登记 REF-002（MIT，e683697）
```

### 2. 官方 Skill 安装

```bash
npx -y skills add web-infra-dev/midscene-skills
# 安装器自动检测 Pi Agent，装 6 个 skills 到 .agents/skills/（universal 目录）
```

**关键**：`.agents/skills/` Pi 实际读取不到（本项目已验证），需手动把 `browser-automation` 复制到 Pi 可读路径：

```bash
cp -r .agents/skills/browser-automation .pi/skills/midscene-browser
```

### 3. 扩展升级（★ 本次最大根因）

Bridge 协议要求**扩展与 CLI 版本精确匹配**（官方 skill 原文 "Bridge mode also requires an updated Midscene Chrome extension"）。CLI v1.20.1 配套扩展 v1.136：

```bash
# 从 CLI 同版本 GitHub Release 下载扩展 zip
gh release download v1.20.1 -R web-infra-dev/midscene \
  -p "midscene-extension*.zip" --clobber
# 旧扩展移除 → chrome://extensions 开发者模式 → 加载已解压 → 选解压目录
```

两个浏览器（ego lite + 官方 Chrome）都装 v1.136。

## 三、调试时间线（完整还原）

### 第一轮：T01 连接失败（×2）

```text
waiting for bridge to connect...        ← server 正常启动，监听 127.0.0.1:3766（IPv4，netstat 实证）
（60s 无 connected）
bridge call timeout: connectCurrentTab  ← 超时
```

- 排除了 IPv6（TIME_WAIT 显示扩展确实从 127.0.0.1:8756 → 3766 发起过连接）
- **root cause**：旧扩展与 CLI 协议不匹配，握手后被断（连上即断，TIME_WAIT 实证）
- **官方文档关键句**（当时漏读）："Bridge mode also requires an **updated** Midscene Chrome extension"；Release 页每版附带配套扩展 zip（如 `midscene-extension-v1.20.1.zip`，与 CLI 同版本号发布）

### 升级扩展后：T01 连接成功

```text
one client connected
Bridge connected, cli-side version v1.20.1, browser-side version v1.20.1
```

### 第二轮：连接成功但指令全部超时

```text
one client connected
bridge call timeout: connectCurrentTab / connectNewTabWithUrl / tabs
```

- **root cause ①**：扩展安装后**游戏页未刷新**——content script 未注入页面，指令到达扩展但无法操作页面 → **刷新游戏页（F5）**解决
- **root cause ②**：MV3 service worker 休眠——**点击扩展图标唤醒**

### 第三轮：全部通过

- 用户在 ego lite 打开 `http://localhost:8443/`（蚂蚁搬画）保持前台
- 扩展面板 Bridge Server URL 确认为 `ws://127.0.0.1:3766`
- 重跑 `--bridge connect` → `one client connected` 立即出现

## 四、正式测试记录（P0.5 Smoke Test）

| # | 命令 | 结果 | 证据 |
| --- | --- | --- | --- |
| T01 | `--bridge connect` | PASS | `one client connected` + 版本双向 v1.20.1 |
| T02 | `--bridge tabs` | PASS | `[{"id":"1129189686","title":"蚂蚁搬画…","url":"http://localhost:8443/","active":true}]` |
| T03 | `--bridge take_screenshot` | PASS | 截图落盘，zai 视觉确认完整游戏画面（关卡选择页：像素标题/每日一关第 51 期/NO.01 解锁/4 列卡片） |
| T04 | `--bridge act --prompt "识别当前游戏画面，点击一个可以开始游戏的按钮（NO.01 太阳蛋关卡卡片）"` | PASS | AI 规划 Tap at (82,667)，zai 确认进入第 1 关玩法界面（像素网格+蚂蚁盒子+引导气泡） |
| T05 | 截图验证状态变化 | PASS | 关卡选择页 → 玩法界面（zai 双图对比确认） |
| T06 | 连续 3 条 `--bridge act`（放蚂蚁 ×2 + 点像素格） | PASS | 3 条独立命令连续执行全部成功，游戏状态逐步推进 |
| T07 | `--bridge disconnect` | PASS | 连接断开，浏览器与游戏页保持运行 |

## 五、坑清单（实施者必读）

| # | 坑 | 症状 | 解决 |
| --- | --- | --- | --- |
| 1 | **扩展/CLI 版本不匹配** | 连上 3766 即断（TIME_WAIT），指令超时 | 用 CLI 同版本 Release 附带的扩展 zip；Web Store 版检查是否已自动更新 |
| 2 | **安装后页面未刷新** | 连接成功但所有指令超时 | 安装/更新扩展后必须 F5 刷新目标页面（content script 注入） |
| 3 | **MV3 service worker 休眠** | 扩展 UI 无响应、指令超时 | 点击扩展图标唤醒 |
| 4 | **CDP override 被 reload/点击重置** | 模拟视口失效回桌面布局 | 每轮操作前检查 `innerWidth`，失效即重新 setDeviceMetricsOverride |
| 5 | **`MIDSCENE_MODEL_FAMILY` 值** | act 报 Invalid family（如 deepseek-v4.1 非法） | 合法值见报错列表（deepseek/qwen3.5/gemini/doubao…） |
| 6 | **Allow 确认框** | 连接建立后被断 | 首次连接时扩展弹 Allow 确认框，需手动点击 |
| 7 | **Server URL 配置** | 扩展面板连错目标 | Bridge Server URL 填 `ws://127.0.0.1:3766` |
| 8 | **npx 后台日志丢失** | 后台跑 CLI 时日志文件为空 | 前台 `timeout N cmd \| tee file` 方式跑，或延长观察窗口 |

## 六、模型配置（CLI 与插件是两套）

- 插件（ego lite 内 Midscene 侧边栏）的模型配置**只作用于插件**；CLI 需要 `MIDSCENE_MODEL_*` 环境变量或工作目录 `.env`。
- 项目 `.env` 模板已建（gitignore 防泄漏）：`MIDSCENE_MODEL_API_KEY/NAME/BASE_URL/FAMILY` 四项；`FAMILY` 合法值见 act 报错列表。
- 实测配置：deepseek 官方接口，`MIDSCENE_MODEL_FAMILY="deepseek"`。

## 七、产出物

| 产出 | 位置 |
| --- | --- |
| midscene-skills submodule（REF-002） | `thirdparties/midscene-skills` @ e683697 |
| browser-automation skill（Pi 可读） | `.pi/skills/midscene-browser/` |
| 配套扩展 v1.136 安装包 | `C:/Users/zhangqi95/Downloads/midscene-ext-v1.20.1/` |
| 模型配置模板 | `.env`（gitignore） |
| 采集规范 v2（消费方） | `dev-docs/design/2026-12-17-game-experience-capture-spec.md` |

## 八、后续

1. 体验采集 spec v2 的 P2（AI 操作 + 时间戳记录）新增 Midscene Bridge 作为可选执行通道（与 Agent 驱动 ego-browser 并列，二选一或冗余）
2. 首次连接 Allow 确认框、service worker 唤醒两个手工步骤，观察是否可脚本化消除
3. 若 ego lite 后续原生集成 Midscene 协议，同步更新本记录
