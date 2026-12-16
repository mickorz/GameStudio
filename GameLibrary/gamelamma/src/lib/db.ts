import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

// 数据库文件位置：环境变量优先（容器 /data/db/gamelamma.db），本地默认 <工程>/data/gamelamma.db
export const DB_PATH =
  process.env.GAMELAMMA_DB ?? path.join(process.cwd(), "data", "gamelamma.db");

const SCHEMA_PATH = path.join(process.cwd(), "schema.sql");

/** 建库建表（ingest 与首次启动用；幂等，schema.sql 全部 IF NOT EXISTS） */
export function initDb(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.exec(fs.readFileSync(SCHEMA_PATH, "utf8"));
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
