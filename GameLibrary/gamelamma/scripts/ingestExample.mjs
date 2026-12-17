#!/usr/bin/env node
// ingestExample.mjs — ingest 脚本验收测试（真实资料包不变量断言）
// 前置：先执行 npm run ingest（本脚本会自动先跑一遍保证库是新的）
// 断言全过退出 0，任一失败打印差异并退出 1。

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "../src/lib/db.ts";

const scriptDir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const projectRoot = path.resolve(scriptDir, "..");
const researchRoot = process.env.GAME_RESEARCH_ROOT ?? path.resolve(projectRoot, "../../game-research");

// 0. 重新导入，保证被测库是最新的
execFileSync(process.execPath, ["--experimental-strip-types", path.join(scriptDir, "ingest.mts")], {
  stdio: "pipe",
});

const db = getDb();
let failed = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};

const packages = fs
  .readdirSync(researchRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(researchRoot, d.name, "manifest.json")))
  .map((d) => d.name);

// 1. games 表与资料包目录一一对应
const games = db.prepare("SELECT game_id, coverage_json FROM games ORDER BY game_id").all();
check(
  "games 数量与资料包目录一致",
  games.length === packages.length && packages.every((p) => games.some((g) => g.game_id === p)),
  `DB: ${games.map((g) => g.game_id).join(",")} / 目录: ${packages.join(",")}`
);

for (const g of games) {
  const gid = g.game_id;
  // 2. 每包 screens 数 = manifest.screens 长度
  const manifest = JSON.parse(fs.readFileSync(path.join(researchRoot, gid, "manifest.json"), "utf8"));
  const screenCount = db.prepare("SELECT COUNT(*) c FROM screens WHERE game_id=?").get(gid).c;
  check(
    `[${gid}] screens 数 = manifest 声明`,
    screenCount === (manifest.screens?.length ?? 0),
    `DB ${screenCount} vs manifest ${manifest.screens?.length}`
  );

  // 3. 每包 flows 数 = manifest.flows 长度
  const flowCount = db.prepare("SELECT COUNT(*) c FROM flows WHERE game_id=?").get(gid).c;
  check(
    `[${gid}] flows 数 = manifest 声明`,
    flowCount === (manifest.flows?.length ?? 0),
    `DB ${flowCount} vs manifest ${manifest.flows?.length}`
  );

  // 4. elements 总数 > 0 且都挂在有效屏幕上
  const orphan = db
    .prepare(
      "SELECT COUNT(*) c FROM elements e WHERE game_id=? AND NOT EXISTS (SELECT 1 FROM screens s WHERE s.game_id=e.game_id AND s.screen_id=e.screen_id)"
    )
    .get(gid).c;
  const elCount = db.prepare("SELECT COUNT(*) c FROM elements WHERE game_id=?").get(gid).c;
  check(`[${gid}] elements > 0 且无孤儿`, elCount > 0 && orphan === 0, `count=${elCount} orphan=${orphan}`);

  // 5. flows 均有 entry 屏
  const badFlow = db
    .prepare("SELECT COUNT(*) c FROM flows WHERE game_id=? AND (entry IS NULL OR entry='')")
    .get(gid).c;
  check(`[${gid}] 所有 flow 均有 entry`, badFlow === 0, `${badFlow} 个无 entry`);

  // 6. coverage_json 与各表实际计数一致（幂等正确性）
  const cov = JSON.parse(g.coverage_json);
  check(
    `[${gid}] coverage_json 与实际一致`,
    cov.screens === screenCount && cov.flows === flowCount && cov.elements === elCount,
    JSON.stringify(cov)
  );

  // 7. 所有 screens 的 image_path 指向页面地址格式，且映射到真实存在的文件（防 screens/ 重复拼接类回归）
  const rows = db.prepare("SELECT screen_id, image_path FROM screens WHERE game_id=?").all(gid);
  const badPath = rows.filter((r) => !r.image_path.startsWith("/media/")).length;
  check(`[${gid}] image_path 均为 /media/ 页面地址`, badPath === 0, `${badPath} 条异常`);
  const missingFiles = rows.filter((r) => {
    if (!r.image_path.startsWith("/media/")) return false;
    const real = path.join(researchRoot, r.image_path.slice("/media/".length));
    return !fs.existsSync(real);
  });
  check(
    `[${gid}] image_path 全部映射到真实文件`,
    missingFiles.length === 0,
    missingFiles.map((r) => `${r.screen_id}: ${r.image_path}`).join("; ")
  );
}

// 8. 幂等：再跑一遍 ingest，各表计数不变
const counts = (db, gid) =>
  ["games", "screens", "elements", "flows", "explorations", "design_docs", "patterns"]
    .map((t) => db.prepare(`SELECT COUNT(*) c FROM ${t} WHERE game_id=?`).get(gid).c)
    .join(",");
const before = games.map((g) => counts(db, g.game_id)).join("|");
db.close();
execFileSync(process.execPath, ["--experimental-strip-types", path.join(scriptDir, "ingest.mts")], {
  stdio: "pipe",
});
const db2 = getDb();
const games2 = db2.prepare("SELECT game_id FROM games ORDER BY game_id").all();
const after = games2.map((g) => counts(db2, g.game_id)).join("|");
check("重复 ingest 幂等（各表计数不变）", before === after, `${before} -> ${after}`);

// 9. Batch 4.1-D v0.3 不变量：patterns / flowType / family+layer / fingerprint
const PATTERN_COUNT = { antpixelpuzzle: 8, "crispy-squishy-3d": 8, "plop-toys": 8 };
for (const g of games2) {
  const gid = g.game_id;
  const pc = db2.prepare("SELECT COUNT(*) c FROM patterns WHERE game_id=?").get(gid).c;
  check(
    `[${gid}] patterns 数 = 迁移基线（8 条）`,
    pc === PATTERN_COUNT[gid],
    `DB ${pc} vs 预期 ${PATTERN_COUNT[gid]}`
  );
  const ftMissing = db2
    .prepare("SELECT COUNT(*) c FROM flows WHERE game_id=? AND (flow_type IS NULL OR flow_type='')")
    .get(gid).c;
  check(`[${gid}] 全部 flow 有 flowType`, ftMissing === 0, `缺 flowType: ${ftMissing}`);
  const flMissing = db2
    .prepare(
      "SELECT COUNT(*) c FROM elements WHERE game_id=? AND (family IS NULL OR family='' OR layer IS NULL OR layer='')"
    )
    .get(gid).c;
  check(`[${gid}] 全部元素有 family/layer`, flMissing === 0, `缺 family/layer: ${flMissing}`);
  const fp = db2.prepare("SELECT fingerprint FROM games WHERE game_id=?").get(gid).fingerprint;
  check(`[${gid}] fingerprint 已记录`, typeof fp === "string" && fp.length === 64);
}
const stale = db2
  .prepare("SELECT COUNT(*) c FROM ingest_status WHERE status != 'ok'")
  .get().c;
check("ingest_status 无失效记录（三包全 ok）", stale === 0);
db2.close();

console.log(failed === 0 ? "\n全部断言通过" : `\n${failed} 项失败`);
process.exit(failed === 0 ? 0 : 1);
