#!/usr/bin/env node
// mcp-call.mts — 4.1-E 联合验收用：对真实 stdio MCP server 执行单次工具调用
// 每次调用 = 一条完整 MCP 协议会话（spawn server → connect → call → close），
// Agent 按研究需要逐次发起调用，工具选择不预编排。
// 用法：node --experimental-strip-types mcp-call.mts <toolName> '<json-args>'
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MCP_PKG = path.resolve(HERE, "../../packages/game-design-mcp");
// SDK 从 MCP 包解析（本沙盒不重复安装依赖）
const req = createRequire(path.join(MCP_PKG, "package.json"));
const { Client } = req("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = req("@modelcontextprotocol/sdk/client/stdio.js");

const tool = process.argv[2];
if (!tool) {
  console.error("用法: node --experimental-strip-types mcp-call.mts <toolName> '<json-args>'");
  process.exit(2);
}
let args = {};
if (process.argv[3]) {
  try {
    args = JSON.parse(process.argv[3]);
  } catch (e) {
    console.error("args 不是合法 JSON:", e.message);
    process.exit(2);
  }
}

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.join(MCP_PKG, "src", "server.ts")],
  cwd: MCP_PKG,
  env: { ...process.env },
});
const client = new Client({ name: "batch41-e-agent", version: "0.1.0" });
await client.connect(transport);

const result = await client.callTool({ name: tool, arguments: args });
for (const c of result.content ?? []) {
  if (c.type === "text") {
    console.log(c.text);
  } else if (c.type === "image") {
    // 图片内容落盘留档（按 assetRef 命名，避免覆盖；轨迹可复核），正文打印元信息
    const safe = String(args.assetRef ?? tool).replace(/[^\w.-]/g, "_");
    const outFile = path.join(HERE, `img-${safe}.png`);
    fs.writeFileSync(outFile, Buffer.from(c.data, "base64"));
    console.log(`[image content] mimeType=${c.mimeType} base64 ${c.data.length} chars → 已存 ${outFile}`);
  }
}
if (result.isError) process.exit(1);
await client.close();
