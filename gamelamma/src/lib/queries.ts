import fs from "node:fs";
import path from "node:path";
import { getDb } from "@/lib/db";
import type {
  GameRow,
  ScreenRow,
  FlowRow,
  ExplorationRow,
  DesignDocRow,
  GameCoverage,
  ScreenElement,
  ElementRow,
  CanvasAnnotation,
} from "@/lib/types";

// 站点只读查询（全部 force-dynamic 调用，无缓存）

export interface GameListItem {
  gameId: string;
  title: string;
  genre: string | null;
  capturedAt: string | null;
  tool: string | null;
  interactionMode: string | null;
  coverage: GameCoverage | null;
  coverImagePath: string | null;
  deckScreens: { screenId: string; name: string; imagePath: string; videoPath: string | null; videoBg: string | null }[];
}

/** 首页列表：全部游戏 + 屏幕轮播列表（每包前 6 屏） */
export function listGames(): GameListItem[] {
  const db = getDb();
  try {
    const rows = db
      .prepare("SELECT * FROM games ORDER BY captured_at DESC, game_id")
      .all() as GameRow[];
    const deckStmt = db.prepare(
      "SELECT screen_id, name, image_path, video_path, video_bg FROM screens WHERE game_id=? AND image_path != '' ORDER BY video_path IS NULL, screen_id LIMIT 6"
    );
    return rows.map((r) => ({
      gameId: r.game_id,
      title: r.title,
      genre: r.genre,
      capturedAt: r.captured_at,
      tool: r.tool,
      interactionMode: r.interaction_mode,
      coverage: r.coverage_json ? JSON.parse(r.coverage_json) : null,
      coverImagePath:
        (deckStmt.get(r.game_id) as { image_path: string } | undefined)?.image_path ?? null,
      deckScreens: (
        deckStmt.all(r.game_id) as { screen_id: string; name: string; image_path: string; video_path: string | null; video_bg: string | null }[]
      ).map((s) => ({ screenId: s.screen_id, name: s.name, imagePath: s.image_path, videoPath: s.video_path, videoBg: s.video_bg })),
    }));
  } finally {
    db.close();
  }
}

/** 类型标签条：genre 分组计数 */
export function listGenres(): { genre: string; count: number }[] {
  const db = getDb();
  try {
    return db
      .prepare(
        "SELECT genre, COUNT(*) count FROM games WHERE genre IS NOT NULL AND genre != '' GROUP BY genre ORDER BY count DESC"
      )
      .all() as { genre: string; count: number }[];
  } finally {
    db.close();
  }
}

/** 全站统计（Hero 数字） */
export function siteStats(): { games: number; screens: number; flows: number; elements: number } {
  const db = getDb();
  try {
    const one = (t: string) =>
      (db.prepare(`SELECT COUNT(*) c FROM ${t}`).get() as { c: number }).c;
    return { games: one("games"), screens: one("screens"), flows: one("flows"), elements: one("elements") };
  } finally {
    db.close();
  }
}

/** 单游戏完整数据 */
export function getGame(gameId: string): GameRow | undefined {
  const db = getDb();
  try {
    return db.prepare("SELECT * FROM games WHERE game_id=?").get(gameId) as GameRow | undefined;
  } finally {
    db.close();
  }
}

export function listScreens(gameId: string): ScreenRow[] {
  const db = getDb();
  try {
    return db
      .prepare("SELECT * FROM screens WHERE game_id=? ORDER BY screen_id")
      .all(gameId) as ScreenRow[];
  } finally {
    db.close();
  }
}

export function listFlows(gameId: string): FlowRow[] {
  const db = getDb();
  try {
    return db.prepare("SELECT * FROM flows WHERE game_id=? ORDER BY flow_id").all(gameId) as FlowRow[];
  } finally {
    db.close();
  }
}

export function listExplorations(gameId: string): ExplorationRow[] {
  const db = getDb();
  try {
    return db
      .prepare("SELECT * FROM explorations WHERE game_id=? ORDER BY entry_id")
      .all(gameId) as ExplorationRow[];
  } finally {
    db.close();
  }
}

export function getDesignDoc(gameId: string): DesignDocRow | undefined {
  const db = getDb();
  try {
    return db.prepare("SELECT * FROM design_docs WHERE game_id=?").get(gameId) as
      | DesignDocRow
      | undefined;
  } finally {
    db.close();
  }
}

/** 按屏统计元素数（详情页多处复用） */
export function screenElementCounts(gameId: string): Map<string, number> {
  const db = getDb();
  try {
    const rows = db
      .prepare("SELECT screen_id, COUNT(*) c FROM elements WHERE game_id=? GROUP BY screen_id")
      .all(gameId) as { screen_id: string; c: number }[];
    return new Map(rows.map((r) => [r.screen_id, r.c]));
  } finally {
    db.close();
  }
}

/** 是否存在设计规范（详情页入口显隐） */
export function hasDesignDoc(gameId: string): boolean {
  const db = getDb();
  try {
    return (
      (db.prepare("SELECT COUNT(*) c FROM design_docs WHERE game_id=?").get(gameId) as { c: number })
        .c > 0
    );
  } finally {
    db.close();
  }
}

// ---------- P2 全局聚合查询 ----------

export interface AllScreenItem extends ScreenRow {
  game_title: string;
  element_count: number;
}

/** 全站界面流（screens JOIN games + 元素计数） */
export function listAllScreens(gameId?: string, limit = 200): AllScreenItem[] {
  const db = getDb();
  try {
    const rows = db
      .prepare(
        `SELECT s.*, g.title AS game_title,
                (SELECT COUNT(*) FROM elements e WHERE e.game_id = s.game_id AND e.screen_id = s.screen_id) AS element_count
         FROM screens s JOIN games g ON g.game_id = s.game_id
         ${gameId ? "WHERE s.game_id = ?" : ""}
         ORDER BY g.captured_at DESC, s.game_id, s.screen_id
         LIMIT ?`
      )
      .all(...(gameId ? [gameId, limit] : [limit])) as AllScreenItem[];
    return rows;
  } finally {
    db.close();
  }
}

export interface AllFlowItem extends FlowRow {
  game_title: string;
}

/** 全站流程索引（flows JOIN games） */
export function listAllFlows(limit = 200): AllFlowItem[] {
  const db = getDb();
  try {
    return db
      .prepare(
        `SELECT f.*, g.title AS game_title
         FROM flows f JOIN games g ON g.game_id = f.game_id
         ORDER BY g.captured_at DESC, f.game_id, f.flow_id
         LIMIT ?`
      )
      .all(limit) as AllFlowItem[];
  } finally {
    db.close();
  }
}

/** 元素族统计（按 type 分组计数） */
export function elementTypeStats(): { type: string; count: number }[] {
  const db = getDb();
  try {
    return db
      .prepare(
        "SELECT COALESCE(type, '未分类') AS type, COUNT(*) AS count FROM elements GROUP BY type ORDER BY count DESC"
      )
      .all() as { type: string; count: number }[];
  } finally {
    db.close();
  }
}

export interface ElementListRow extends ElementRow {
  game_title: string;
  screen_name: string;
}

/** 某元素族的成员列表（含所属游戏/屏） */
export function listElementsByType(type: string, limit = 200): ElementListRow[] {
  const db = getDb();
  try {
    return db
      .prepare(
        `SELECT e.*, g.title AS game_title, s.name AS screen_name
         FROM elements e
         JOIN screens s ON s.game_id = e.game_id AND s.screen_id = e.screen_id
         JOIN games g ON g.game_id = e.game_id
         ${type === "未分类" ? "WHERE e.type IS NULL OR e.type = ''" : "WHERE e.type = ?"}
         ORDER BY e.game_id, e.screen_id, e.element_id
         LIMIT ?`
      )
      .all(...(type === "未分类" ? [limit] : [type, limit])) as ElementListRow[];
  } finally {
    db.close();
  }
}

/** 某组件家族（family）的成员列表（M3 跨游戏，4.1-D） */
export function listElementsByFamily(family: string, limit = 200): ElementListRow[] {
  const db = getDb();
  try {
    return db
      .prepare(
        `SELECT e.*, g.title AS game_title, s.name AS screen_name
         FROM elements e
         JOIN screens s ON s.game_id = e.game_id AND s.screen_id = e.screen_id
         JOIN games g ON g.game_id = e.game_id
         WHERE e.family = ?
         ORDER BY e.game_id, e.screen_id, e.element_id
         LIMIT ?`
      )
      .all(family, limit) as ElementListRow[];
  } finally {
    db.close();
  }
}

export interface SearchResult {
  games: { game_id: string; title: string; genre: string | null }[];
  screens: { game_id: string; screen_id: string; name: string; game_title: string }[];
  elements: { game_id: string; screen_id: string; element_id: string; name: string | null; game_title: string }[];
}

/** 全站搜索（P2 T13）：游戏/屏幕/元素三组 LIKE，各限 10 条 */
export function search(q: string): SearchResult {
  const like = `%${q}%`;
  const db = getDb();
  try {
    const games = db
      .prepare(
        "SELECT game_id, title, genre FROM games WHERE title LIKE ? OR genre LIKE ? OR game_id LIKE ? LIMIT 10"
      )
      .all(like, like, like) as SearchResult["games"];
    const screens = db
      .prepare(
        `SELECT s.game_id, s.screen_id, s.name, g.title AS game_title
         FROM screens s JOIN games g ON g.game_id = s.game_id
         WHERE s.name LIKE ? OR s.screen_id LIKE ? LIMIT 10`
      )
      .all(like, like) as SearchResult["screens"];
    const elements = db
      .prepare(
        `SELECT e.game_id, e.screen_id, e.element_id, e.name, g.title AS game_title
         FROM elements e JOIN games g ON g.game_id = e.game_id
         WHERE e.name LIKE ? LIMIT 10`
      )
      .all(like) as SearchResult["elements"];
    return { games, screens, elements };
  } finally {
    db.close();
  }
}

// ---------- Batch 4.1-D v0.3 查询（patterns / family / flowType） ----------

export interface PatternRow {
  game_id: string;
  pattern_id: string;
  name: string;
  observation: string;
  interpretation: string | null;
  evidence_json: string | null;
  observation_confidence: string;
  tags_json: string | null;
}

/** 某游戏的全部设计模式（observation_confidence 不合并，逐条透出） */
export function listPatterns(gameId: string): PatternRow[] {
  const db = getDb();
  try {
    return db
      .prepare("SELECT * FROM patterns WHERE game_id=? ORDER BY pattern_id")
      .all(gameId) as PatternRow[];
  } finally {
    db.close();
  }
}

/** 全站 Pattern 计数（Hero/统计用） */
export function patternCount(): number {
  const db = getDb();
  try {
    return (db.prepare("SELECT COUNT(*) c FROM patterns").get() as { c: number }).c;
  } finally {
    db.close();
  }
}

/** 元素家族统计（M3 跨游戏聚合） */
export function elementFamilyStats(): { family: string; count: number; game_count: number }[] {
  const db = getDb();
  try {
    return db
      .prepare(
        `SELECT family, COUNT(*) AS count, COUNT(DISTINCT game_id) AS game_count
         FROM elements WHERE family IS NOT NULL AND family != ''
         GROUP BY family ORDER BY count DESC`
      )
      .all() as { family: string; count: number; game_count: number }[];
  } finally {
    db.close();
  }
}

/** Flow 标准分类聚合（M2 跨游戏） */
export function flowTypeStats(): { flow_type: string; count: number; game_count: number }[] {
  const db = getDb();
  try {
    return db
      .prepare(
        `SELECT COALESCE(flow_type, '未分类') AS flow_type, COUNT(*) AS count,
                COUNT(DISTINCT game_id) AS game_count
         FROM flows GROUP BY flow_type ORDER BY count DESC`
      )
      .all() as { flow_type: string; count: number; game_count: number }[];
  } finally {
    db.close();
  }
}

/** 单屏完整数据（屏 + 元素标注） */
export function getScreenWithElements(
  gameId: string,
  screenId: string
): { screen: ScreenRow; elements: ScreenElement[] } | undefined {
  const db = getDb();
  try {
    const screen = db
      .prepare("SELECT * FROM screens WHERE game_id=? AND screen_id=?")
      .get(gameId, screenId) as ScreenRow | undefined;
    if (!screen) return undefined;
    const rows = db
      .prepare("SELECT * FROM elements WHERE game_id=? AND screen_id=? ORDER BY element_id")
      .all(gameId, screenId) as {
      element_id: string;
      type: string | null;
      family: string | null;
      layer: string | null;
      name: string | null;
      position: string | null;
      bounds_json: string | null;
      style_json: string | null;
      source: string | null;
    }[];
    const elements: ScreenElement[] = rows.map((r) => ({
      id: r.element_id,
      type: r.type ?? undefined,
      family: r.family ?? undefined,
      layer: r.layer ?? undefined,
      name: r.name ?? undefined,
      position: r.position ?? undefined,
      bounds: r.bounds_json ? JSON.parse(r.bounds_json) : undefined,
      style: r.style_json ? JSON.parse(r.style_json) : undefined,
      source: r.source ?? undefined,
    }));
    return { screen, elements };
  } finally {
    db.close();
  }
}

/** 按屏提取色板（elements style 中的 hex，去重保序） */
export function screenColorsByScreen(gameId: string): Map<string, string[]> {
  const db = getDb();
  try {
    const rows = db
      .prepare("SELECT screen_id, style_json FROM elements WHERE game_id=? AND style_json IS NOT NULL")
      .all(gameId) as { screen_id: string; style_json: string }[];
    const map = new Map<string, string[]>();
    for (const r of rows) {
      try {
        const st = JSON.parse(r.style_json) as Record<string, unknown>;
        const arr = map.get(r.screen_id) ?? [];
        for (const v of Object.values(st)) {
          if (typeof v === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v) && !arr.includes(v)) arr.push(v);
        }
        map.set(r.screen_id, arr);
      } catch {}
    }
    return map;
  } finally {
    db.close();
  }
}

/** 人工标注（画布保存产物，server 端直读资料包文件） */
export function getScreenAnnotations(gameId: string, screenId: string): CanvasAnnotation[] {
  const root = process.env.GAME_RESEARCH_ROOT ?? path.resolve(process.cwd(), "../game-research");
  const file = path.resolve(root, gameId, "screens", "annotations", `${screenId}.annotations.json`);
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(j.annotations) ? j.annotations : [];
  } catch {
    return [];
  }
}