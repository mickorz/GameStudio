// 标准分类（taxonomy）：契约冻结于 Batch 4.1-A（SPEC v0.2.1 M1/M2/M3）
// 命名统一 snake_case；开放枚举允许扩展，闭枚举在 validator 中强制。

/** Flow 标准分类（M2）。跨游戏 Flow 聚合按 flowType 查询，不按名称字符串。 */
export const FLOW_TYPES = [
  "game_entry",
  "core_gameplay_loop",
  "level_selection",
  "tutorial",
  "pause_resume",
  "result",
  "retry",
  "settings",
  "navigation",
  "interaction_feedback",
  "custom",
] as const;
export type FlowType = (typeof FLOW_TYPES)[number];

/** Element 渲染层（M3，闭枚举）。锚点空间与渲染层是两个维度，layer 只描述最终渲染位置。 */
export const ELEMENT_LAYERS = ["dom_overlay", "webgl_scene", "canvas2d", "hybrid"] as const;
export type ElementLayer = (typeof ELEMENT_LAYERS)[number];

/**
 * Element 组件家族已知值（M3，开放枚举）：新家族允许出现，
 * validator 不拒绝未知 family，但 taxonomy 在此维护推荐词表以保证跨游戏聚合质量。
 */
export const ELEMENT_FAMILIES_KNOWN = [
  "primary_action",
  "secondary_action",
  "navigation",
  "hud",
  "floating_toolbar",
  "progress_indicator",
  "world_label",
  "inventory_slot",
  "dialog",
  "stats_panel",
  "tutorial_hint",
  "advertisement",
  "decoration",
  "settings_control",
] as const;

/** 呈现技术（M1，闭枚举）。与玩家输入无关，只描述渲染方式。 */
export const RENDERERS = ["dom", "canvas2d", "webgl"] as const;
export type Renderer = (typeof RENDERERS)[number];

/** 输入方式已知值（开放枚举）。 */
export const INPUT_MODES_KNOWN = [
  "pointer-click",
  "pointer-drag",
  "pointer-hold",
  "pointer-drag-hold",
  "wheel",
  "keyboard",
  "touch",
  "multi-touch",
] as const;

/** Screen 用途已知值（开放枚举，M6 匹配维度之一）。 */
export const SCREEN_TYPES_KNOWN = [
  "home",
  "level_select",
  "gameplay",
  "overlay",
  "tutorial",
  "settings",
  "result",
  "loading",
] as const;

/** 采集观测模式（P1-2 必需保留）：dom/hybrid 驱动 DOM snapshot 证据要求；与 INPUT_MODES 正交 */
export const CAPTURE_MODES = ["dom", "canvas", "hybrid"] as const;
export type CaptureMode = (typeof CAPTURE_MODES)[number];

/** 证据状态（M7：检索结果不得隐藏证据状态；聚合规则见 repository.evidenceStatus）。 */
export const EVIDENCE_STATUSES = ["verified", "partially_verified", "unverified"] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

export function isFlowType(v: string) {
  return (FLOW_TYPES as readonly string[]).includes(v);
}
export function isElementLayer(v: string) {
  return (ELEMENT_LAYERS as readonly string[]).includes(v);
}
export function isRenderer(v: string) {
  return (RENDERERS as readonly string[]).includes(v);
}
