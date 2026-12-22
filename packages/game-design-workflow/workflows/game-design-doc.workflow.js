// GameStudio 业务工作流：游戏需求文档生成（部署到执行服务的 .opencode/workflows/ 白名单目录）。
// 两节点最小真实业务链路：需求分析（研究） → 需求文档生成（GDD.md 落盘）。
// 节点间产物传递：分析要点显式注入撰写 Agent prompt。
export const meta = {
	name: "game_design_doc",
	description: "游戏需求文档生成：输入游戏类型/主题/核心玩法/目标平台，产出 GDD.md",
	phases: [{ title: "research" }, { title: "write" }],
};

phase("research");
const req = JSON.stringify(args ?? {});
const research = await agent(
	`你是一位资深游戏需求分析师。请基于以下游戏立项输入做需求分析，输出 4-6 个核心要点（每要点 2-3 句）：目标用户画像、核心循环玩法、差异化亮点、平台适配要点、风险与约束。
立项输入：${req}
直接输出要点文本，不要寒暄。`,
	{ label: "requirement-analyst" },
);

phase("write");
const doc = await agent(
	`你是一位游戏策划，基于以下需求分析要点，撰写一份游戏需求文档（GDD），保存为 GDD.md。

文档结构（Markdown）：
# <游戏主题> 游戏需求文档（GDD）
## 1. 游戏概述（类型/主题/一句话定位）
## 2. 目标用户
## 3. 核心玩法（主循环 + 关键机制）
## 4. 界面交互需求（主要界面与关键交互流程）
## 5. 游戏规则定义（胜负/进度/数值边界）
## 6. 目标平台与技术约束
## 7. 风险与开放问题

要求：600-900 字；只使用分析要点中的事实，不虚构功能；短段落。
写完后调用 write_artifact 工具，path 为 GDD.md，content 为全文。

需求分析要点：
${research}`,
	{ label: "doc-writer" },
);

return { report: doc };
