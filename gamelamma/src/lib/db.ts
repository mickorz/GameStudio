import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

// 数据库文件位置：环境变量优先（容器 /data/db/gamelamma.db），本地默认 <工程>/data/gamelamma.db
export const DB_PATH =
  process.env.GAMELAMMA_DB ?? path.join(process.cwd(), "data", "gamelamma.db");

const SCHEMA_PATH = path.join(process.cwd(), "schema.sql");

// Schema 版本：表结构变更时递增；旧库是可重建投影，版本不符时自动清表重建（ingest 会重灌）
const SCHEMA_VERSION = 2;
const KNOWN_TABLES = [
  "elements", "explorations", "flows", "screens", "design_docs", "patterns",
  "games", "ingest_status",
];

/** 建库建表（ingest 与首次启动用）；旧版本库自动重建 */
export function initDb(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  const current = db.pragma("user_version", { simple: true }) as number;
  if (current !== SCHEMA_VERSION) {
    // 版本不符（含旧库 user_version=0）：旧投影库自动清表重建，重新 ingest 即可
    const hasTables =
      (db
        .prepare("SELECT COUNT(*) c FROM sqlite_master WHERE type='table' AND name='games'")
        .get() as { c: number }).c > 0;
    if (hasTables) {
      console.log(
        `[db] schema 版本 ${current || "(旧库)"} → ${SCHEMA_VERSION}，旧投影库自动重建（重新 ingest 即可）`
      );
    }
    db.exec(KNOWN_TABLES.map((t) => `DROP TABLE IF EXISTS ${t}`).join("; "));
    db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  }
  return db;
}

/** 站点只读连接（页面渲染用；库不存在时主动报错，指向先跑 ingest） */
export function getDb(): Database.Database {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(
      `数据库不存在: ${DB_PATH}。请先执行 npm run ingest（容器内由 entrypoint 自动执行）`
    );
  }
  const db = new Database(DB_PATH, { readonly: true, fileMustExist: true });
  db.pragma("journal_mode = WAL");
  return db;
}
