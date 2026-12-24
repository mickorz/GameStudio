// P10.4 设计文档存储层：原子写入、服务端版本号、条件更新、按游戏互斥。
// 所有 design/design.meta 的磁盘读写必须经此模块，禁止散落 writeFileSync。
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs"));

export function validGameId(gameId: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(gameId);
}

export function designPaths(gameId: string) {
  const dir = path.resolve(ROOT, gameId);
  return {
    dir,
    docFile: path.resolve(dir, "design.op"),
    revFile: path.resolve(dir, "design.op.rev"),
    metaFile: path.resolve(dir, "design.meta.json"),
  };
}

// 按游戏互斥：同 gameId 的写操作串行化（进程内单实例假设，多实例部署需外部锁）
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(gameId: string, fn: () => Promise<T> | T): Promise<T> {
  const prev = locks.get(gameId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(gameId, next.catch(() => {}));
  return next;
}

// 原子替换写：同目录临时文件 + rename（同卷 rename 为原子操作）
function atomicWrite(file: string, data: string): void {
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tmp, data, "utf8");
  fs.renameSync(tmp, file);
}

export function readRev(gameId: string): number {
  const { revFile } = designPaths(gameId);
  try {
    const n = parseInt(fs.readFileSync(revFile, "utf8"), 10);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export type ReadDocResult = { doc: string; rev: number };

/** 读取设计文档。文件不存在返回 null（调用方据此区分 404 与 IO 错误）。 */
export function readDoc(gameId: string): ReadDocResult | null {
  if (!validGameId(gameId)) throw new Error("非法游戏ID");
  const { docFile } = designPaths(gameId);
  if (!fs.existsSync(docFile)) return null;
  return { doc: fs.readFileSync(docFile, "utf8"), rev: readRev(gameId) };
}

export type WriteDocResult =
  | { ok: true; rev: number; bytes: number }
  | { ok: false; code: "invalid" | "conflict"; error: string; currentRev: number };

/**
 * 条件更新设计文档。
 * @param expectedRev 期望的服务端版本（来自读取时的 rev）；null 表示无条件覆盖。
 * 校验失败与版本冲突都不触碰磁盘。
 */
export function writeDoc(
  gameId: string,
  body: string,
  expectedRev: number | null,
): Promise<WriteDocResult> {
  return withLock(gameId, () => {
    if (!validGameId(gameId)) return { ok: false, code: "invalid", error: "非法游戏ID", currentRev: 0 };
    let parsed: { children?: unknown };
    try {
      parsed = JSON.parse(body);
    } catch {
      return { ok: false, code: "invalid", error: "文档不是合法 JSON", currentRev: readRev(gameId) };
    }
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.children)) {
      return { ok: false, code: "invalid", error: "非 .op 文档结构", currentRev: readRev(gameId) };
    }
    const current = readRev(gameId);
    if (expectedRev !== null && expectedRev !== current) {
      return { ok: false, code: "conflict", error: "版本已过期（他端已保存新版本）", currentRev: current };
    }
    const { dir, docFile, revFile } = designPaths(gameId);
    fs.mkdirSync(dir, { recursive: true });
    atomicWrite(docFile, body);
    const nextRev = current + 1;
    atomicWrite(revFile, String(nextRev));
    return { ok: true, rev: nextRev, bytes: Buffer.byteLength(body, "utf8") };
  });
}

export type SidecarBoard = { boardId?: unknown; [k: string]: unknown };

/** 读取 sidecar。不存在返回 null。 */
export function readMeta(gameId: string): Record<string, unknown> | null {
  if (!validGameId(gameId)) throw new Error("非法游戏ID");
  const { metaFile } = designPaths(gameId);
  if (!fs.existsSync(metaFile)) return null;
  return JSON.parse(fs.readFileSync(metaFile, "utf8"));
}

/** 文档中全部节点 id（含根级画板与子孙）。 */
export function docNodeIds(gameId: string): Set<string> | null {
  const doc = readDoc(gameId);
  if (!doc) return null;
  const ids = new Set<string>();
  const walk = (n: { id?: unknown; children?: unknown[] }) => {
    if (typeof n.id === "string") ids.add(n.id);
    if (Array.isArray(n.children)) for (const c of n.children) walk(c as { id?: unknown; children?: unknown[] });
  };
  const parsed = JSON.parse(doc.doc) as { children?: unknown[] };
  for (const c of parsed.children ?? []) walk(c as { id?: unknown; children?: unknown[] });
  return ids;
}

/**
 * 条件更新 sidecar。boardId 必须存在于当前设计文档（服务端核对引用完整性）。
 * @param expectedMetaRev sidecar 自身版本（metaRev 文件），null 表示无条件覆盖。
 */
export function writeMeta(
  gameId: string,
  meta: Record<string, unknown>,
  expectedMetaRev: number | null,
): Promise<{ ok: true } | { ok: false; code: "invalid" | "conflict" | "dangling"; error: string }> {
  return withLock(gameId, () => {
    if (!validGameId(gameId)) return { ok: false, code: "invalid", error: "非法游戏ID" };
    if (!meta || typeof meta !== "object" || !Array.isArray((meta as { boards?: unknown }).boards)) {
      return { ok: false, code: "invalid", error: "sidecar 缺少 boards 数组" };
    }
    for (const b of (meta as { boards: SidecarBoard[] }).boards) {
      if (typeof b?.boardId !== "string" || !b.boardId) {
        return { ok: false, code: "invalid", error: "boards[].boardId 必须为非空字符串" };
      }
    }
    const ids = docNodeIds(gameId);
    if (!ids) return { ok: false, code: "dangling", error: "设计文档不存在，无法核对 boardId 引用" };
    for (const b of (meta as { boards: SidecarBoard[] }).boards) {
      if (!ids.has(b.boardId as string)) {
        return { ok: false, code: "dangling", error: `boardId 引用不存在于当前设计文档: ${b.boardId}` };
      }
    }
    const { dir, metaFile } = designPaths(gameId);
    const metaRevFile = path.resolve(dir, "design.meta.rev");
    let current = 0;
    try {
      current = parseInt(fs.readFileSync(metaRevFile, "utf8"), 10) || 0;
    } catch {}
    if (expectedMetaRev !== null && expectedMetaRev !== current) {
      return { ok: false, code: "conflict", error: "sidecar 版本已过期" };
    }
    fs.mkdirSync(dir, { recursive: true });
    atomicWrite(metaFile, JSON.stringify(meta, null, 2));
    atomicWrite(metaRevFile, String(current + 1));
    return { ok: true };
  });
}
