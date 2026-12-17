#!/usr/bin/env node
// consistency-check.mts — 4.1-E3：Web(SQLite 投影) 与 MCP(实时读盘) 数据/引用/媒体一致性回归
// 对比维度：每游戏五表计数、全 Screen ref 与元素 id 集合、Pattern ref 集合、
//           每屏截图媒体路径经共享 resolveMedia 可定位（抽样 3 张经 MCP Image Content 校验 PNG 魔数）
// 用法：node --experimental-strip-types scripts/consistency-check.mts
// 前置：npm run ingest（投影库最新）；退出码 0=全部一致
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(projectRoot, "..");
const researchRoot = process.env.GAME_RESEARCH_ROOT ?? path.resolve(projectRoot, "../game-research");

// 0. 先重灌投影库保证最新
execFileSync(process.execPath, ["--experimental-strip-types", path.join(scriptDir, "ingest.mts")], { stdio: "pipe" });

// MCP 客户端（SDK 从 MCP 包解析）
const mcpPkg = path.resolve(repoRoot, "packages/game-design-mcp");
const req = createRequire(path.join(mcpPkg, "package.json"));
const { Client } = req("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = req("@modelcontextprotocol/sdk/client/stdio.js");
// core（gamelamma 已 file: 依赖）
const core = await import("@gamestudio/game-design-core");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.join(mcpPkg, "src", "server.ts")],
  cwd: mcpPkg,
  env: { ...process.env, GAME_RESEARCH_ROOT: researchRoot },
});
const client = new Client({ name: "consistency-check", version: "0.1.0" });
await client.connect(transport);

let failed = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};
const callText = async (tool, args) =>
  JSON.parse((await client.callTool({ name: tool, arguments: args })).content[0].text);

const { initDb } = await import("../src/lib/db.ts");
const db = initDb();

const games = db.prepare("SELECT game_id FROM games ORDER BY game_id").all();
check(`投影库游戏数 = 3（${games.map((g) => g.game_id).join(", ")}）`, games.length === 3);

let mediaSample = 0;
for (const { game_id: gid } of games) {
  // 1. 计数一致
  const mcpGame = await callText("get_game", { gameId: gid });
  const c = mcpGame.data.counts;
  const dbc = {
    screens: db.prepare("SELECT COUNT(*) c FROM screens WHERE game_id=?").get(gid).c,
    flows: db.prepare("SELECT COUNT(*) c FROM flows WHERE game_id=?").get(gid).c,
    elements: db.prepare("SELECT COUNT(*) c FROM elements WHERE game_id=?").get(gid).c,
    patterns: db.prepare("SELECT COUNT(*) c FROM patterns WHERE game_id=?").get(gid).c,
    explorationEntries: db.prepare("SELECT COUNT(*) c FROM explorations WHERE game_id=?").get(gid).c,
  };
  check(
    `[${gid}] 五表计数一致（屏/流/元素/模式/探索）`,
    c.screens === dbc.screens && c.flows === dbc.flows && c.elements === dbc.elements &&
      c.patterns === dbc.patterns && c.explorationEntries === dbc.explorationEntries,
    `MCP ${JSON.stringify(c)} vs DB ${JSON.stringify(dbc)}`
  );

  // 2. Screen ref 集合与元素 id 集合一致（逐屏）
  const dbScreens = db.prepare("SELECT screen_id FROM screens WHERE game_id=? ORDER BY screen_id").all(gid);
  for (const { screen_id: sid } of dbScreens) {
    const mcpScreen = await callText("get_screen", { screenRef: `${gid}/${sid}` });
    const mcpElIds = (mcpScreen.data.elements ?? []).map((e) => e.id).sort().join(",");
    const dbElIds = db
      .prepare("SELECT element_id FROM elements WHERE game_id=? AND screen_id=? ORDER BY element_id")
      .all(gid, sid)
      .map((r) => r.element_id)
      .join(",");
    check(`[${gid}/${sid}] ref 存在且元素 id 集合一致`, mcpScreen.ref === `${gid}/${sid}` && mcpElIds === dbElIds,
      `MCP ${mcpElIds} vs DB ${dbElIds}`);

    // 3. 媒体路径：DB 页面地址 → 共享解析器可定位真实文件
    const row = db.prepare("SELECT image_path FROM screens WHERE game_id=? AND screen_id=?").get(gid, sid);
    const rel = row.image_path.replace("/media/", "").split("/");
    if (rel.length >= 2 && row.image_path !== "") {
      try {
        const real = core.resolveMedia(researchRoot, rel[0], rel.slice(1));
        check(`[${gid}/${sid}] 媒体路径可定位`, fs.existsSync(real) && real.startsWith(path.resolve(researchRoot, gid)));
      } catch (e) {
        check(`[${gid}/${sid}] 媒体路径可定位`, false, e.message);
      }
      // 抽样 3 张走 MCP Image Content 校验 PNG 魔数
      if (mediaSample < 3 && row.image_path.endsWith(".png")) {
        const assetRef = `${gid}/${sid}/screenshot`;
        const r = await client.callTool({ name: "get_screen_asset", arguments: { assetRef } });
        const img = (r.content ?? []).find((x) => x.type === "image");
        const head = img ? Buffer.from(img.data, "base64").subarray(0, 4).toString("hex") : "";
        check(`[${assetRef}] MCP Image Content 为 PNG`, head === "89504e47", `head=${head}`);
        mediaSample++;
      }
    }
  }

  // 4. Pattern ref 集合一致
  const mcpPatterns = await callText("list_patterns", { gameId: gid });
  const dbPatterns = db
    .prepare("SELECT pattern_id FROM patterns WHERE game_id=? ORDER BY pattern_id")
    .all(gid)
    .map((r) => `${gid}/${r.pattern_id}`)
    .sort()
    .join(",");
  check(`[${gid}] Pattern ref 集合一致`,
    mcpPatterns.items.map((p) => p.ref).sort().join(",") === dbPatterns,
    `MCP ${mcpPatterns.items.map((p) => p.ref).join(",")} vs DB ${dbPatterns}`);
}

db.close();
await client.close();
console.log(failed === 0 ? "\n[E3] 全部一致" : `\n[E3] ${failed} 项不一致`);
process.exit(failed === 0 ? 0 : 1);
