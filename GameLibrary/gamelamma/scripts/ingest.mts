#!/usr/bin/env node
// GameLamma ingest 导库脚本
// 扫描 game-research/*/ 资料包（有 manifest.json 即视为包），全量解析写入 SQLite。
// 幂等：单包事务内先 DELETE 再 INSERT，重复执行结果一致。
// 容错：单包解析失败跳过并记日志，不阻断其他包。
//
// 用法：node --experimental-strip-types scripts/ingest.mts [--dry-run] [--root <path>]
//   资料包根目录优先级：--root > GAME_RESEARCH_ROOT > 默认 ../../game-research（相对本工程）

import fs from "node:fs";
import path from "node:path";
import { initDb } from "../src/lib/db.ts";
import type {
  GameManifest,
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
const defaultRoot = path.resolve(scriptDir, "../../../game-research");
const envRoot = process.env.GAME_RESEARCH_ROOT;
const researchRoot = path.resolve(
  rootIdx >= 0 ? args[rootIdx + 1] : envRoot || defaultRoot
);

// ---------- 工具 ----------
const info = (...m) => console.log("[ingest]", ...m);
const warn = (...m) => console.warn("[ingest][WARN]", ...m);
const err = (...m) => console.error("[ingest][ERROR]", ...m);

/** 读 JSON 文件，失败抛出带文件名的错误 */
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`JSON 解析失败 ${path.relative(researchRoot, file)}: ${e.message}`);
  }
}

/** 从 game.md 提取标题与类型 */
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

// ---------- 单包导入 ----------
function importPackage(db, pkgDir) {
  const gameId = path.basename(pkgDir);
  const manifestPath = path.join(pkgDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) throw new Error("缺少 manifest.json，不是资料包目录");
  const manifest = readJson(manifestPath) as GameManifest;

  // 截图存在性校验（Windows 开发不敏感 / Linux 容器大小写敏感，提前暴露）
  const missingImages = [];

  // 1. screens.json → screens + elements
  const screensFile = path.join(pkgDir, "screens", "screens.json");
  const screens = fs.existsSync(screensFile)
    ? (readJson(screensFile) as ScreenEntry[])
    : [];
  const elementRows = [];
  const screenRows = screens.map((s) => {
    let imageRel = null;
    if (s.screenshot) {
      const abs = path.join(pkgDir, "screens", s.screenshot);
      if (fs.existsSync(abs)) {
        imageRel = s.screenshot;
      } else {
        missingImages.push(s.screenshot);
      }
    }
    for (const el of s.elements ?? []) {
      elementRows.push({
        game_id: gameId,
        screen_id: s.id,
        element_id: el.id,
        type: el.type ?? null,
        name: el.name ?? null,
        position: el.position ?? null,
        bounds_json: el.bounds ? JSON.stringify(el.bounds) : null,
        style_json: el.style ? JSON.stringify(el.style) : null,
        source: el.source ?? null,
      });
    }
    return {
      game_id: gameId,
      screen_id: s.id,
      name: s.name,
      type: s.type ?? null,
      // 缺文件仍保留页面地址（media 路由会 404 并留日志），不静默丢屏
      // 注意：screenshot 是相对 screens/ 目录的路径（img/xxx.png），页面地址为 /media/<game>/screens/<rel>
      image_path: imageRel ? toMediaUrl(gameId, imageRel) : "",
      overlay_of: s.overlayOf ?? null,
      states_json: s.states ? JSON.stringify(s.states) : null,
      flows_json: s.flows ? JSON.stringify(s.flows) : null,
    };
  });

  // 2. flows.json → flows
  const flowsFile = path.join(pkgDir, "flows", "flows.json");
  const flows = fs.existsSync(flowsFile) ? (readJson(flowsFile) as FlowEntry[]) : [];
  const flowRows = flows.map((f) => ({
    game_id: gameId,
    flow_id: f.id,
    name: f.name,
    entry: f.entry ?? null,
    exits_json: f.exits ? JSON.stringify(f.exits) : null,
    screens_json: f.screens ? JSON.stringify(f.screens) : null,
    status: f.status ?? null,
  }));

  // 3. exploration.json → explorations
  const explFile = path.join(pkgDir, "exploration.json");
  const expl = fs.existsSync(explFile)
    ? (readJson(explFile) as ExplorationFile)
    : { entries: [] };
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

  // 4. game.md / design.md → games / design_docs
  const gameMdFile = path.join(pkgDir, "game.md");
  const { title, genre } = fs.existsSync(gameMdFile)
    ? parseGameMd(fs.readFileSync(gameMdFile, "utf8"))
    : { title: gameId, genre: null };

  const coverage: GameCoverage = {
    screens: screens.length,
    flows: flows.length,
    elements: elementRows.length,
    explored: explRows.filter((r) => r.status === "explored").length,
    skipped: explRows.filter((r) => r.status === "skipped").length,
  };

  const gameRow = {
    game_id: manifest.gameId ?? gameId,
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
  };

  const designFile = path.join(pkgDir, "design", "design.md");
  let designRow = null;
  if (fs.existsSync(designFile)) {
    const docMd = fs.readFileSync(designFile, "utf8");
    const palette = parsePalette(docMd) as PaletteEntry[];
    designRow = {
      game_id: gameRow.game_id,
      doc_md: docMd,
      palette_json: JSON.stringify(palette),
    };
  }

  if (dryRun) {
    return {
      gameId,
      summary: `屏 ${screenRows.length} / 流程 ${flowRows.length} / 元素 ${elementRows.length} / 探索 ${explRows.length} / 色板 ${designRow ? JSON.parse(designRow.palette_json).length : 0}`,
      missingImages,
    };
  }

  // 5. 事务写入：先删后插（幂等）
  const tx = db.transaction(() => {
    for (const t of ["elements", "explorations", "flows", "screens", "design_docs", "games"]) {
      db.prepare(`DELETE FROM ${t} WHERE game_id = ?`).run(gameId);
    }
    db.prepare(
      `INSERT INTO games (game_id,title,genre,source,captured_at,tool,interaction_mode,environment_json,unexplored_json,coverage_json,doc_md)
       VALUES (@game_id,@title,@genre,@source,@captured_at,@tool,@interaction_mode,@environment_json,@unexplored_json,@coverage_json,@doc_md)`
    ).run(gameRow);
    const insScreen = db.prepare(
      `INSERT INTO screens (game_id,screen_id,name,type,image_path,overlay_of,states_json,flows_json)
       VALUES (@game_id,@screen_id,@name,@type,@image_path,@overlay_of,@states_json,@flows_json)`
    );
    for (const r of screenRows) insScreen.run(r);
    const insElement = db.prepare(
      `INSERT INTO elements (game_id,screen_id,element_id,type,name,position,bounds_json,style_json,source)
       VALUES (@game_id,@screen_id,@element_id,@type,@name,@position,@bounds_json,@style_json,@source)`
    );
    for (const r of elementRows) insElement.run(r);
    const insFlow = db.prepare(
      `INSERT INTO flows (game_id,flow_id,name,entry,exits_json,screens_json,status)
       VALUES (@game_id,@flow_id,@name,@entry,@exits_json,@screens_json,@status)`
    );
    for (const r of flowRows) insFlow.run(r);
    const insExpl = db.prepare(
      `INSERT INTO explorations (game_id,entry_id,screen,element,status,result,note,reason)
       VALUES (@game_id,@entry_id,@screen,@element,@status,@result,@note,@reason)`
    );
    for (const r of explRows) insExpl.run(r);
    if (designRow) {
      db.prepare(
        `INSERT INTO design_docs (game_id,doc_md,palette_json) VALUES (@game_id,@doc_md,@palette_json)`
      ).run(designRow);
    }
  });
  tx();

  return { gameId, summary: `屏 ${screenRows.length} / 流程 ${flowRows.length} / 元素 ${elementRows.length} / 探索 ${explRows.length}`, missingImages };
}

// ---------- 主流程 ----------
function main() {
  if (!fs.existsSync(researchRoot)) {
    err(`资料包根目录不存在: ${researchRoot}`);
    process.exit(1);
  }
  const pkgDirs = fs
    .readdirSync(researchRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(researchRoot, d.name, "manifest.json")))
    .map((d) => path.join(researchRoot, d.name));

  info(dryRun ? "dry-run 校验模式（不写库）" : "导库模式");
  info(`资料包根目录: ${researchRoot}，发现 ${pkgDirs.length} 个资料包`);

  const db = dryRun ? null : initDb();
  const failed = [];
  let imported = 0;

  for (const dir of pkgDirs) {
    try {
      const { gameId, summary, missingImages } = importPackage(db, dir);
      imported++;
      info(`[${gameId}] ${dryRun ? "校验" : "导入"}完成: ${summary}`);
      for (const m of missingImages) warn(`[${gameId}] 截图文件缺失: ${m}`);
    } catch (e) {
      failed.push(path.basename(dir));
      err(`[${path.basename(dir)}] 跳过: ${e.message}`);
    }
  }

  if (db) db.close();

  info(`完成: 成功 ${imported}/${pkgDirs.length}${failed.length ? `，失败包: ${failed.join(", ")}` : ""}`);
  process.exit(0);
}

main();
