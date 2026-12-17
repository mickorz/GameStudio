#!/usr/bin/env node
// GameStudio 设计资料 MCP（只读检索层，SPEC v0.2.2）
// 传输：stdio（@modelcontextprotocol/sdk）；数据实时读盘，无缓存层。
// 用法：node src/server.ts [--root <game-research 路径>]
// 环境变量：GAME_RESEARCH_ROOT（资料包根）、GAMESTUDIO_ROOT（仓库根，研究收藏 boards 所在）
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { discoverPackages } from "@gamestudio/game-design-core";
import { callTool, loadToolContracts, resolveResearchRoot } from "./tools.ts";

// ---------- 根目录解析 ----------
const rootIdx = process.argv.indexOf("--root");
const rootArg = rootIdx >= 0 ? process.argv[rootIdx + 1] : undefined;
const researchRoot = resolveResearchRoot(rootArg);
const ctx = { researchRoot };

// ---------- 启动报告（stderr：可用资料包 + 跳过包及原因，M8） ----------
const { packages, skipped } = discoverPackages(researchRoot);
console.error(`[game-design-mcp] 资料包根目录: ${researchRoot}`);
console.error(`[game-design-mcp] 可用 gameId (${packages.length}): ${packages.map((p) => p.gameId).join(", ")}`);
for (const s of skipped) {
  const preview = s.reasons.slice(0, 3).join("; ");
  console.error(`[game-design-mcp] 跳过资料包 '${s.gameId}': ${preview}${s.reasons.length > 3 ? `（共 ${s.reasons.length} 个问题）` : ""}`);
}
const tools = loadToolContracts();
console.error(`[game-design-mcp] 只读工具 ${tools.length} 个（游戏检索/界面研究/流程研究/组件研究/模式研究/研究收藏）`);

// ---------- 服务 ----------
const server = new Server(
  { name: "game-design-mcp", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools, // 冻结契约 schema 直接暴露（单一事实源）
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    return callTool(name, args, ctx);
  } catch (e) {
    // 错误信息必须可执行（SPEC 第四节）：带上可用列表等定位线索
    return { content: [{ type: "text", text: e?.message ?? String(e) }], isError: true };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[game-design-mcp] stdio 服务已启动");
