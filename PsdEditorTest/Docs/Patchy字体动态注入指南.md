# Patchy 字体动态注入指南

> 适用版本：Patchy 1.62（Windows 免安装包验证通过）
> 来源：PsdEditorTest POC 实测（2026-12-28），测试字体为方正兰亭黑 Global（FZLTHPro Global）
> 关联文档：[POC执行结果.md](POC执行结果.md)

## 一、为什么需要字体注入

PSD 文件里只存**字体家族名**，不存字体文件。渲染会话（打开、编辑、导出）在本机找不到该字体时，Patchy 会**静默替代**成别的字体并打一条 `[warn]`，文字渲染出来但字形完全变了。游戏 UI 生产对字形一致性要求极高，替代不可接受，所以字体必须作为一等资产管理。

已实测的替代现象（引擎级 `resolvedTextFonts()` 确认）：

| 场景 | 实际渲染字体 |
|---|---|
| Arial 图层写中文，不指定字体 | DengXian（等线，系统 CJK 回退） |
| PSD 存了 FZLTHPro Global，重开会话但字体不可用 | Agency FB（替代链） |

## 二、三种注入方式对比

| 方式 | 做法 | 适用场景 |
|---|---|---|
| 环境变量重定向（推荐） | `PATCHY_USER_FONTS_DIR=<目录>` 指向受管字体目录 | 测试、CI、批量任务、多版本字体隔离 |
| 永久安装 | 把 TTF 复制到 `%APPDATA%\RTsoft\Patchy\user-fonts\` | 本机所有 Patchy 会话长期可用 |
| UI 拖拽安装 | 界面内拖入字体文件 | 交互场景，headless 不适用 |

环境变量方式的本质：Patchy 启动时把该目录当作**用户字体库目录**，目录里的每个字体文件都会注册进 Qt 字体数据库，`app.listFonts()` 立即可见。指向仓库内受管目录即可生效，不写入真实 AppData，多套字体版本可并存隔离。

## 三、标准注入流程

```mermaid
flowchart TD
    A[复制字体文件到受管目录] --> B[设置 PATCHY USER FONTS DIR 环境变量]
    B --> C[运行探测脚本确认加载]
    C --> D[获取真实家族名]
    D --> E[脚本内用 setTextRuns 指定字体写文字]
    E --> F[用 resolvedTextFonts 确认实际渲染字体]
    F --> G[导出 PNG 与 PSD]
```

## 四、关键代码

### 1. 探测家族名（文件名不等于家族名）

`FZLTHProGlobal-Regular.TTF` 加载后的家族名是 **`FZLTHPro Global`**，必须用 `app.listFonts()` 探测，不能猜：

```js
// probe-fonts.js 核心逻辑
var fonts = app.listFonts();  // [{family, styles, writingSystems}]
for (var i = 0; i < fonts.length; i++) {
    // 按关键词过滤, 同时检查 writingSystems 是否包含目标书写系统
    if (/FZ|兰亭/i.test(fonts[i].family)) console.log(JSON.stringify(fonts[i]));
}
```

要点：`writingSystems` 里应有 `Simplified Chinese`，这是"该字体能画中文"的引擎级声明。

### 2. 指定字体写文字

```js
// 改已有文字图层 (推荐: 带字体参数, 一步到位)
layer.setTextRuns([{ text: "开始游戏", font: "FZLTHPro Global" }]);

// 新建文字层同样支持
doc.addTextLayer("开始游戏", { font: "FZLTHPro Global", size: 24, x: 50, y: 40 });
```

只写 `layer.text = "开始游戏"` 会继承原 run 字体（Arial 无中文则回退等线并警告），**中英文混排生产必须显式传 font**。

### 3. 验证实际渲染字体

```js
// check-resolved.js 核心逻辑
var r = layer.resolvedTextFonts();  // [{text, font, family, style}]
// font 是 PSD 存储的名字, family 是引擎本次会话真正解析到的字体
// family 不等于期望字体 = 发生了替代, 该产出不合格
console.log(JSON.stringify(r));
```

## 五、注意事项与坑

1. **家族名探测不可省略**：家族名由字体内部 name 表决定（还分 Windows/Mac 名），与文件名可能完全不同，脚本里硬编码前先跑一遍 probe。
2. **每个会话都要能访问字体**：PSD 重开、批量处理、CI 的每一次渲染都是独立会话，环境变量必须每次都设置。漏设不会报错，只会静默替代，务必在产出侧加 resolved 校验兜底。
3. **警告信号**：`[warn] layer.text: font has no glyphs for this text, rendered with a fallback`，批量脚本里应 grep 输出文件把 warn 当失败处理。
4. **样式覆盖**：测试字体只有 Regular 一个 style；指定一个字体没有的 style（如 Bold）行为未验证，生产字体建议带齐全套字重或只用 Regular。
5. **字体文件不入 git**：方正字体有版权约束，仓库只管路径与版本记录（本仓库用 `PsdEditorTest/.gitignore` 排除 `poc/fonts/` 与 `*.TTF`），生产环境用资产服务器分发。
6. **headless 与有界面行为一致**：字体注册发生在应用启动阶段，`--headless` 下 `PATCHY_USER_FONTS_DIR` 同样生效（已实测）。

## 六、批量生产建议

- 字体目录统一放在资产服务器或仓库 LFS，任务入口脚本统一 `export PATCHY_USER_FONTS_DIR=...`；
- 每个产出任务追加 resolved 校验步骤（check-resolved 模式），替代即判失败；
- 输出文件 grep `[warn]`/`[error]` 计数，非零即失败；
- 多套字体版本用多个目录并存，按任务切换，互不污染。

## 引用说明

- Patchy 字体机制（用户字体目录、PATCHY_USER_FONTS_DIR、AppData 布局）：https://github.com/SethRobinson/Patchy/blob/main/docs/fonts.md
- 字体解析与替代规则：https://github.com/SethRobinson/Patchy/blob/main/docs/font-resolution.md
- 脚本 API（listFonts、setTextRuns、resolvedTextFonts）：https://github.com/SethRobinson/Patchy/blob/main/scripts/bundled/scripting-guide.md
- 本地实测记录：[POC执行结果.md](POC执行结果.md) P2.1 节
- 本地脚本：`PsdEditorTest/poc/probe-fonts.js`、`edit-text.js`、`check-resolved.js`
