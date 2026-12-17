// 资料包仓储（repository）：发现、加载、实体定位、基础检索、fingerprint
// 只读：任何函数都不写入资料包。MCP（4.1-C）与 GameLamma ingest（4.1-D）共用本模块。
//
// 注册规则（M8）：只有 validateGamePackage() PASS 的目录才是合法资料包；
// 无效包跳过并携带原因清单报告，不阻塞其他包。

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { validateGamePackage } from "../validator/index.ts";
import { GAME_ID_PATTERN } from "../references/index.ts";

// ---------- 发现 ----------

/**
 * 扫描 researchRoot 下所有含 manifest.json 的目录，逐包校验。
 * PASS → packages；FAIL → skipped（携带 errors 清单）。异常包（无法读取）同样进入 skipped。
 */
export function discoverPackages(researchRoot: string) {
  const result: { packages: any[]; skipped: any[] } = { packages: [], skipped: [] };
  if (!fs.existsSync(researchRoot)) {
    throw new Error(`资料包根目录不存在: ${researchRoot}`);
  }
  const dirs = fs
    .readdirSync(researchRoot, { withFileTypes: true })
    .filter((d: any) => d.isDirectory() && fs.existsSync(path.join(researchRoot, d.name, "manifest.json")))
    .map((d: any) => d.name);

  for (const name of dirs) {
    const dir = path.join(researchRoot, name);
    try {
      const validation = validateGamePackage(dir);
      let manifest = null;
      try {
        manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
      } catch {
        // manifest 损坏时 validation.errors 已包含解析失败原因
      }
      const gameId = manifest?.gameId ?? name;
      if (validation.ok) {
        result.packages.push({ dir, gameId, manifest, validation });
      } else {
        result.skipped.push({ dir, gameId, reasons: validation.errors });
      }
    } catch (e) {
      result.skipped.push({ dir, gameId: name, reasons: [e instanceof Error ? e.message : String(e)] });
    }
  }
  return result;
}

// ---------- 加载 ----------

function readJson(file: string, what: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${what} 读取失败: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/**
 * 加载单个游戏的全部结构化数据（game.md 保留原文）。
 * P0-3：所有读取必须先通过 validateGamePackage——损坏包即使存在 manifest.json 也不可读；
 * gameId 不存在或校验失败时抛可执行错误（含可用列表/失败原因）。
 */
export function loadGame(researchRoot: string, gameId: string): any {
  if (!GAME_ID_PATTERN.test(gameId)) {
    throw new Error(`gameId 格式非法（应为小写字母数字连字符）: ${gameId}`);
  }
  const dir = path.join(researchRoot, gameId);
  if (!fs.existsSync(path.join(dir, "manifest.json"))) {
    const available = discoverPackages(researchRoot).packages.map((p: any) => p.gameId);
    throw new Error(`gameId '${gameId}' 不存在或资料包无效。可用: ${available.join(", ") || "(无)"}`);
  }
  const validation = validateGamePackage(dir);
  if (!validation.ok) {
    const preview = validation.errors.slice(0, 5).join("；");
    const more = validation.errors.length > 5 ? `（共 ${validation.errors.length} 个问题）` : "";
    throw new Error(`资料包 '${gameId}' 校验失败，不能读取: ${preview}${more}`);
  }
  const screensFile = path.join(dir, "screens", "screens.json");
  const flowsFile = path.join(dir, "flows", "flows.json");
  const patternsFile = path.join(dir, "design", "patterns.json");
  const gameMdFile = path.join(dir, "game.md");
  const designMdFile = path.join(dir, "design", "design.md");

  return {
    dir,
    gameId,
    manifest: readJson(path.join(dir, "manifest.json"), "manifest.json"),
    screens: fs.existsSync(screensFile) ? readJson(screensFile, "screens.json") : [],
    flows: fs.existsSync(flowsFile) ? readJson(flowsFile, "flows.json") : [],
    exploration: fs.existsSync(path.join(dir, "exploration.json"))
      ? readJson(path.join(dir, "exploration.json"), "exploration.json")
      : { entries: [] },
    patterns: fs.existsSync(patternsFile) ? readJson(patternsFile, "patterns.json") : [],
    actions: readActions(path.join(dir, "evidence", "actions.jsonl")),
    gameMd: fs.existsSync(gameMdFile) ? fs.readFileSync(gameMdFile, "utf8") : null,
    designMd: fs.existsSync(designMdFile) ? fs.readFileSync(designMdFile, "utf8") : null,
  };
}

/** actions.jsonl → 记录数组（空文件返回空数组，文件缺失返回 null 由调用方决定语义） */
export function readActions(actionsFile: string): any[] | null {
  if (!fs.existsSync(actionsFile)) return null;
  return fs
    .readFileSync(actionsFile, "utf8")
    .split("\n")
    .filter((l: any) => l.trim().length > 0)
    .map((l: any) => JSON.parse(l));
}

// ---------- 实体定位 ----------

export function getScreen(game: any, screenId: string): any {
  const screen = game.screens.find((s: any) => s.id === screenId);
  if (!screen) {
    throw new Error(`screen '${screenId}' 不存在于 '${game.gameId}'。可用: ${game.screens.map((s: any) => s.id).join(", ")}`);
  }
  return screen;
}

export function getFlow(game: any, flowId: string): any {
  const flow = game.flows.find((f: any) => f.id === flowId);
  if (!flow) {
    throw new Error(`flow '${flowId}' 不存在于 '${game.gameId}'。可用: ${game.flows.map((f: any) => f.id).join(", ")}`);
  }
  return flow;
}

export function getPattern(game: any, patternId: string): any {
  const pattern = game.patterns.find((p: any) => p.id === patternId);
  if (!pattern) {
    throw new Error(
      `pattern '${patternId}' 不存在于 '${game.gameId}'。可用: ${game.patterns.map((p: any) => p.id).join(", ") || "(patterns.json 未迁移)"}`
    );
  }
  return pattern;
}

/** 在指定 Screen 内查找元素（P0-2：同一 ELM id 可能出现在多个 Screen，无 screenId 作用域的查找有歧义） */
export function getElement(game: any, screenId: string, elementId: string): { screen: any; element: any } {
  const screen = game.screens.find((s: any) => s.id === screenId);
  if (!screen) {
    throw new Error(`screen '${screenId}' 不存在于 '${game.gameId}'。可用: ${game.screens.map((s: any) => s.id).join(", ")}`);
  }
  const element = (screen.elements ?? []).find((el: any) => el.id === elementId);
  if (!element) {
    const available = (screen.elements ?? []).map((el: any) => el.id).join(", ") || "(无)";
    throw new Error(`element '${elementId}' 不存在于 ${game.gameId}/${screenId}。可用: ${available}`);
  }
  return { screen, element };
}

/** Flow 的成员 Screen 列表（按 screens.json journey 顺序） */
export function flowMemberScreens(game: any, flow: any): any[] {
  return (flow.screens ?? [])
    .map((sid: any) => game.screens.find((s: any) => s.id === sid))
    .filter(Boolean);
}

// ---------- 证据状态聚合（SPEC M7：检索结果不得隐藏证据状态） ----------

/**
 * 聚合规则（确定性，不模糊合并底层字段）：
 *   全部 verified → verified；无任何 verified 但有 partially → partially；
 *   其余（含混合）→ partially_verified；全无证据强度 → unverified。
 * verified 类：verified/true/high；partially 类：partially_verified/medium。
 */
const isVerifiedish = (s: any) => s === "verified" || s === true || s === "high";
const isPartiallyish = (s: any) => s === "partially_verified" || s === "medium";
export function evidenceStatus(statuses: (string | boolean | undefined)[]): string {
  const list = [...statuses] as (string | boolean | undefined)[];
  if (list.length === 0) return "unverified";
  if (list.every(isVerifiedish)) return "verified";
  if (list.some(isVerifiedish) || list.some(isPartiallyish)) return "partially_verified";
  return "unverified";
}

/** 游戏级证据状态：flows.status + screens 是否存在 verified transitions 的聚合 */
export function gameEvidenceStatus(game: any): string {
  const statuses = game.flows.map((f: any) => f.status);
  for (const s of game.screens) {
    for (const tr of s.transitions ?? []) {
      if (tr.verified === true) statuses.push("verified");
    }
  }
  return evidenceStatus(statuses);
}

// ---------- 基础检索 ----------

/** 通用分页（SPEC 第六节：limit 默认 10 最大 50 + offset，返回 total） */
export function paginate(
  items: any[],
  { limit = 10, offset = 0 }: { limit?: number; offset?: number } = {}
): { items: any[]; total: number; limit: number; offset: number } {
  const l = Math.min(Math.max(0, Math.floor(limit)), 50);
  const o = Math.max(0, Math.floor(offset));
  return { items: items.slice(o, o + l), total: items.length, limit: l, offset: o };
}

/**
 * 游戏 manifest 摘要（M1 多维元数据，deprecated 字段兼容读取）。
 * interactionModes 优先取 interaction.inputModes，缺失时回退 interactionMode 别名。
 */
export function gameSummary(manifest: any): any {
  return {
    gameId: manifest.gameId,
    genre: manifest.classification?.genre ?? [],
    gameplay: manifest.classification?.gameplay ?? [],
    engine: manifest.technology?.engine ?? null,
    renderers: manifest.technology?.renderers ?? [],
    inputModes: manifest.interaction?.inputModes ?? [],
    interactionModeDeprecated: manifest.interactionMode ?? null,
  };
}

// ---------- fingerprint（GameLamma ingest 失效检测用，4.1-D） ----------

function* walkFiles(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(full);
    else if (entry.isFile()) yield full;
  }
}

/**
 * 资料包内容指纹：对全部文件（相对路径归一化 + 内容 sha256）再取总 sha256。
 * 任何文件新增/删除/修改都会改变指纹；与平台路径分隔符无关。
 * 用途：ingest 增量导入与失效记录清理（评审问题 3）。
 */
export function computeFingerprint(pkgDir: string): string {
  const hash = createHash("sha256");
  const entries: string[] = [];
  for (const file of walkFiles(pkgDir)) {
    const rel = path.relative(pkgDir, file).split(path.sep).join("/");
    const contentHash = createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    entries.push(`${rel}:${contentHash}`);
  }
  entries.sort();
  hash.update(entries.join("\n"));
  return hash.digest("hex");
}
