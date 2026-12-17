// MCP 集成测试：真实 stdio 进程 + SDK Client（不是 handler 单元测试）
// 覆盖：tools/list 15 工具契约、六组研究场景的真实数据调用、截图 Image Content、
// 可执行错误（isError + 可用列表）、正反案例配对（unlock-guidance）、relatedScreens 门槛建议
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

before(async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(PKG_DIR, "src", "server.ts")],
    cwd: PKG_DIR,
    env: { ...process.env, GAME_RESEARCH_ROOT: RESEARCH_ROOT },
  });
  client = new Client({ name: "integration-test", version: "0.0.1" });
  await client.connect(transport);
});

after(async () => {
  if (client) await client.close();
});

async function call(name, args) {
  return client.callTool({ name, arguments: args ?? {} });
}
function textOf(result) {
  return JSON.parse(result.content[0].text);
}

test("tools/list 暴露 15 个工具（冻结契约）", async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.length, 15);
  const names = tools.map((t) => t.name).sort();
  assert.deepEqual(names, [
    "get_board", "get_element_screens", "get_flow", "get_flow_games", "get_game",
    "get_pattern", "get_screen", "get_screen_asset", "list_boards", "list_flows",
    "list_game_screens", "list_games", "list_patterns", "list_ui_elements", "search_screens",
  ]);
  // 冻结 schema 直接暴露：每个工具带 properties 形态的 inputSchema
  for (const t of tools) {
    assert.equal(t.inputSchema.type, "object", `${t.name} inputSchema 应为 object`);
  }
});

// 组一 · 游戏检索
test("list_games：三包全量 + 过滤与排序 + 证据状态透出", async () => {
  const all = textOf(await call("list_games", {}));
  assert.equal(all.total, 3);
  const byId = Object.fromEntries(all.items.map((i) => [i.gameId, i]));
  assert.equal(byId.antpixelpuzzle.evidenceStatus, "verified");
  // 脆皮 FLOW-002 partially_verified / FLOW-003 unverified → 游戏级聚合不得掩盖
  assert.equal(byId["crispy-squishy-3d"].evidenceStatus, "partially_verified");
  const filtered = textOf(await call("list_games", { filters: { genre: ["puzzle"] } }));
  assert.deepEqual(filtered.items.map((i) => i.gameId), ["antpixelpuzzle"]);
  const sorted = textOf(await call("list_games", { sort: "patterns" }));
  assert.equal(sorted.items[0].patternCount, 8);
});

test("get_game：计数与证据状态", async () => {
  const r = textOf(await call("get_game", { gameId: "antpixelpuzzle" }));
  assert.equal(r.ref, "antpixelpuzzle");
  assert.equal(r.data.counts.screens, 4);
  assert.equal(r.data.counts.patterns, 8);
  assert.ok(r.data.gameMd.includes("蚂蚁搬画"));
  assert.equal(r.evidenceStatus, "verified");
});

test("get_game：不存在的 gameId 返回可执行错误", async () => {
  const r = await call("get_game", { gameId: "no-such-game" });
  assert.equal(r.isError, true);
  assert.ok(r.content[0].text.includes("不存在"));
  assert.ok(r.content[0].text.includes("antpixelpuzzle"), "错误信息应带可用列表");
});

// 组二 · 界面研究
test("list_game_screens：journey 顺序 + 分页", async () => {
  const r = textOf(await call("list_game_screens", { gameId: "antpixelpuzzle", limit: 2 }));
  assert.equal(r.total, 4);
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].screenId, "SCR-001");
});

test("search_screens：关键词跨游戏命中", async () => {
  const r = textOf(await call("search_screens", { query: "教学" }));
  assert.ok(r.total >= 2, "教学关键词应命中蚂蚁搬画教学相关屏");
  assert.ok(r.items.every((i) => i.ref.includes("/SCR-")));
});

test("get_screen：全量数据 + relatedScreens 可解释推荐", async () => {
  const r = textOf(await call("get_screen", { screenRef: "antpixelpuzzle/SCR-002" }));
  assert.equal(r.ref, "antpixelpuzzle/SCR-002");
  assert.equal(r.data.id, "SCR-002");
  assert.ok(Array.isArray(r.data.elements));
  // M6：推荐不为凑数，均带可解释理由；不含自身
  for (const rel of r.relatedScreens) {
    assert.ok(rel.ref !== r.ref, "推荐不应包含自身");
    assert.ok(rel.matchReasons.length >= 1);
  }
});

test("get_screen_asset：真实 Image Content（base64 PNG）", async () => {
  const r = await call("get_screen_asset", { assetRef: "antpixelpuzzle/SCR-002/screenshot" });
  assert.equal(r.isError, undefined);
  const image = r.content.find((c) => c.type === "image");
  assert.ok(image, "应返回 image content");
  assert.equal(image.mimeType, "image/png");
  const head = Buffer.from(image.data, "base64").subarray(0, 4).toString("hex");
  assert.equal(head, "89504e47", "解码后应为 PNG 魔数");
});

test("get_screen_asset：state 截图与非法 ref", async () => {
  // 找一个带 states 的真实屏（脆皮 SCR-001）
  const screen = textOf(await call("get_screen", { screenRef: "crispy-squishy-3d/SCR-001" }));
  const state = (screen.data.states ?? [])[0];
  if (state) {
    const r = await call("get_screen_asset", {
      assetRef: `crispy-squishy-3d/SCR-001/${state.stateId}/screenshot`,
    });
    assert.ok(r.content.find((c) => c.type === "image"));
  }
  const bad = await call("get_screen_asset", { assetRef: "antpixelpuzzle/SCR-999/screenshot" });
  assert.equal(bad.isError, true);
  assert.ok(bad.content[0].text.includes("可用"));
});

// 组三 · 流程研究
test("list_flows：跨游戏聚合 + flowType 过滤", async () => {
  const all = textOf(await call("list_flows", {}));
  assert.equal(all.total, 10);
  assert.ok(Array.isArray(all.groups) && all.groups.length >= 6, "跨游戏 flowType 聚合分组");
  const entry = textOf(await call("list_flows", { flowType: "game_entry" }));
  assert.equal(entry.total, 2, "game_entry 应命中蚂蚁 FLOW-002 + 脆皮 FLOW-001");
  assert.deepEqual(entry.items.map((i) => i.gameId).sort(), ["antpixelpuzzle", "crispy-squishy-3d"]);
});

test("get_flow：Flow 全量 + 成员屏", async () => {
  const r = textOf(await call("get_flow", { flowRef: "antpixelpuzzle/FLOW-001" }));
  assert.equal(r.data.flowType, "level_selection");
  assert.equal(r.memberScreens.length, 2);
});

test("get_flow_games：按类型聚合跨游戏（非名称匹配）", async () => {
  const r = textOf(await call("get_flow_games", { flowType: "core_gameplay_loop" }));
  assert.equal(r.total, 2);
  assert.deepEqual(r.items.map((i) => i.gameId).sort(), ["crispy-squishy-3d", "plop-toys"]);
});

// 组四 · 组件研究
test("list_ui_elements：type/family taxonomy 与跨游戏计数", async () => {
  const r = textOf(await call("list_ui_elements", {}));
  assert.equal(r.totalElements, 62);
  const families = r.families.map((f) => f.family);
  for (const expected of ["primary_action", "navigation", "game_board", "settings_control"]) {
    assert.ok(families.includes(expected), `families 应含 ${expected}`);
  }
  const gameBoard = r.families.find((f) => f.family === "game_board");
  assert.equal(gameBoard.count, 8);
  assert.equal(gameBoard.gameCount, 2);
});

test("get_element_screens：family 跨游戏查询（HUD 对比场景）", async () => {
  const r = textOf(await call("get_element_screens", { family: "progress_indicator" }));
  assert.ok(r.total >= 2, "progress_indicator 应跨蚂蚁/plop 多屏命中");
  assert.ok(r.items.every((i) => i.matchedElements.every((m) => m.elementRef.split("/").length === 3)));
});

// 组五 · 模式研究
test("list_patterns：24 条全量 + 置信度过滤", async () => {
  const all = textOf(await call("list_patterns", {}));
  assert.equal(all.total, 24);
  const medium = textOf(await call("list_patterns", { observationConfidence: "medium" }));
  assert.equal(medium.total, 2);
  assert.ok(medium.items.every((i) => i.gameId === "crispy-squishy-3d"));
});

test("get_pattern：正反案例配对（unlock-guidance 共享标签）", async () => {
  const r = textOf(await call("get_pattern", { patternRef: "antpixelpuzzle/PAT-008" }));
  assert.equal(r.data.name.includes("LOCKED"), true);
  // P1-1：MCP 只出候选 + matchReasons，crossGameSupport 保持 null 待研究期确认
  const pair = r.related.find((x) => x.ref === "plop-toys/PAT-002");
  assert.ok(pair, "应通过 unlock-guidance 标签配对 plop 正例");
  assert.ok(pair.matchReasons.includes("shared-tag:unlock-guidance"));
  assert.equal(r.crossGameSupport, null);
  assert.equal(r.generalizationConfidence, null);
});

// 组六 · 研究收藏
test("list_boards / get_board：空集合与可执行错误", async () => {
  const r = textOf(await call("list_boards", {}));
  assert.equal(r.total, 0, "尚无研究收藏，空结果非错误");
  const bad = await call("get_board", { boardId: "no-such/BOARD-001" });
  assert.equal(bad.isError, true);
  assert.ok(bad.content[0].text.includes("不存在"));
});

test("未知工具返回可执行错误", async () => {
  const r = await call("not_a_tool", {});
  assert.equal(r.isError, true);
  assert.ok(r.content[0].text.includes("未知工具"));
  assert.ok(r.content[0].text.includes("list_games"));
});
