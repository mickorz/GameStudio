-- GameLamma SQLite schema（设计文档 8.2 节 + Batch 4.1-D v0.3 对齐）
-- 资料包是唯一事实源，本库是其展示投影；唯一写入方是 ingest 脚本，站点只读。
-- v2 变更（4.1-D）：games 增结构化元数据与 fingerprint；flows 增 flow_type；
-- elements 增 family/layer；新增 patterns 表与 ingest_status 表（失效记录）。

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
  doc_md          TEXT,
  classification_json TEXT,
  technology_json     TEXT,
  interaction_json    TEXT,
  fingerprint     TEXT
);

-- 屏幕：screens.json 一条一行
CREATE TABLE IF NOT EXISTS screens (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL REFERENCES games(game_id),
  screen_id   TEXT NOT NULL,
  name        TEXT NOT NULL,
  type        TEXT,
  image_path  TEXT NOT NULL,
  video_path  TEXT,
  video_bg    TEXT,
  overlay_of  TEXT,
  states_json TEXT,
  flows_json  TEXT,
  sampling_note TEXT,
  UNIQUE(game_id, screen_id)
);

-- 元素标注：从 screens.elements[] 拆行，供叠层与元素族聚合页（M3：type/family/layer）
CREATE TABLE IF NOT EXISTS elements (
  id          INTEGER PRIMARY KEY,
  game_id     TEXT NOT NULL,
  screen_id   TEXT NOT NULL,
  element_id  TEXT NOT NULL,
  type        TEXT,
  family      TEXT,
  layer       TEXT,
  name        TEXT,
  position    TEXT,
  bounds_json TEXT,
  style_json  TEXT,
  source      TEXT,
  interaction_json TEXT,
  note        TEXT,
  UNIQUE(game_id, screen_id, element_id)
);

-- 流程：flows.json 一条一行（M2：flow_type 标准分类）
CREATE TABLE IF NOT EXISTS flows (
  id           INTEGER PRIMARY KEY,
  game_id      TEXT NOT NULL REFERENCES games(game_id),
  flow_id      TEXT NOT NULL,
  name         TEXT NOT NULL,
  flow_type    TEXT,
  entry        TEXT,
  exits_json   TEXT,
  screens_json TEXT,
  status       TEXT,
  note         TEXT,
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

-- 设计模式：design/patterns.json 拆行（M4/F2，观察可信度不合并）
CREATE TABLE IF NOT EXISTS patterns (
  id           INTEGER PRIMARY KEY,
  game_id      TEXT NOT NULL REFERENCES games(game_id),
  pattern_id   TEXT NOT NULL,
  name         TEXT NOT NULL,
  observation  TEXT NOT NULL,
  interpretation TEXT,
  evidence_json  TEXT,
  observation_confidence TEXT NOT NULL,
  tags_json    TEXT,
  UNIQUE(game_id, pattern_id)
);

-- 导入状态：合法包登记 ok + 指纹；跳过/失败包登记原因（评审：失效不保留为有效检索记录）
CREATE TABLE IF NOT EXISTS ingest_status (
  game_id     TEXT PRIMARY KEY,
  status      TEXT NOT NULL,
  reasons_json TEXT,
  fingerprint TEXT,
  ingested_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_screens_game ON screens(game_id);
CREATE INDEX IF NOT EXISTS idx_elements_game_type ON elements(game_id, type);
CREATE INDEX IF NOT EXISTS idx_elements_family ON elements(family);
CREATE INDEX IF NOT EXISTS idx_flows_game ON flows(game_id);
CREATE INDEX IF NOT EXISTS idx_flows_type ON flows(flow_type);
CREATE INDEX IF NOT EXISTS idx_explorations_game ON explorations(game_id);
CREATE INDEX IF NOT EXISTS idx_patterns_game ON patterns(game_id);
