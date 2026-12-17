// 资料包 TypeScript 类型定义（与 schemas/ JSON Schema 对应，契约冻结于 Batch 4.1-A / SPEC v0.2.1）
// 约定：v0.3 新增结构化字段（classification/flowType/family/layer/patterns）在 4.1-B 数据迁移
// 完成前视为可选；validator 对缺失报 warning 而非 error。

// ---------- manifest.json ----------

/** 游戏玩法分类（开放枚举数组，游戏可同时具备多特征，M1） */
export interface GameClassification {
  /** 类型标签，如 casual / simulation / puzzle */
  genre: string[];
  /** 玩法机制标签，如 creative-sandbox / squishy-interaction */
  gameplay: string[];
}

/** 技术信息（M1：engine="unknown" 合法，禁止从 Canvas 推断引擎） */
export interface GameTechnology {
  engine: string;
  /** 呈现技术，闭枚举：dom / canvas2d / webgl（见 taxonomy.RENDERERS） */
  renderers: string[];
  /** 目标平台，如 web / mobile-web */
  platform: string[];
}

/** 交互方式（M1） */
export interface GameInteraction {
  /** 输入方式开放枚举，如 pointer-click / pointer-drag / pointer-hold / keyboard */
  inputModes: string[];
}

export interface UnexploredEntry {
  entry: string;
  reason?: string;
}

export interface GameManifest {
  gameId: string;
  source?: string;
  capturedAt?: string;
  /** 采集工具，当前契约固定为 ego-browser */
  tool?: string;
  environment?: {
    viewport?: { width?: number; height?: number };
    dpr?: number;
  };
  /** v0.3 结构化元数据（4.1-B 迁移补齐） */
  classification?: GameClassification;
  technology?: GameTechnology;
  interaction?: GameInteraction;
  /** deprecated：v0.2 兼容别名（dom/canvas/hybrid），由 interaction.inputModes 取代 */
  interactionMode?: string;
  screens: string[];
  flows: string[];
  unexplored: UnexploredEntry[];
}

// ---------- screens/screens.json ----------

/** 0~1 相对坐标（相对整屏） */
export interface ScreenElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * UI 元素标注（M3 三层分类：type 实际类型 / family 组件家族 / layer 渲染层）。
 * family 与 layer 为 v0.3 新增，4.1-B 迁移补齐前可选。
 */
export interface ScreenElement {
  /** ELM-NNN */
  id: string;
  /** 实际元素类型（开放枚举：button/text/progress/dialog/image/list/toggle/ad/canvas-region/other...） */
  type?: string;
  /** 设计组件家族（开放枚举：primary_action/hud/floating_toolbar/progress_indicator/...） */
  family?: string;
  /** 渲染层（闭枚举：dom_overlay/webgl_scene/canvas2d/hybrid） */
  layer?: string;
  name?: string;
  position?: string;
  bounds?: ScreenElementBounds;
  style?: Record<string, unknown>;
  /** 标注来源：visual / dom / estimated */
  source?: string;
}

/** Screen 状态变体截图 */
export interface ScreenState {
  /** STATE-<screen>-<seq>，如 STATE-002-01 */
  stateId: string;
  /** 状态名 */
  state: string;
  label?: string;
  sequence: number;
  /** 相对 screens/ 目录的截图路径 */
  screenshot: string;
  note?: string;
}

/** Screen 间状态转移（verified 必须带 actions.jsonl 证据） */
export interface ScreenTransition {
  /** 触发方式，如 click_start / pointer-drag */
  trigger: string;
  /** 目标 Screen id，未确认时为 "UNKNOWN" 且 verified 必须 false */
  target: string;
  verified: boolean;
  /** 证据 ACT id 列表（verified 时必填） */
  evidence?: string[];
  note?: string;
}

export interface ScreenEntry {
  /** SCR-NNN */
  id: string;
  name: string;
  /** Screen 用途（开放枚举：home/gameplay/overlay/level_select/tutorial/settings/result...） */
  type?: string;
  /** 相对 screens/ 目录的主截图路径（img/xxx.png） */
  screenshot?: string;
  viewport?: { width?: number; height?: number; dpr?: number };
  /** 叠层归属（弹窗等覆盖在哪个 Screen 之上） */
  overlayOf?: string | null;
  /** 所属 Flow id 列表 */
  flows?: string[];
  states?: ScreenState[];
  transitions?: ScreenTransition[];
  /** 观察到的配色（语义名 → 6 位 HEX） */
  colors?: Record<string, string>;
  elements?: ScreenElement[];
}

// ---------- flows/flows.json ----------

export interface FlowEntry {
  /** FLOW-NNN */
  id: string;
  /** 原始名称（自由文本，保留） */
  name: string;
  /** 标准分类（M2，v0.3 新增，见 taxonomy.FLOW_TYPES；4.1-B 迁移补齐前可选） */
  flowType?: string;
  /** 入口 Screen id */
  entry: string;
  exits?: string[];
  screens?: string[];
  /** verified / partially_verified / unverified */
  status: string;
}

// ---------- exploration.json ----------

export interface ExplorationEntry {
  /** ENT-... */
  id: string;
  screen?: string;
  element?: string;
  /** pending / explored / blocked / skipped / failed */
  status: string;
  /** explored 时的结果 Screen id（或 UNKNOWN） */
  result?: string;
  note?: string;
  /** blocked/skipped 原因 */
  reason?: string;
}

export interface ExplorationFile {
  entryScreen: string;
  entries: ExplorationEntry[];
  metrics: {
    explorationCoverage: number;
    successRate: number;
  };
}

// ---------- evidence/actions.jsonl（每行一条） ----------

export interface ActionRecord {
  /** ACT-... */
  id: string;
  /** 操作类型，如 click / pointer-drag / screenshot */
  action: string;
  fromScreen?: string;
  resultScreen?: string;
  /** success / failed / uncertain / blocked */
  status: string;
  note?: string;
  [key: string]: unknown;
}

// ---------- design/patterns.json ----------

/** Pattern 证据引用（必须指向包内真实实体） */
export interface PatternEvidence {
  screens: string[];
  elements?: string[];
  actions?: string[];
}

/**
 * 设计模式（M4 + F2 可信度语义分离）。
 * observationConfidence 只表达「观察事实可信度」；跨游戏泛化由 MCP 聚合
 * crossGameSupport 计算；适用性 applicability 由 Research Skill 在研究期判定。
 */
export interface Pattern {
  /** PAT-NNN */
  id: string;
  name: string;
  /** 观察到什么（事实描述） */
  observation: string;
  /** 设计解读（推断，与观察分开） */
  interpretation?: string;
  evidence: PatternEvidence;
  /** high / medium / low */
  observationConfidence: string;
  /** 开放标签，用于跨游戏聚合匹配 */
  tags?: string[];
}

// ---------- boards/<topic>.json（研究收藏板，R3） ----------

export interface BoardReference {
  /** 实体 ref（如 crispy-squishy-3d/SCR-002） */
  ref: string;
  /** primary / supporting / counter-example */
  role: string;
  reason?: string;
}

export interface Board {
  /** 格式：<projectId>/BOARD-NNN（projectId 作用域，跨项目唯一） */
  boardId: string;
  projectId: string;
  topic: string;
  createdAt: string;
  /** mcp / direct-file（访问方式不同，证据质量相同） */
  accessMethod: string;
  selection: {
    strategy: string;
    targetGameTypes?: string[];
  };
  references: BoardReference[];
  limitations?: string[];
}

// ---------- 校验与发现结果 ----------

export interface ValidationStats {
  screens: number;
  flows: number;
  elements: number;
  explorationEntries: number;
  actions: number;
  patterns: number;
}

export interface ValidationResult {
  ok: boolean;
  /** 硬失败（契约违反，资料包不可注册） */
  errors: string[];
  /** 迁移待办提示（v0.3 新字段缺失等，4.1-B 完成后应清零） */
  warnings: string[];
  stats: ValidationStats;
}

export interface DiscoveredPackage {
  dir: string;
  gameId: string;
  manifest: GameManifest | null;
  validation: ValidationResult;
}

export interface SkippedPackage {
  dir: string;
  gameId: string;
  /** 跳过原因（错误清单摘要，必须可执行） */
  reasons: string[];
}

export interface DiscoverResult {
  packages: DiscoveredPackage[];
  skipped: SkippedPackage[];
}
