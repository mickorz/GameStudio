#!/usr/bin/env node
/**
 * scan-games.mjs — 扫描一个目录，识别里面的游戏单元（支持单个游戏 / 多个游戏）
 *
 * 用法：
 *   node scripts/scan-games.mjs <目录> [--out <manifest.json>]
 *
 * 支持的目录形态：
 *   1) 单个游戏目录：含 README.md / game.md / package.json / manifest.json / cover.webp / screenshots/
 *   2) 多游戏父目录：其直接子目录是游戏目录（如游戏库）
 *   3) 仓库游戏集合：<目录>/games/<游戏目录>（如 Jack-Z-TapTap-Play-Games）
 *
 * 输出 JSON：{ mode: "single"|"multiple", root, count, games: [{ gameId, title, dir, evidence }] }
 * 随后由 Agent 逐条按 references/output-contract.md 产出分类 JSON（每条一个文件）。
 */
import fs from "node:fs";
import path from "node:path";

const IGNORE = new Set([
  "node_modules", ".git", "dist", "build", ".next", ".cache", "docs", "requirements",
  "preview", "ai", "tests", "screenshots", "assets", "public", "src", "template",
]);
const GAME_SIGNALS = ["README.md", "readme.md", "game.md", "package.json", "manifest.json", "cover.webp", "screenshots", "index.html"];

const args = process.argv.slice(2);
const dirArg = args.find((a) => !a.startsWith("--"));
if (!dirArg) {
  console.error("用法: node scripts/scan-games.mjs <目录> [--out <manifest.json>]");
  process.exit(2);
}
const root = path.resolve(dirArg);
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  console.error(`目录不存在: ${root}`);
  process.exit(2);
}

function readText(f, max = 2000) {
  try { return fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").slice(0, max); } catch { return ""; }
}

function looksLikeGameDir(dir) {
  return GAME_SIGNALS.some((f) => fs.existsSync(path.join(dir, f)));
}

function gameInfo(dir) {
  const base = path.basename(dir);
  const pkgPath = path.join(dir, "package.json");
  const manifestPath = path.join(dir, "manifest.json");
  let pkg = null, manifest = null;
  try { pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")); } catch {}
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch {}

  const readmePath = ["README.md", "readme.md", "game.md", "requirements/GAMEPLAY.md"].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
  const readme = readmePath ? readText(readmePath, 4000) : "";

  // 标题：README 首行 # 标题 / manifest/package 的 name
  let title = manifest?.name ?? manifest?.title ?? "";
  const h1 = readme.match(/^#\s+(.+)$/m);
  if (!title && h1) title = h1[1].trim();
  if (!title) title = pkg?.name ?? base;
  title = title.replace(/[（(]\s*[\w-]+\s*[）)]\s*$/, "").trim();

  // 副标题（Jack-Z 仓库格式：**大类 · 小类**）
  let subtitle = "";
  const sub = readme.match(/^\*\*([^*\n]+)\*\*\s*$/m);
  if (sub) subtitle = sub[1].trim();

  // 玩法摘要：优先「怎么玩/玩法/核心」段落，否则 README 前 600 字
  let excerpt = "";
  const play = readme.match(/(?:##\s*(?:怎么玩|玩法|玩法说明|核心玩法|Gameplay)[^\n]*\n)([\s\S]{0,900})/);
  if (play) excerpt = play[1].trim();
  if (!excerpt) excerpt = readme.replace(/^#.*$/m, "").replace(/\*\*[^*]+\*\*/g, "").trim().slice(0, 600);

  const gameId = (manifest?.gameId ?? manifest?.id ?? pkg?.name ?? base)
    .toString().replace(/\s+/g, "-");
  const deps = { ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) };
  const framework = deps.three ? `three.js ${deps.three}` : deps.phaser ? `phaser ${deps.phaser}` : deps.pixi ? "pixi" : manifest?.engine ?? null;

  const shotsDir = ["screenshots", "preview/screenshots"].map((d) => path.join(dir, d)).find((d) => fs.existsSync(d));
  const screenshots = shotsDir && fs.statSync(shotsDir).isDirectory()
    ? fs.readdirSync(shotsDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).length
    : 0;

  return {
    gameId,
    title,
    subtitle,
    dir: path.relative(process.cwd(), dir).split(path.sep).join("/"),
    evidence: {
      readmePath: readmePath ? path.relative(process.cwd(), readmePath).split(path.sep).join("/") : null,
      excerpt,
      screenshots,
      framework,
    },
  };
}

// ---------- 形态判定 ----------
let mode = "single";
let gameDirs = [];

const gamesDir = path.join(root, "games");
if (fs.existsSync(gamesDir) && fs.statSync(gamesDir).isDirectory()) {
  gameDirs = fs.readdirSync(gamesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !IGNORE.has(d.name) && looksLikeGameDir(path.join(gamesDir, d.name)))
    .map((d) => path.join(gamesDir, d.name));
  if (gameDirs.length) mode = "multiple";
}

if (!gameDirs.length) {
  const subDirs = fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && !IGNORE.has(d.name))
    .map((d) => path.join(root, d.name))
    .filter((d) => looksLikeGameDir(d));
  if (subDirs.length >= 1) {
    // 根目录自身也可能是游戏集（README + 子目录），只要有游戏样子子目录就按多游戏处理
    gameDirs = subDirs;
    mode = "multiple";
  }
}

if (!gameDirs.length) {
  if (looksLikeGameDir(root)) {
    gameDirs = [root];
    mode = "single";
  } else {
    console.error(`未在 ${root} 发现游戏目录（需要 README.md/game.md/package.json/manifest.json/cover.webp/screenshots 之一，或 <目录>/games/*）`);
    process.exit(1);
  }
}

function expand(dir) {
  const hasOwnMeta = fs.existsSync(path.join(dir, "package.json")) || fs.existsSync(path.join(dir, "manifest.json"));
  if (hasOwnMeta) return [dir];
  const kids = fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && !IGNORE.has(d.name))
    .map((d) => path.join(dir, d.name))
    .filter((d) => looksLikeGameDir(d));
  if (kids.length >= 1) return kids.flatMap(expand);
  return [dir];
}
const flatDirs = [...new Set(gameDirs.flatMap(expand))];
const games = [];
const seen = new Map();
for (const d of flatDirs) {
  const g = gameInfo(d);
  const n = (seen.get(g.gameId) ?? 0) + 1;
  seen.set(g.gameId, n);
  if (n > 1) g.gameId = `${g.gameId}-${n}`;
  games.push(g);
}
const out = { mode, root: path.relative(process.cwd(), root).split(path.sep).join("/") || ".", count: games.length, games };

const outIdx = args.indexOf("--out");
if (outIdx >= 0 && args[outIdx + 1]) {
  const outFile = path.resolve(args[outIdx + 1]);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + "\n");
  console.log(`扫描完成（${mode}，${games.length} 个游戏）→ ${outFile}`);
} else {
  console.log(JSON.stringify(out, null, 2));
}
