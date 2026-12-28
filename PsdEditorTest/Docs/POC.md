有，而且针对你的需求，我比较推荐使用**支持 PSD 原生编辑能力的开源图像编辑引擎 + Headless CLI + AI Skill**，而不是让 AI 重新生成按钮图片。

这样能够最大程度保留原始按钮的字体、渐变、描边、阴影、高光等美术样式，也适合你目前 GameStudio 的游戏 UI 资源生产流程。

## **一、开源项目推荐**


| 项目             | Windows / Linux | 修改文字图层    | PSD 保存 | 无界面运行 | AI 接入          |
| -------------- | --------------- | --------- | ------ | ----- | -------------- |
| **Patchy**     | ✅               | ✅         | ✅      | ✅     | CLI / JS / MCP |
| **PhotoCraft** | ✅               | 支持文字编辑    | ✅      | ✅     | CLI / MCP      |
| ag-psd         | ✅               | 部分支持      | ✅      | ✅     | Node.js        |
| psdparse       | 跨平台 C++，待验证     | ✅         | ✅      | 库调用   | Python / C++   |
| psd-tools      | ✅               | 不支持原生文字编辑 | 部分支持   | ✅     | Python         |


### **1. Patchy（首选）**

[Robinson Technologies - Home](https://images.openai.com/static-rsc-4/ss8H5hLrsf_aPKD7j-4-0eFETvEK5aF7aqD4CcT8z6KEB6LPpjh6Km-J68YH9HgLZm7XF0uaN4AupvCGnEYj7J4ao1TJzY11Vtb46PEUEWnb8IiCHoL-2EnEX1szSuP3wysVq5seJMYIVxd7gAbxmo48084UMVW_bzNLlFJR_KM?purpose=inline)

[novashell.com](https://novashell.com/?utm_source=chatgpt.com)

GitHub：[shabanmohd/patchy](https://github.com/shabanmohd/patchy?utm_source=chatgpt.com)

MIT 开源协议，支持 Windows、Linux、macOS。

它比较符合你的需求，因为它不仅是 PSD 解析库，还拥有实际的图像渲染引擎。

- 读取、修改、保存 PSD。
- 修改已有文字图层并重新渲染。
- 支持渐变、描边、阴影等图层样式。
- 支持矢量形状、蒙版、智能对象。
- 支持 JavaScript 脚本。
- 支持 Headless CLI，无需启动图形界面。
- 支持 MCP 和 AI Skill 接入。

  GitHub+2

  

**尤其适合你使用 Pi Agent 批量执行 UI 资源修改任务。**

官方脚本文档：[Scripting Guide](https://github.com/shabanmohd/patchy/blob/main/scripts/bundled/scripting-guide.md?utm_source=chatgpt.com)

例如，可以通过以下脚本修改 PSD：

```
const doc = app.activeDocument;

const layer = doc.findLayer("ButtonText");

if (!layer || !layer.isText) {
  throw new Error("未找到文字图层");
}

// 修改原生文字图层，触发重新渲染
layer.text = patchy.args.text;

// 整体调整图像尺寸
doc.resizeImage(
  Number(patchy.args.width),
  Number(patchy.args.height)
);

// 保存 PSD 和 PNG
doc.saveAs(patchy.args.output);
doc.exportAs(patchy.args.preview);
```

然后 AI 可以通过 CLI 调用：

```
patchy --headless \
  --run-script button.js \
  --script-arg text=开始游戏 \
  --script-arg width=320 \
  --script-arg height=100 \
  --script-arg output=button.psd \
  --script-arg preview=button.png \
  template.psd
```

以上接口来自官方脚本文档，但尚未使用你的实际 PSD 文件验证。这里的 `resizeImage` 是整体缩放，并非智能按钮尺寸调整。

### **2. PhotoCraft**

[PhotoCraft: The image editor you already know how to use. — ArtCraft](https://images.openai.com/static-rsc-4/hIlBA0JV8wiTZWLBejJM-wzpc6fitHOfHYWc2t-gb6hMil3Llxe2dxv7vHTunGe1U10EVLRB2iWDHKJl_w1p4AY7htI4TkU51gLV8lyEoL4alnizSBNUxGdAi2UILky6kl2W29x0hBkQ_62PYCX_zW9t869PDlLfnQ0qIvsWiBU?purpose=inline)

[getartcraft.com](https://getartcraft.com/apps/photocraft?utm_source=chatgpt.com)

GitHub：[storytold/photocraft](https://github.com/storytold/photocraft?utm_source=chatgpt.com)

官网：[photocraft.one](https://photocraft.one/?utm_source=chatgpt.com)

一个使用 Rust 开发的开源图像编辑引擎，MIT / Apache-2.0 协议。

它的架构我认为非常适合长期的 AI 自动化资源生产：

- 原生 PSD 读写。
- Headless CLI。
- 原生 MCP Server。
- JSON 控制接口。
- 批量图片处理。
- 图层结构检查。
- PNG 渲染预览。
- 统一的命令注册机制。

其界面、CLI 和 MCP 共用命令系统，不需要通过模拟鼠标操作来修改图像。

Open-source Photoshop in Rust on GitHub+2



可以直接启动 MCP：

```
photocraft-cli mcp \
  --automation-read-root /workspace \
  --automation-write-root /workspace/output
```

AI 就可以通过 MCP 完成打开 PSD、检查图层、执行编辑命令、预览和保存等操作。

相比 Patchy，我更看好它作为长期的 **AI 美术资源编辑基础设施**，不过需要进一步验证具体文字样式和按钮几何变换的兼容性。

### **3. ag-psd**

GitHub：[Agamnentzar/ag-psd](https://github.com/Agamnentzar/ag-psd?utm_source=chatgpt.com)

如果你希望整个技术栈都使用 TypeScript，这个项目值得关注。

但是有一个比较大的问题：它能够修改 PSD 的文字数据，却不能完整承担文字图层的重新渲染，通常需要 Photoshop 或自己实现渲染逻辑才能正确更新图像。

GitHub+1



因此不建议将它作为当前需求的主要执行引擎，更适合作为 PSD 结构解析工具。

## **二、你的需求真正的难点是按钮自适应**

修改文字相对简单，重点是调整按钮宽高的时候，如何保证原有美术样式不变形。

例如，原始按钮是 200 × 80，需要修改成 320 × 100。

建议根据 PSD 图层结构，采用三种不同的处理策略。


| 按钮类型    | 尺寸修改策略             |
| ------- | ------------------ |
| 矢量形状按钮  | 修改形状几何尺寸，保持圆角、描边参数 |
| 位图按钮    | 九宫格缩放（9-Slice）     |
| 多图层复杂按钮 | 分图层处理背景、高光、装饰和文字   |


文字图层则独立处理：

- 保留原始字体和字体样式。
- 保留文字描边、渐变和阴影。
- 重新计算居中位置。
- 根据文字宽度决定是否需要缩小字号。
- 避免随背景一起进行非等比拉伸。

## **三、建议封装成 PSD Template Engine**

结合你目前的 GameStudio 项目，我建议不要只做一个修改按钮的脚本，而是做一个可复用的 **PSD 参数化模板引擎**。

**PSD 美术模板**

背景、文字、描边、高光、装饰图层

**模板分析**

识别图层及缩放规则

**参数配置**

文案、宽高、颜色、字体

**PSD Template Engine**

文字编辑 · 矢量重设尺寸 · 九宫格 · 自动布局

**Patchy / PhotoCraft**

Headless CLI 执行、渲染与保存

可编辑 PSD

透明 PNG

资源元数据

### **AI 调用参数示例**

```
{
  "template": "green-button.psd",
  "text": "开始游戏",
  "width": 320,
  "height": 100,
  "resizeMode": "nine-slice",
  "preserveStyle": true,
  "textLayout": {
    "align": "center",
    "verticalAlign": "center",
    "autoFit": true
  },
  "output": ["psd", "png"]
}
```

AI 只需要生成参数，真正的图像编辑由确定性的程序完成。

### **参数化效果示意**

按钮文字

宽度

280 px

高度

80 px

 复制配置参数交互示意，非实际 PSD 引擎渲染。

## **四、建议先做一个最小 POC**

不需要一开始就实现完整的 PSD 编辑系统。


| 阶段  | 验证内容                                      |
| --- | ----------------------------------------- |
| P0  | Windows 和 Linux 安装 Patchy，验证 Headless CLI |
| P1  | 读取你的真实按钮 PSD，识别所有图层                       |
| P2  | 修改文字，验证字体、描边、渐变是否保留                       |
| P3  | 修改按钮宽高，验证圆角和装饰不变形                         |
| P4  | 导出可编辑 PSD 和透明 PNG                         |
| P5  | 验证 Windows 和 Linux 的渲染一致性                 |
| P6  | 封装成 Pi Agent Skill                        |


特别需要关注跨平台的字体一致性，以及 Photoshop 图层效果的渲染兼容性。开源项目声明支持 PSD，并不意味着能够完全还原所有 Photoshop 特效，目前我还没有用你的源文件进行实际测试。

## **五、我的最终建议**

针对你最近研究的 **游戏 UI 生成一致性**，这种参数化 PSD 方案比单纯的 AI 图生图更适合标准化生产按钮、弹窗、标签、进度条等 UI 组件。

- **短期快速验证：** Patchy + JavaScript CLI。
- **长期技术储备：** PhotoCraft + MCP。
- **业务层：** 自己开发 TypeScript PSD Template Engine，隔离底层编辑引擎。

你可以先上传一个按钮 PSD 源文件，我可以进一步分析它的图层结构，判断适合使用矢量尺寸调整、九宫格缩放还是多图层自适应方案，再确定具体的开源技术选型。