// 设计稿反推共享类型：采集侧与转换侧的唯一契约

/** 浏览器内采集的 UI 节点（嵌套，DOM 序） */
export type CapturedNode = {
  tag: string;
  id?: string;
  cls?: string;
  rect: { x: number; y: number; w: number; h: number };
  /** 背景色（rgb/rgba 字符串，来自 computedStyle） */
  bg?: string;
  /** 背景图（linear-gradient(...) / url(...)），none 已省略 */
  bgImage?: string;
  radius?: string;
  border?: { style: string; width: string; color: string };
  /** 直接文本（不含子元素文本） */
  text?: string;
  color?: string;
  font?: { size: string; weight: string; family: string };
  opacity?: number;
  /** 同源 canvas 的像素快照（data URI） */
  canvasPng?: string;
  /** 同源 img 的像素快照（data URI） */
  imgPng?: string;
  children: CapturedNode[];
};

export type CapturedDom = {
  viewport: { w: number; h: number };
  title?: string;
  nodes: CapturedNode[];
};

export type ConvertOptions = {
  /** 画板逻辑尺寸（默认采capture viewport） */
  viewport?: { width: number; height: number };
  /** 画板名称与 screen 路由 */
  boardName?: string;
  screen?: string;
  /** 面积过滤阈值（px²，小于此值的节点丢弃） */
  minArea?: number;
};

/** 最小 .op 文档类型（完整 schema 见 op-codex node-schema.md） */
export type OpDoc = {
  version: string;
  name?: string;
  children: OpNode[];
};

export type OpNode = {
  type: "frame" | "rectangle" | "text" | "image" | "ellipse";
  id: string;
  name?: string;
  screen?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  layout?: string;
  cornerRadius?: number;
  clipContent?: boolean;
  locked?: boolean;
  fill?: unknown[];
  stroke?: { thickness: number; fill: unknown[]; align: string };
  opacity?: number;
  content?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  events?: Record<string, unknown>;
  children?: OpNode[];
};

/** 引擎转换器接口：每种源码形态一个实现，经注册表扩展 */
export interface DesignConverter<TInput = unknown> {
  /** 转换器标识（如 dom / godot-scene / unity-prefab） */
  id: string;
  name: string;
  /** 判断输入是否为本转换器可处理的源 */
  detect(input: unknown): boolean;
  convert(input: TInput, options?: Partial<ConvertOptions>): OpDoc;
}
