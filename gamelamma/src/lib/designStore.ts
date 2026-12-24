// P10.4/P10-Final 设计文档存储层 v2：
// - 版本号 = 文档内容的 SHA-256 前缀（ETag 语义）：文档文件是唯一提交单元，
//   单次 atomicWrite 即完成"文档+版本"的原子提交，不存在文档与版本文件间的崩溃窗口。
// - "0" 为不存在哨兵：新建必须显式携带 If-Match: 0，避免 404 后两客户端竞态同时创建互相覆盖。
// - rev 文件读取异常不再降级为 0 后放行覆盖（本方案已无独立版本文件）。
// - 画板删除后的 sidecar 悬空关联：保存成功后自动剪枝，被剪条目记录到 design.meta.pruned.json（F03 明确策略）。
// - 按游戏互斥（进程内单实例假设，多实例部署需外部锁）。
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = path.resolve(process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs"));

export function validGameId(gameId: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(gameId);
}

export function designPaths(gameId: string) {
  const dir = path.resolve(ROOT, gameId);
  return {
    dir,
    docFile: path.resolve(dir, "design.op"),
    metaFile: path.resolve(dir, "design.meta.json"),
    prunedFile: path.resolve(dir, "design.meta.pruned.json"),
  };
}

const locks = new Map<string, Promise<unknown>>();
function withLock<T>(gameId: string, fn: () => Promise<T> | T): Promise<T> {
  const prev = locks.get(gameId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(gameId, next.catch(() => {}));
  return next;
}

function atomicWrite(file: string, data: string): void {
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  fs.writeFileSync(tmp, data, "utf8");
  fs.renameSync(tmp, file);
}

/** 内容哈希版本（ETag 语义） */
function contentRev(doc: string): string {
  return crypto.createHash("sha256").update(doc, "utf8").digest("hex").slice(0, 16);
}

export type ReadDocResult = { doc: string; rev: string };

/** 读取设计文档。文件不存在返回 null（调用方据此区分 404 与 IO 错误），rev 为内容哈希。 */
export function readDoc(gameId: string): ReadDocResult | null {
  if (!validGameId(gameId)) throw new Error("非法游戏ID");
  const { docFile } = designPaths(gameId);
  if (!fs.existsSync(docFile)) return null;
  const doc = fs.readFileSync(docFile, "utf8");
  return { doc, rev: contentRev(doc) };
}

export type WriteDocResult =
  | { ok: true; rev: string; bytes: number; pruned?: string[] }
  | { ok: false; code: "invalid" | "conflict"; error: string; currentRev: string };

/**
 * 条件更新设计文档。expectedRev 为读取时获得的内容哈希；
 * "0" 表示调用方确认文档尚不存在（显式新建条件）；null 表示无条件覆盖（兼容模式，慎用）。
 * 单次 atomicWrite 即原子提交，无崩溃窗口。
 */
export function writeDoc(
  gameId: string,
  body: string,
  expectedRev: string | null,
): Promise<WriteDocResult> {
  return withLock(gameId, () => {
    if (!validGameId(gameId)) return { ok: false, code: "invalid", error: "非法游戏ID", currentRev: "0" };
    let parsed: { children?: unknown };
    try {
      parsed = JSON.parse(body);
    } catch {
      const cur = fs.existsSync(designPaths(gameId).docFile) ? readDoc(gameId)!.rev : "0";
      return { ok: false, code: "invalid", error: "文档不是合法 JSON", currentRev: cur };
    }
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.children)) {
      const cur = fs.existsSync(designPaths(gameId).docFile) ? readDoc(gameId)!.rev : "0";
      return { ok: false, code: "invalid", error: "非 .op 文档结构", currentRev: cur };
    }
    const exists = fs.existsSync(designPaths(gameId).docFile);
    const current = exists ? contentRev(fs.readFileSync(designPaths(gameId).docFile, "utf8")) : "0";
    if (expectedRev !== null && expectedRev !== current) {
      return {
        ok: false,
        code: "conflict",
        error: exists ? "版本已过期（他端已保存新版本）" : "文档已被他端创建",
        currentRev: current,
      };
    }
    const { dir, docFile } = designPaths(gameId);
    fs.mkdirSync(dir, { recursive: true });
    atomicWrite(docFile, body);
    const pruned = pruneMeta(gameId);
    return { ok: true, rev: contentRev(body), bytes: Buffer.byteLength(body, "utf8"), ...(pruned.length ? { pruned } : {}) };
  });
}

/** 文档中全部节点 id（含根级画板与子孙）。文档不存在返回 null。 */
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

/** 读取 sidecar。不存在返回 null。 */
export function readMeta(gameId: string): Record<string, unknown> | null {
  if (!validGameId(gameId)) throw new Error("非法游戏ID");
  const { metaFile } = designPaths(gameId);
  if (!fs.existsSync(metaFile)) return null;
  return JSON.parse(fs.readFileSync(metaFile, "utf8"));
}

/** sidecar 内容哈希版本（F02：与文档同法，无独立版本文件）。 */
export function readMetaRev(gameId: string): string {
  const { metaFile } = designPaths(gameId);
  if (!fs.existsSync(metaFile)) return "0";
  return contentRev(fs.readFileSync(metaFile, "utf8"));
}

/**
 * 保存成功后的悬空剪枝（F03 明确策略）：sidecar 中引用已不存在画板的条目
 * 自动移出生效 sidecar，被剪条目完整记录到 design.meta.pruned.json 供恢复审计。
 */
function pruneMeta(gameId: string): string[] {
  const { metaFile, prunedFile } = designPaths(gameId);
  if (!fs.existsSync(metaFile)) return [];
  const ids = docNodeIds(gameId);
  if (!ids) return [];
  const meta = JSON.parse(fs.readFileSync(metaFile, "utf8")) as { boards?: { boardId?: unknown }[] };
  if (!Array.isArray(meta.boards)) return [];
  const kept = meta.boards.filter((b) => typeof b.boardId === "string" && ids.has(b.boardId));
  if (kept.length === meta.boards.length) return [];
  const pruned = meta.boards.filter((b) => !(typeof b.boardId === "string" && ids.has(b.boardId)));
  const prunedIds = pruned.map((b) => String(b.boardId));
  meta.boards = kept;
  atomicWrite(metaFile, JSON.stringify(meta, null, 2));
  let history: unknown[] = [];
  try {
    history = JSON.parse(fs.readFileSync(prunedFile, "utf8")) as unknown[];
  } catch {}
  history.push({ prunedAt: new Date().toISOString(), boards: pruned });
  atomicWrite(prunedFile, JSON.stringify(history, null, 2));
  return prunedIds;
}

export type WriteMetaResult =
  | { ok: true }
  | { ok: false; code: "invalid" | "conflict" | "dangling"; error: string };

/**
 * 条件更新 sidecar。expectedMetaRev 为读取时响应头 X-Meta-Rev 的内容哈希；
 * "0" 表示确认尚不存在（显式新建）；null 表示无条件覆盖。
 */
export function writeMeta(
  gameId: string,
  meta: Record<string, unknown>,
  expectedMetaRev: string | null,
): Promise<WriteMetaResult> {
  return withLock(gameId, () => {
    if (!validGameId(gameId)) return { ok: false, code: "invalid", error: "非法游戏ID" };
    if (!meta || typeof meta !== "object" || !Array.isArray((meta as { boards?: unknown }).boards)) {
      return { ok: false, code: "invalid", error: "sidecar 缺少 boards 数组" };
    }
    for (const b of (meta as { boards: { boardId?: unknown }[] }).boards) {
      if (typeof b?.boardId !== "string" || !b.boardId) {
        return { ok: false, code: "invalid", error: "boards[].boardId 必须为非空字符串" };
      }
    }
    const ids = docNodeIds(gameId);
    if (!ids) return { ok: false, code: "dangling", error: "设计文档不存在，无法核对 boardId 引用" };
    for (const b of (meta as { boards: { boardId?: unknown }[] }).boards) {
      if (!ids.has(b.boardId as string)) {
        return { ok: false, code: "dangling", error: `boardId 引用不存在于当前设计文档: ${b.boardId}` };
      }
    }
    const { dir, metaFile } = designPaths(gameId);
    const current = readMetaRev(gameId);
    if (expectedMetaRev !== null && expectedMetaRev !== current) {
      return { ok: false, code: "conflict", error: "sidecar 版本已过期" };
    }
    fs.mkdirSync(dir, { recursive: true });
    atomicWrite(metaFile, JSON.stringify(meta, null, 2));
    return { ok: true };
  });
}
