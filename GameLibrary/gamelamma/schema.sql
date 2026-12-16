-- GameLamma SQLite schema（设计文档 8.2 节）
-- 资料包是唯一事实源，本库是其展示投影；唯一写入方是 ingest 脚本，站点只读。

-- 游戏条目：一个资料包一行
CREATE TABLE IF NOT EXISTS games (
  id              INTEGER PRIMARY KEY,
  game_id         TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  genre           TEXT,
  source          TEXT,
  captured_at     TEXT,
  tool            TEXT,
  interaction_mode TEXT,
  environment_json TEXT,
  unexplored_json TEXT,
  coverage_json   TEXT,
  doc_md          TEXT
);

-- 屏幕：screens.json 一条一行
CREATE TABLE IF NOT EXISTS screens (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL REFERENCES games(game_id),
  screen_id   TEXT NOT NULL,
  name        TEXT NOT NULL,
  type        TEXT,
  image_path  TEXT NOT NULL,
  overlay_of  TEXT,
  states_json TEXT,
  flows_json  TEXT,
  UNIQUE(game_id, screen_id)
);

-- 元素标注：从 screens.elements[] 拆行，供叠层与元素族聚合页
CREATE TABLE IF NOT EXISTS elements (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL,
  screen_id   TEXT NOT NULL,
  element_id  TEXT NOT NULL,
  type        TEXT,
  name        TEXT,
  position    TEXT,
  bounds_json TEXT,
  style_json  TEXT,
  source      TEXT
);

-- 流程：flows.json 一条一行
CREATE TABLE IF NOT EXISTS flows (
  id           INTEGER PRIMARY KEY,
  game_id      TEXT NOT NULL REFERENCES games(game_id),
  flow_id      TEXT NOT NULL,
  name         TEXT NOT NULL,
  entry        TEXT,
  exits_json   TEXT,
  screens_json TEXT,
  status       TEXT,
  UNIQUE(game_id, flow_id)
);

-- 探索记录：exploration.json entries[] 拆行（交互边）
CREATE TABLE IF NOT EXISTS explorations (
  id        INTEGER PRIMARY KEY,
  game_id   TEXT NOT NULL REFERENCES games(game_id),
  entry_id  TEXT NOT NULL,
  screen    TEXT,
  element   TEXT,
  status    TEXT,
  result    TEXT,
  note      TEXT,
  reason    TEXT,
  UNIQUE(game_id, entry_id)
);

-- 设计规范：design.md 原文 + 结构化色板
CREATE TABLE IF NOT EXISTS design_docs (
  id           INTEGER PRIMARY KEY,
  game_id      TEXT NOT NULL UNIQUE REFERENCES games(game_id),
  doc_md       TEXT NOT NULL,
  palette_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_screens_game ON screens(game_id);
CREATE INDEX IF NOT EXISTS idx_elements_game_type ON elements(game_id, type);
CREATE INDEX IF NOT EXISTS idx_flows_game ON flows(game_id);
CREATE INDEX IF NOT EXISTS idx_explorations_game ON explorations(game_id);
