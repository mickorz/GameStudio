// MCP 集成测试：真实 stdio 进程 + SDK Client（不是 handler 单元测试）
// 断言哲学（基线漂移经验，见 dev-docs/experience/parallel-session-baseline-drift.md）：
//   - 结构性不变量严格断言（15 工具、ref 格式、envelope 形态、错误行为、内联 schema）
//   - 活跃数据包（crispy/plop 可能被并行会话临时改动）按运行时可用集合做结构性断言
//   - antpixelpuzzle 为稳定基线包，保持精确断言；若其失败即为真实回归信号
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG_DIR = path.resolve(HERE, "..");
const RESEARCH_ROOT = path.resolve(PKG_DIR, "../../game-research");

let client;
let available = new Set(); // 运行时可用包集合（并行会话可能临时增删）
let skippedChecks = 0; // 显式记录因资料包不可用而跳过的数据态检查（区别于真实执行）

before(async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(PKG_DIR, "src", "server.ts")],
    cwd: PKG_DIR,
    env: { ...process.env, GAME_RESEARCH_ROOT: RESEARCH_ROOT },
  });
  client = new Client({ name: "integration-test", version: "0.0.1" });
  await client.connect(transport);
  const lg = JSON.parse((await client.callTool({ name: "list_games", arguments: {} })).content[0].text);
  for (const i of lg.items) available.add(i.gameId);
});

after(async () => {
  if (client) await client.close();
  console.log(`[skip-report] 数据态检查跳过 ${skippedChecks} 项（资料包不可用；结构性检查全部真实执行）`);
});

async function call(name, args) {
  return client.callTool({ name, arguments: args ?? {} });
}
function textOf(result) {
  return JSON.parse(result.content[0].text);
}

// ---------- 结构不变量 ----------

test("tools/list 暴露 15 个工具（冻结契约，外部 $ref 已内联）", async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.length, 15);
  const names = tools.map((t) => t.name).sort();
  assert.deepEqual(names, [
    "get_board", "get_element_screens", "get_flow", "get_flow_games", "get_game",
    "get_pattern", "get_screen", "get_screen_asset", "list_boards", "list_flows",
    "list_game_screens", "list_games", "list_patterns", "list_ui_elements", "search_screens",
  ]);
  for (const t of tools) {
    assert.equal(t.inputSchema.type, "object", `${t.name} inputSchema 应为 object`);
    // 4.2 评审修正：外部 $ref 已内联，inputSchema 自包含（严格 Agent 解析器可独立解析）
    assert.ok(!JSON.stringify(t.inputSchema).includes("../"), `${t.name} inputSchema 不应含外部 $ref`);
    assert.ok(!JSON.stringify(t.inputSchema).includes("game-design-core/schemas"), `${t.name} 不应残留跨包引用路径`);
  }
  const lg = tools.find((t) => t.name === "list_games");
  assert.equal(
    lg.inputSchema.properties.filters.properties.renderer.enum.join("/"),
    "dom/canvas2d/webgl",
    "内联后枚举可直接读取"
  );
});

test("未知工具返回可执行错误", async () => {
  const r = await call("not_a_tool", {});
  assert.equal(r.isError, true);
  assert.ok(r.content[0].text.includes("未知工具"));
  assert.ok(r.content[0].text.includes("list_games"));
});

// ---------- 游戏检索 ----------

test("list_games：envelope + 证据状态透出 + 过滤排序", async () => {
  const all = textOf(await call("list_games", {}));
  assert.equal(all.total, available.size);
  assert.equal(all.items.length, available.size);
  const byId = Object.fromEntries(all.items.map((i) => [i.gameId, i]));
  // 稳定基线包精确断言
  if (available.has("antpixelpuzzle")) {
    assert.equal(byId.antpixelpuzzle.evidenceStatus, "verified");
    assert.equal(byId.antpixelpuzzle.patternCount, 8);
    const filtered = textOf(await call("list_games", { filters: { genre: ["puzzle"] } }));
    assert.deepEqual(filtered.items.map((i) => i.gameId), ["antpixelpuzzle"]);
  }
  for (const it of all.items) {
    assert.ok(["verified", "partially_verified", "unverified"].includes(it.evidenceStatus),
      `${it.gameId} 证据状态必须透出且为合法枚举`);
    assert.ok(it.patternCount >= 0);
  }
  const sorted = textOf(await call("list_games", { sort: "patterns" }));
  const counts = sorted.items.map((i) => i.patternCount);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a), "patterns 排序应为降序");
});

test("get_game（antpixelpuzzle 基线）：计数与证据状态", async () => {
  if (!available.has("antpixelpuzzle")) { skippedChecks++; return; }
  const r = textOf(await call("get_game", { gameId: "antpixelpuzzle" }));
  assert.equal(r.data.counts.screens, 4);
  assert.equal(r.data.counts.patterns, 8);
  assert.ok(r.data.gameMd.includes("蚂蚁搬画"));
  assert.equal(r.evidenceStatus, "verified");
});

test("get_game：不存在的 gameId 返回可执行错误", async () => {
  const r = await call("get_game", { gameId: "no-such-game" });
  assert.equal(r.isError, true);
  assert.ok(r.content[0].text.includes("不存在"));
  for (const gid of available) {
    assert.ok(r.content[0].text.includes(gid), `错误信息应含可用包 ${gid}`);
  }
});

// ---------- 界面研究 ----------

test("list_game_screens（antpixelpuzzle）：journey 顺序 + 分页", async () => {
  if (!available.has("antpixelpuzzle")) { skippedChecks++; return; }
  const r = textOf(await call("list_game_screens", { gameId: "antpixelpuzzle", limit: 2 }));
  assert.equal(r.total, 4);
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].screenId, "SCR-001");
});

test("search_screens：响应结构与命中", async () => {
  const r = textOf(await call("search_screens", { query: "主页" }));
  assert.equal(typeof r.total, "number");
  for (const i of r.items) {
    assert.match(i.ref, /^[a-z0-9-]+\/SCR-\d{3}$/);
    assert.ok(i.matchedReason.includes("命中"));
  }
  const empty = textOf(await call("search_screens", { query: "绝不存在的词组XYZ" }));
  assert.deepEqual(empty.items, [], "空结果为空数组非错误");
});

test("get_screen（antpixelpuzzle/SCR-001）：全量数据 + relatedScreens 可解释推荐", async () => {
  if (!available.has("antpixelpuzzle")) { skippedChecks++; return; }
  const r = textOf(await call("get_screen", { screenRef: "antpixelpuzzle/SCR-001" }));
  assert.equal(r.ref, "antpixelpuzzle/SCR-001");
  assert.ok((r.data.elements ?? []).length > 0);
  for (const rel of r.relatedScreens) {
    assert.ok(rel.ref !== r.ref, "推荐不应包含自身");
    assert.ok(rel.matchReasons.length >= 1, "每条推荐必须带 matchReasons");
    assert.ok(!rel.matchReasons.some((m) => m.includes("undefined")));
  }
});

test("get_screen_asset：真实 Image Content（base64 PNG）", async () => {
  if (!available.has("antpixelpuzzle")) { skippedChecks++; return; }
  const r = await call("get_screen_asset", { assetRef: "antpixelpuzzle/SCR-002/screenshot" });
  const image = r.content.find((c) => c.type === "image");
  assert.ok(image, "应返回 image content");
  assert.equal(image.mimeType, "image/png");
  assert.equal(Buffer.from(image.data, "base64").subarray(0, 4).toString("hex"), "89504e47");
});

test("get_screen_asset：非法 ref 返回可执行错误", async () => {
  const first = [...available][0];
  const bad = await call("get_screen_asset", { assetRef: `${first}/SCR-999/screenshot` });
  assert.equal(bad.isError, true);
  assert.ok(bad.content[0].text.includes("可用"));
});

// ---------- 流程研究 ----------

test("list_flows：结构 + flowType 过滤透传 + 跨游戏分组", async () => {
  const r = textOf(await call("list_flows", {}));
  assert.equal(typeof r.total, "number");
  for (const f of r.items) {
    assert.match(f.ref, /^[a-z0-9-]+\/FLOW-\d{3}$/);
    if (available.has(f.gameId)) {
      assert.ok(f.flowType, "迁移完成的包所有 Flow 必须有 flowType");
    }
  }
  if (!("gameId" in r) && Array.isArray(r.groups)) {
    for (const g of r.groups) {
      assert.ok(g.flowCount > 0 && g.gameCount > 0);
    }
  }
  // 过滤透传：返回项的 flowType 全部等于过滤值
  if (available.has("plop-toys")) {
    const settings = textOf(await call("list_flows", { flowType: "settings" }));
    assert.ok(settings.items.every((i) => i.flowType === "settings"));
    assert.ok(settings.items.some((i) => i.gameId === "plop-toys"), "plop 显示/声音切换为 settings");
  }
});

test("get_flow_games：按类型聚合（结构 + plop settings 锚点）", async () => {
  if (!available.has("plop-toys")) { skippedChecks++; return; }
  const r = textOf(await call("get_flow_games", { flowType: "settings" }));
  assert.ok(r.items.some((i) => i.gameId === "plop-toys"));
  for (const i of r.items) {
    assert.ok(i.flowCount >= 1);
    assert.ok(Array.isArray(i.flowRefs) && i.flowRefs.every((x) => x.startsWith(`${i.gameId}/FLOW-`)));
  }
});

// ---------- 组件研究 ----------

test("list_ui_elements：taxonomy 内部一致性（totalElements = types 求和）", async () => {
  const r = textOf(await call("list_ui_elements", {}));
  const typeSum = r.types.reduce((a, t) => a + t.count, 0);
  assert.equal(r.totalElements, typeSum, "totalElements 应等于 types 计数和（结构性不变量）");
  for (const f of r.families) {
    assert.ok(f.count > 0 && f.gameCount >= 1);
  }
});

test("get_element_screens：family 查询返回完整 elementRef", async () => {
  const all = textOf(await call("list_ui_elements", {}));
  const fam = all.families[0]?.family;
  if (!fam) { skippedChecks++; return; }
  const r = textOf(await call("get_element_screens", { family: fam }));
  for (const i of r.items) {
    for (const m of i.matchedElements) {
      assert.equal(m.elementRef.split("/").length, 3, "elementRef 必须为 {gameId}/{screenId}/{elementId} 完整三段（P0-2）");
    }
  }
});

// ---------- 模式研究 ----------

test("list_patterns：envelope + 置信度过滤透传", async () => {
  const r = textOf(await call("list_patterns", {}));
  assert.equal(typeof r.total, "number");
  const medium = textOf(await call("list_patterns", { observationConfidence: "medium" }));
  assert.ok(medium.items.every((i) => i.observationConfidence === "medium"), "过滤必须透传");
  for (const i of r.items) {
    assert.equal(i.crossGameSupport, null, "P1-1：检索阶段 crossGameSupport 保持 null");
  }
});

test("get_pattern：正反案例配对（unlock-guidance）+ P1-1 语义", async () => {
  if (!available.has("antpixelpuzzle")) { skippedChecks++; return; }
  const r = textOf(await call("get_pattern", { patternRef: "antpixelpuzzle/PAT-008" }));
  assert.ok(r.data.observation.includes("LOCKED"));
  assert.equal(r.crossGameSupport, null);
  assert.equal(r.generalizationConfidence, null);
  if (available.has("plop-toys")) {
    const pair = r.related.find((x) => x.ref === "plop-toys/PAT-002");
    assert.ok(pair, "应通过 unlock-guidance 标签配对 plop 正例");
    assert.ok(pair.matchReasons.includes("shared-tag:unlock-guidance"));
  }
});

// ---------- 研究收藏 ----------

test("list_boards / get_board：空集合与可执行错误", async () => {
  const r = textOf(await call("list_boards", {}));
  assert.equal(typeof r.total, "number");
  const bad = await call("get_board", { boardId: "no-such/BOARD-001" });
  assert.equal(bad.isError, true);
  assert.ok(bad.content[0].text.includes("不存在"));
});
