import { getDb } from "@/lib/db";
import type {
  GameRow,
  ScreenRow,
  FlowRow,
  ExplorationRow,
  DesignDocRow,
  GameCoverage,
  ScreenElement,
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
}

/** 首页列表：全部游戏 + 封面（每包第一个屏） */
export function listGames(): GameListItem[] {
  const db = getDb();
  try {
    const rows = db
      .prepare("SELECT * FROM games ORDER BY captured_at DESC, game_id")
      .all() as GameRow[];
    const coverStmt = db.prepare(
      "SELECT image_path FROM screens WHERE game_id=? AND image_path != '' ORDER BY screen_id LIMIT 1"
    );
    return rows.map((r) => ({
      gameId: r.game_id,
      title: r.title,
      genre: r.genre,
      capturedAt: r.captured_at,
      tool: r.tool,
      interactionMode: r.interaction_mode,
      coverage: r.coverage_json ? JSON.parse(r.coverage_json) : null,
      coverImagePath: (coverStmt.get(r.game_id) as { image_path: string } | undefined)?.image_path ?? null,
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
      name: string | null;
      position: string | null;
      bounds_json: string | null;
      style_json: string | null;
      source: string | null;
    }[];
    const elements: ScreenElement[] = rows.map((r) => ({
      id: r.element_id,
      type: r.type ?? undefined,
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
