#!/usr/bin/env node
/**
 * validate-research.mjs — Research Package 交付校验（game-ui-research Skill 自检）
 * 用法：node validate-research.mjs <research-package-dir> [game-research-root]
 *
 * 校验：
 *   1. 只读边界：包目录不得位于 game-research/ 内（知识库只读）
 *   2. 必需文件：games.md / patterns.md / boards/*.json(≥1)
 *   3. 研究级别声明（games.md 内 A|B|C）
 *   4. 引用完整性：全部 ref 格式合法且指向真实知识库实体（经 @gamestudio/game-design-core）
 *   5. Element 引用必须三段全写（裸 ELM id 直接 FAIL）
 *   6. board 结构：boardId=<projectId>/BOARD-NNN、references 非空、role 枚举
 * 退出码：0=PASS，1=FAIL，2=用法错误
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "../../../..");

const pkgDir = process.argv[2];
if (!pkgDir) {
  console.error("用法: node validate-research.mjs <research-package-dir> [game-research-root]");
  process.exit(2);
}
const packageDir = path.resolve(pkgDir);
const researchRoot = path.resolve(
  process.argv[3] ?? process.env.GAME_RESEARCH_ROOT ?? path.join(REPO_ROOT, "game-research")
);

let failed = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};

// 1. 只读边界
const resolvedResearch = path.resolve(researchRoot);
if (packageDir.startsWith(resolvedResearch + path.sep) || packageDir === resolvedResearch) {
  check("只读边界：包目录不在 game-research/ 内", false, packageDir);
} else {
  check("只读边界：包目录不在 game-research/ 内", true);
}

// 2. 必需文件
for (const rel of ["games.md", "patterns.md"]) {
  check(`必需文件 ${rel}`, fs.existsSync(path.join(packageDir, rel)));
}
const boardsDir = path.join(packageDir, "boards");
const boardFiles = fs.existsSync(boardsDir)
  ? fs.readdirSync(boardsDir).filter((f) => f.endsWith(".json"))
  : [];
check("boards/ 至少一个收藏板", boardFiles.length >= 1);

// 3. 研究级别声明
const gamesMd = fs.existsSync(path.join(packageDir, "games.md"))
  ? fs.readFileSync(path.join(packageDir, "games.md"), "utf8")
  : "";
const levelMatch = gamesMd.match(/研究级别[：:]\s*(A|B|C)\b/);
check("games.md 声明研究级别（A/B/C）", levelMatch !== null);

// 4/5. 引用完整性与裸 ELM id 检测
const corePkg = path.join(REPO_ROOT, "packages", "game-design-core");
const core = await import(pathToFileURL(path.join(corePkg, "index.ts")).href);
const { discoverPackages, loadGame, parseRef } = core;

const mdFiles = [];
for (const rel of ["games.md", "patterns.md"]) {
  const f = path.join(packageDir, rel);
  if (fs.existsSync(f)) mdFiles.push({ name: rel, text: fs.readFileSync(f, "utf8") });
}
const packageMdDirs = fs
  .readdirSync(packageDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== "boards");
for (const d of packageMdDirs) {
  const f = path.join(packageDir, d.name, "screens.md");
  if (fs.existsSync(f)) mdFiles.push({ name: `${d.name}/screens.md`, text: fs.readFileSync(f, "utf8") });
}

const REF_RE = /[a-z0-9][a-z0-9-]*\/(?:SCR-\d{3}\/(?:ELM-\d{3}|STATE-\d{3}-\d{2})|FLOW-\d{3}|PAT-\d{3}|ACT-[A-Za-z0-9-]+|SCR-\d{3})/g;
const BARE_ELM_RE = /(?<![\/A-Za-z0-9-])ELM-\d{3}(?![-\w/])/g;

const refs = new Set();
let bareElmHits = [];
for (const { name, text } of mdFiles) {
  for (const m of text.match(REF_RE) ?? []) refs.add(m);
  for (const m of text.match(BARE_ELM_RE) ?? []) bareElmHits.push(`${name}: ${m}`);
}
check("发现引用（≥1）", refs.size >= 1, `共 ${refs.size} 条`);
check("Element 引用三段全写（无裸 ELM id）", bareElmHits.length === 0, bareElmHits.slice(0, 5).join("; "));

// 引用指向真实实体（经共享 core；不可用包引用视为 FAIL）
const { packages, skipped } = discoverPackages(researchRoot);
const validGames = new Map(packages.map((p) => [p.gameId, p]));
check(
  "知识库可用包（引用必须指向合法包）",
  validGames.size > 0,
  skipped.map((s) => `${s.gameId}(${s.reasons.length} 问题)`).join(", ")
);

// 预载引用到的包
const gameCache = new Map();
const loadRefTarget = (ref) => {
  const parsed = parseRef(ref);
  if (parsed.kind === "board") return { ok: true }; // board 校验在 board 结构检查中完成
  if (!validGames.has(parsed.gameId)) return { ok: false, why: `game '${parsed.gameId}' 不是合法资料包` };
  if (!gameCache.has(parsed.gameId)) gameCache.set(parsed.gameId, loadGame(researchRoot, parsed.gameId));
  const game = gameCache.get(parsed.gameId);
  try {
    if (parsed.kind === "screen") {
      if (!game.screens.some((s) => s.id === parsed.screenId)) throw new Error("screen 不存在");
    } else if (parsed.kind === "state" || parsed.kind === "element") {
      const screen = game.screens.find((s) => s.id === parsed.screenId);
      const pool = parsed.kind === "state"
        ? (screen?.states ?? []).map((x) => ({ ...x, id: x.stateId }))
        : screen?.elements ?? [];
      if (!pool.some((x) => x.id === parsed.id)) throw new Error(`${parsed.kind} 不存在`);
    } else if (parsed.kind === "flow") {
      if (!game.flows.some((f) => f.id === parsed.id)) throw new Error("flow 不存在");
    } else if (parsed.kind === "pattern") {
      if (!game.patterns.some((p) => p.id === parsed.id)) throw new Error("pattern 不存在");
    } else if (parsed.kind === "action") {
      const acts = (game.actions ?? []).filter(Boolean);
      if (!acts.some((a) => a.id === parsed.id)) throw new Error("action 不存在");
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, why: `${parsed.gameId}: ${e.message}` };
  }
};

let badRefs = [];
for (const ref of refs) {
  try {
    const r = loadRefTarget(ref);
    if (!r.ok) badRefs.push(`${ref} → ${r.why}`);
  } catch (e) {
    badRefs.push(`${ref} → 格式非法: ${e.message}`);
  }
}
check(`引用全部指向真实实体（${refs.size} 条）`, badRefs.length === 0, badRefs.slice(0, 5).join("; "));

// 6. board 结构
const BOARD_ID_RE = /^[a-z0-9][a-z0-9-]*\/BOARD-\d{3}$/;
const ROLES = new Set(["primary", "supporting", "counter-example"]);
for (const f of boardFiles) {
  try {
    const b = JSON.parse(fs.readFileSync(path.join(boardsDir, f), "utf8"));
    check(
      `[${f}] boardId 格式 <projectId>/BOARD-NNN`,
      BOARD_ID_RE.test(b.boardId ?? "") && b.boardId.startsWith(`${b.projectId}/`)
    );
    check(`[${f}] references 非空且 role 合法`,
      Array.isArray(b.references) && b.references.length >= 1 &&
      b.references.every((r) => ROLES.has(r.role) && typeof r.reason === "string" && r.reason.length > 0));
    // board 内 ref 也查存在性
    for (const r of b.references ?? []) {
      try {
        const t = loadRefTarget(r.ref);
        if (!t.ok) { check(`[${f}] 引用 ${r.ref}`, false, t.why); }
      } catch (e) {
        check(`[${f}] 引用 ${r.ref}`, false, e.message);
      }
    }
  } catch (e) {
    check(`[${f}] JSON 解析`, false, e.message);
  }
}

console.log(failed === 0 ? "\n[validate-research] PASS — Research Package 交付就绪" : `\n[validate-research] FAIL — ${failed} 项未过`);
process.exit(failed === 0 ? 0 : 1);
