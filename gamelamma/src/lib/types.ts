// 资料包 JSON 结构类型定义
// 约定：所有可选字段一律 optional（资料包由采集 skill 产出，字段可能演进）

export interface GameManifest {
  gameId: string;
  source?: string;
  capturedAt?: string;
  tool?: string;
  environment?: {
    viewport?: { width?: number; height?: number };
    dpr?: number;
  };
  screens?: string[];
  flows?: string[];
  unexplored?: { entry: string; reason?: string }[];
  interactionMode?: string;
}

export interface ScreenElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScreenElement {
  id: string;
  type?: string;
  name?: string;
  position?: string;
  bounds?: ScreenElementBounds;
  style?: Record<string, unknown>;
  source?: string;
}

export interface ScreenEntry {
  id: string;
  name: string;
  type?: string;
  screenshot?: string;
  viewport?: { width?: number; height?: number; dpr?: number };
  overlayOf?: string | null;
  flows?: string[];
  states?: unknown[];
  elements?: ScreenElement[];
}

export interface FlowEntry {
  id: string;
  name: string;
  entry?: string;
  exits?: string[];
  screens?: string[];
  status?: string;
}

export interface ExplorationEntry {
  id: string;
  screen?: string;
  element?: string;
  status?: string;
  result?: string;
  note?: string;
  reason?: string;
}

export interface ExplorationFile {
  entryScreen?: string;
  entries?: ExplorationEntry[];
  metrics?: { explorationCoverage?: number; successRate?: number };
}

// 首页卡片冗余指标（ingest 时计算）
export interface GameCoverage {
  screens: number;
  flows: number;
  elements: number;
  explored: number;
  skipped: number;
}

// DB 行类型
export interface GameRow {
  game_id: string;
  title: string;
  genre: string | null;
  source: string | null;
  captured_at: string | null;
  tool: string | null;
  interaction_mode: string | null;
  environment_json: string | null;
  unexplored_json: string | null;
  coverage_json: string | null;
  doc_md: string | null;
  classification_json: string | null;
  technology_json: string | null;
  interaction_json: string | null;
  fingerprint: string | null;
}

export interface ScreenRow {
  game_id: string;
  screen_id: string;
  name: string;
  type: string | null;
  image_path: string;
  video_path: string | null;
  video_bg: string | null;
  overlay_of: string | null;
  states_json: string | null;
  flows_json: string | null;
  sampling_note: string | null;
}

export interface ElementRow {
  game_id: string;
  screen_id: string;
  element_id: string;
  type: string | null;
  family: string | null;
  layer: string | null;
  name: string | null;
  position: string | null;
  bounds_json: string | null;
  style_json: string | null;
  source: string | null;
  interaction_json: string | null;
  note: string | null;
}

export interface FlowRow {
  game_id: string;
  flow_id: string;
  name: string;
  flow_type: string | null;
  entry: string | null;
  exits_json: string | null;
  screens_json: string | null;
  status: string | null;
  note: string | null;
}

export interface ExplorationRow {
  game_id: string;
  entry_id: string;
  screen: string | null;
  element: string | null;
  status: string | null;
  result: string | null;
  note: string | null;
  reason: string | null;
}

export interface DesignDocRow {
  game_id: string;
  doc_md: string;
  palette_json: string | null;
}

// 调色板结构（从 design.md 调色板表格提取）
export interface PaletteEntry {
  purpose: string;
  hex: string;
  scenes: string;
}

// 画布编辑器共享类型（ModeSwitchTypes re-export；ScreenDetailClient/ScreenCanvasEditor/queries 共用）
export interface CanvasEditorElement {
  id: string;
  name?: string | null;
  type?: string | null;
  position?: string | null;
  bounds?: { x: number; y: number; width: number; height: number } | null;
  style?: Record<string, unknown> | null;
  source?: string | null;
}

export interface CanvasAnnotation {
  id: string;
  name?: string;
  note?: string;
  bounds?: { x: number; y: number; width: number; height: number } | null;
  color?: string;
}
