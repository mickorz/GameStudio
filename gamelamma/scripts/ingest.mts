#!/usr/bin/env node
// GameLamma ingest 导库脚本（Batch 4.1-D 对齐：与 MCP 共用 game-design-core 单一事实源）
// 资料包发现与合法性判定：discoverPackages()（共享 validateGamePackage，PASS 才导入，
// 跳过包连同原因写入 ingest_status）；导入后清理库中已失效（目录删除/校验失败）的包记录。
// 幂等：单包事务内先 DELETE 再 INSERT；fingerprint 随包记录，供增量检测。
//
// 用法：node --experimental-strip-types scripts/ingest.mts [--dry-run] [--root <path>]
//   资料包根目录优先级：--root > GAME_RESEARCH_ROOT > 默认 ../game-research（相对本工程）

import fs from "node:fs";
import path from "node:path";
import { discoverPackages, computeFingerprint } from "@gamestudio/game-design-core";
import { initDb } from "../src/lib/db.ts";
import type {
  ScreenEntry,
  FlowEntry,
  ExplorationFile,
  GameCoverage,
  PaletteEntry,
} from "../src/lib/types.ts";

// ---------- CLI 参数 ----------
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const rootIdx = args.indexOf("--root");
const scriptDir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const defaultRoot = path.resolve(scriptDir, "../../game-research");
const envRoot = process.env.GAME_RESEARCH_ROOT;
const researchRoot = path.resolve(
  rootIdx >= 0 ? args[rootIdx + 1] : envRoot || defaultRoot
);

// ---------- 工具 ----------
const info = (...m) => console.log("[ingest]", ...m);
const warn = (...m) => console.warn("[ingest][WARN]", ...m);
const err = (...m) => console.error("[ingest][ERROR]", ...m);

/** 从 game.md 提取标题与类型（展示用投影，validator 不管阅读体验） */
function parseGameMd(md) {
  const titleMatch = md.match(/^#\s+(.+)$/m);
  const genreMatch = md.match(/^-\s*类型：(.+)$/m);
  let title = titleMatch ? titleMatch[1].trim() : "";
  // 去掉标题尾部括号里的 gameId（如「蚂蚁搬画（antpixelpuzzle）」）
  title = title.replace(/[（(]\s*[\w-]+\s*[）)]\s*$/, "").trim() || title;
  let genre = genreMatch ? genreMatch[1].trim() : null;
  // 类型行截断到第一个括号说明前（如「3D 解压捏捏（Three.js ... 渲染）」→ 3D 解压捏捏）
  if (genre) genre = genre.replace(/[（(].*$/, "").trim();
  return { title, genre };
}

/** 从 design.md 提取调色板表格（| 用途 | HEX | 出现界面 |），跳过表头与分隔行 */
function parsePalette(md) {
  const palette = [];
  for (const line of md.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").map((c) => c.trim()).filter((c) => c.length > 0);
    if (cells.length < 2) continue;
    if (/^[-\s:]+$/.test(cells[0])) continue; // 分隔行
    if (/用途/.test(cells[0])) continue; // 表头
    palette.push({ purpose: cells[0], hex: cells[1] ?? "", scenes: cells[2] ?? "" });
  }
  return palette;
}

/** 资料包内相对路径 → 站点页面地址（/media/<gameId>/screens/img/xxx.png） */
function toMediaUrl(gameId, relPath) {
  return `/media/${gameId}/screens/${relPath.split("\\").join("/")}`;
}

// ---------- 单包导入（dir 已通过共享 validator；gameId 与目录名一致） ----------
function importPackage(db, pkg, gameId) {
  const { dir, manifest } = pkg;
  const fingerprint = computeFingerprint(dir);

  // 1. screens.json → screens + elements
  const screens = (fs.existsSync(path.join(dir, "screens", "screens.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "screens", "screens.json"), "utf8"))
    : []) as ScreenEntry[];
  const elementRows = [];
  const screenRows = screens.map((s) => ({
    game_id: gameId,
    screen_id: s.id,
    name: s.name,
    type: s.type ?? null,
    // screenshot 相对 screens/ 目录；媒体路由经共享解析器安全读取，缺文件时页面 404 留痕
    image_path: s.screenshot ? toMediaUrl(gameId, s.screenshot) : "",
    // 可选核心玩法演示视频（对齐 appllama inline video；缺文件时页面降级截图并 404 留痕）
    video_path: s.video ? toMediaUrl(gameId, s.video) : null,
    video_bg: s.videoBg ?? null,
    overlay_of: s.overlayOf ?? null,
    states_json: s.states ? JSON.stringify(s.states) : null,
    flows_json: s.flows ? JSON.stringify(s.flows) : null,
    sampling_note: s.samplingNote ?? null,
  }));
  for (const s of screens) {
    for (const el of s.elements ?? []) {
      elementRows.push({
        game_id: gameId,
        screen_id: s.id,
        element_id: el.id,
        type: el.type ?? null,
        family: el.family ?? null,
        layer: el.layer ?? null,
        name: el.name ?? null,
        position: el.position ?? null,
        bounds_json: el.bounds ? JSON.stringify(el.bounds) : null,
        style_json: el.style ? JSON.stringify(el.style) : null,
        source: el.source ?? null,
        interaction_json: el.interaction ? JSON.stringify(el.interaction) : null,
        note: el.note ?? null,
      });
    }
  }

  // 2. flows.json → flows
  const flows = (fs.existsSync(path.join(dir, "flows", "flows.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "flows", "flows.json"), "utf8"))
    : []) as FlowEntry[];
  const flowRows = flows.map((f) => ({
    game_id: gameId,
    flow_id: f.id,
    name: f.name,
    flow_type: f.flowType ?? null,
    entry: f.entry ?? null,
    exits_json: f.exits ? JSON.stringify(f.exits) : null,
    screens_json: f.screens ? JSON.stringify(f.screens) : null,
    status: f.status ?? null,
    note: f.note ?? null,
  }));

  // 3. exploration.json → explorations
  const expl = (fs.existsSync(path.join(dir, "exploration.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "exploration.json"), "utf8"))
    : { entries: [] }) as ExplorationFile;
  const explRows = (expl.entries ?? []).map((e) => ({
    game_id: gameId,
    entry_id: e.id,
    screen: e.screen ?? null,
    element: e.element ?? null,
    status: e.status ?? null,
    result: e.result ?? null,
    note: e.note ?? null,
    reason: e.reason ?? null,
  }));

  // 4. patterns.json → patterns（M4/F2）
  const patterns = (fs.existsSync(path.join(dir, "design", "patterns.json"))
    ? JSON.parse(fs.readFileSync(path.join(dir, "design", "patterns.json"), "utf8"))
    : []) as {
    id: string;
    name: string;
    observation: string;
    interpretation?: string;
    evidence?: object;
    observationConfidence: string;
    tags?: string[];
  }[];
  const patternRows = patterns.map((p) => ({
    game_id: gameId,
    pattern_id: p.id,
    name: p.name,
    observation: p.observation,
    interpretation: p.interpretation ?? null,
    evidence_json: p.evidence ? JSON.stringify(p.evidence) : null,
    observation_confidence: p.observationConfidence,
    tags_json: p.tags ? JSON.stringify(p.tags) : null,
  }));

  // 5. game.md / design.md → games / design_docs
  const gameMdFile = path.join(dir, "game.md");
  const { title, genre } = fs.existsSync(gameMdFile)
    ? parseGameMd(fs.readFileSync(gameMdFile, "utf8"))
    : { title: gameId, genre: null };

  const coverage: GameCoverage = {
    screens: screenRows.length,
    flows: flowRows.length,
    elements: elementRows.length,
    explored: explRows.filter((r) => r.status === "explored").length,
    skipped: explRows.filter((r) => r.status === "skipped").length,
  };

  const gameRow = {
    game_id: gameId,
    title,
    genre,
    source: manifest.source ?? null,
    captured_at: manifest.capturedAt ?? null,
    tool: manifest.tool ?? null,
    interaction_mode: manifest.interactionMode ?? null,
    environment_json: manifest.environment ? JSON.stringify(manifest.environment) : null,
    unexplored_json: manifest.unexplored ? JSON.stringify(manifest.unexplored) : null,
    coverage_json: JSON.stringify(coverage),
    doc_md: fs.existsSync(gameMdFile) ? fs.readFileSync(gameMdFile, "utf8") : null,
    classification_json: manifest.classification ? JSON.stringify(manifest.classification) : null,
    technology_json: manifest.technology ? JSON.stringify(manifest.technology) : null,
    interaction_json: manifest.interaction ? JSON.stringify(manifest.interaction) : null,
    fingerprint,
  };

  const designFile = path.join(dir, "design", "design.md");
  let designRow = null;
  if (fs.existsSync(designFile)) {
    const docMd = fs.readFileSync(designFile, "utf8");
    const palette = parsePalette(docMd) as PaletteEntry[];
    designRow = {
      game_id: gameId,
      doc_md: docMd,
      palette_json: JSON.stringify(palette),
    };
  }

  if (dryRun) {
    return {
      summary: `屏 ${screenRows.length} / 流程 ${flowRows.length} / 元素 ${elementRows.length} / 探索 ${explRows.length} / 模式 ${patternRows.length}`,
      fingerprint,
    };
  }

  // 6. 事务写入：先删后插（幂等）
  const tx = db.transaction(() => {
    for (const t of ["elements", "explorations", "flows", "screens", "design_docs", "patterns", "games"]) {
      db.prepare(`DELETE FROM ${t} WHERE game_id = ?`).run(gameId);
    }
    db.prepare(
      `INSERT INTO games (game_id,title,genre,source,captured_at,tool,interaction_mode,environment_json,unexplored_json,coverage_json,doc_md,classification_json,technology_json,interaction_json,fingerprint)
       VALUES (@game_id,@title,@genre,@source,@captured_at,@tool,@interaction_mode,@environment_json,@unexplored_json,@coverage_json,@doc_md,@classification_json,@technology_json,@interaction_json,@fingerprint)`
    ).run(gameRow);
    const insScreen = db.prepare(
      `INSERT INTO screens (game_id,screen_id,name,type,image_path,video_path,video_bg,overlay_of,states_json,flows_json,sampling_note)
       VALUES (@game_id,@screen_id,@name,@type,@image_path,@video_path,@video_bg,@overlay_of,@states_json,@flows_json,@sampling_note)`
    );
    for (const r of screenRows) insScreen.run(r);
    const insElement = db.prepare(
      `INSERT INTO elements (game_id,screen_id,element_id,type,family,layer,name,position,bounds_json,style_json,source,interaction_json,note)
       VALUES (@game_id,@screen_id,@element_id,@type,@family,@layer,@name,@position,@bounds_json,@style_json,@source,@interaction_json,@note)`
    );
    for (const r of elementRows) insElement.run(r);
    const insFlow = db.prepare(
      `INSERT INTO flows (game_id,flow_id,name,flow_type,entry,exits_json,screens_json,status,note)
       VALUES (@game_id,@flow_id,@name,@flow_type,@entry,@exits_json,@screens_json,@status,@note)`
    );
    for (const r of flowRows) insFlow.run(r);
    const insExpl = db.prepare(
      `INSERT INTO explorations (game_id,entry_id,screen,element,status,result,note,reason)
       VALUES (@game_id,@entry_id,@screen,@element,@status,@result,@note,@reason)`
    );
    for (const r of explRows) insExpl.run(r);
    const insPattern = db.prepare(
      `INSERT INTO patterns (game_id,pattern_id,name,observation,interpretation,evidence_json,observation_confidence,tags_json)
       VALUES (@game_id,@pattern_id,@name,@observation,@interpretation,@evidence_json,@observation_confidence,@tags_json)`
    );
    for (const r of patternRows) insPattern.run(r);
    if (designRow) {
      db.prepare(
        `INSERT INTO design_docs (game_id,doc_md,palette_json) VALUES (@game_id,@doc_md,@palette_json)`
      ).run(designRow);
    }
  });
  tx();

  return {
    summary: `屏 ${screenRows.length} / 流程 ${flowRows.length} / 元素 ${elementRows.length} / 探索 ${explRows.length} / 模式 ${patternRows.length}`,
    fingerprint,
  };
}

// ---------- 主流程 ----------
function main() {
  if (!fs.existsSync(researchRoot)) {
    err(`资料包根目录不存在: ${researchRoot}`);
    process.exit(1);
  }
  info(dryRun ? "dry-run 校验模式（不写库）" : "导库模式");
  info(`资料包根目录: ${researchRoot}（共享 validator 判定，M8 单一事实源）`);

  const { packages, skipped } = discoverPackages(researchRoot);
  info(`发现 ${packages.length + skipped.length} 个候选，合法 ${packages.length}，跳过 ${skipped.length}`);

  const db = dryRun ? null : initDb();
  let imported = 0;
  const importedIds = new Set<string>();
  const now = new Date().toISOString();

  for (const pkg of packages) {
    const gameId = pkg.gameId;
    try {
      const { summary, fingerprint } = importPackage(db, pkg, gameId);
      imported++;
      importedIds.add(gameId);
      info(`[${gameId}] ${dryRun ? "校验" : "导入"}完成: ${summary}`);
      if (!dryRun) {
        db!
          .prepare(
            `INSERT INTO ingest_status (game_id,status,reasons_json,fingerprint,ingested_at)
             VALUES (?,?,?,?,?)
             ON CONFLICT(game_id) DO UPDATE SET status=excluded.status, reasons_json=NULL, fingerprint=excluded.fingerprint, ingested_at=excluded.ingested_at`
          )
          .run(gameId, "ok", null, fingerprint, now);
      }
    } catch (e) {
      err(`[${gameId}] 跳过: ${e.message}`);
      if (!dryRun) {
        db!
          .prepare(
            `INSERT INTO ingest_status (game_id,status,reasons_json,fingerprint,ingested_at)
             VALUES (?,?,?,?,?)
             ON CONFLICT(game_id) DO UPDATE SET status=excluded.status, reasons_json=excluded.reasons_json, fingerprint=excluded.fingerprint, ingested_at=excluded.ingested_at`
          )
          .run(gameId, "failed", JSON.stringify([e.message]), null, now);
      }
    }
  }

  // 跳过包登记（含原因清单，评审要求：失效不保留为有效检索记录）
  for (const s of skipped) {
    warn(`[${s.gameId}] 校验跳过: ${s.reasons.slice(0, 2).join("；")}${s.reasons.length > 2 ? `（共 ${s.reasons.length} 个问题）` : ""}`);
    if (!dryRun) {
      db!
        .prepare(
          `INSERT INTO ingest_status (game_id,status,reasons_json,fingerprint,ingested_at)
           VALUES (?,?,?,?,?)
           ON CONFLICT(game_id) DO UPDATE SET status=excluded.status, reasons_json=excluded.reasons_json, fingerprint=excluded.fingerprint, ingested_at=excluded.ingested_at`
        )
        .run(s.gameId, "skipped", JSON.stringify(s.reasons), null, now);
    }
  }

  // 失效清理：库中存在但本轮不在合法包集合内的 gameId，全部删除（目录被删/损坏的包不再有效）
  if (!dryRun) {
    const dbIds = (db!.prepare("SELECT game_id FROM games").all() as { game_id: string }[]).map(
      (r) => r.game_id
    );
    const stale = dbIds.filter((id) => !importedIds.has(id));
    for (const id of stale) {
      const tx = db!.transaction(() => {
        for (const t of ["elements", "explorations", "flows", "screens", "design_docs", "patterns", "games"]) {
          db!.prepare(`DELETE FROM ${t} WHERE game_id = ?`).run(id);
        }
      });
      tx();
      warn(`[失效清理] '${id}' 已不在合法资料包集合，投影记录已删除`);
    }
    if (stale.length > 0) info(`失效清理完成：${stale.length} 包`);
  }

  if (db) db.close();

  info(
    `完成: 成功 ${imported}/${packages.length}${skipped.length ? `，跳过 ${skipped.length}` : ""}${
      dryRun ? "（dry-run 未写库）" : ""
    }`
  );
  process.exit(0);
}

main();
