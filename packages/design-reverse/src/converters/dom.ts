// DOM 采集结果 → .op 文档转换器（纯函数，Node/浏览器双端可用）
import type { CapturedDom, CapturedNode, ConvertOptions, OpDoc, OpNode } from "../types.ts";

/** rgba()/rgb() 颜色 → #hex（alpha 折算为 op opacity 建议） */
export function parseCssColor(css: string): { hex: string; alpha: number } {
  const m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(css);
  if (!m) return { hex: "#000000", alpha: 1 };
  const hex = "#" + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, "0")).join("");
  const alpha = m[4] !== undefined ? Math.round(parseFloat(m[4]) * 100) / 100 : 1;
  return { hex, alpha };
}

/** linear-gradient(angle, stops...) → op linear_gradient；解析失败返回 null */
export function parseLinearGradient(bgImage: string): unknown[] | null {
  const m = /^linear-gradient\((.+)\)$/s.exec(bgImage.trim());
  if (!m) return null;
  const inner = m[1];
  const angleMatch = /^(-?[\d.]+)deg\s*,/.exec(inner);
  const angle = angleMatch ? Number(angleMatch[1]) : 180;
  const stops: { offset: number; color: string }[] = [];
  const stopRe = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|[a-z]+)\s+(\d+)%/g;
  let sm: RegExpExecArray | null;
  while ((sm = stopRe.exec(inner))) {
    const c = parseCssColor(sm[1].startsWith("#") || sm[1].startsWith("rgb") ? sm[1] : "#cccccc");
    stops.push({ offset: Number(sm[2]) / 100, color: c.hex });
  }
  if (stops.length < 2) return null;
  return [{ type: "linear_gradient", angle, stops }];
}

function px(v: string | undefined): number {
  return v ? parseFloat(v) || 0 : 0;
}

function cornerRadius(radius: string | undefined, w: number, h: number): number | undefined {
  if (!radius || radius === "0px") return undefined;
  const first = parseFloat(radius);
  if (radius.includes("%")) return Math.round((first / 100) * Math.min(w, h));
  return Math.round(first);
}

/** 采集节点 → op 节点（递归）；wrapper（与父同矩形且无自有视觉）折叠跳过由父层判断 */
function toOpNode(node: CapturedNode, offsetX: number, offsetY: number, idGen: () => string, minArea: number): OpNode | null {
  const { w, h } = node.rect;
  if (w * h < minArea) return null;
  const isCanvas = node.tag === "canvas";
  const isImage = node.tag === "img" || node.tag === "svg";

  const fill: unknown[] = [];
  if (node.canvasPng || node.imgPng) {
    fill.push({ type: "image", url: node.canvasPng ?? node.imgPng, mode: "fit" });
  } else if (node.bgImage?.startsWith("linear-gradient")) {
    const g = parseLinearGradient(node.bgImage);
    fill.push(...(g ?? (node.bg ? [{ type: "solid", color: parseCssColor(node.bg).hex }] : [])));
  } else if (node.bg) {
    fill.push({ type: "solid", color: parseCssColor(node.bg).hex });
  }

  const children: OpNode[] = [];
  for (const c of node.children) {
    // wrapper 折叠：子节点与自身矩形几乎一致且自身无文本/填充 → 子节点提升（跳过包装层）
    const sameRect =
      Math.abs(c.rect.w - w) < 2 && Math.abs(c.rect.h - h) < 2 && Math.abs(c.rect.x - node.rect.x) < 2 && Math.abs(c.rect.y - node.rect.y) < 2;
    if (sameRect && !node.text && fill.length === 0) {
      for (const gc of c.children) {
        const g = toOpNode(gc, offsetX, offsetY, idGen, minArea);
        if (g) children.push(g);
      }
      continue;
    }
    const child = toOpNode(c, offsetX, offsetY, idGen, minArea);
    if (child) children.push(child);
  }

  // 类型规则：有子节点 → frame（容器语义，文本作为子节点）；纯文本叶 → text；
  // 无子节点纯视觉（含 canvas/img 像素快照）→ rectangle + fill image + locked
  const type: OpNode["type"] = children.length > 0 ? "frame" : node.text ? "text" : "rectangle";

  const op: OpNode = {
    type,
    id: idGen(),
    name: node.text || node.id || `${node.tag} ${Math.round(w)}x${Math.round(h)}`,
    x: node.rect.x - offsetX,
    y: node.rect.y - offsetY,
    width: w,
    height: h,
    clipContent: node.tag === "canvas" || undefined,
    ...(fill.length ? { fill } : {}),
    ...(node.radius ? { cornerRadius: cornerRadius(node.radius, w, h) } : {}),
    ...(node.border ? { stroke: { thickness: px(node.border.width), fill: [{ type: "solid", color: parseCssColor(node.border.color).hex }], align: "inside" } } : {}),
    ...(node.opacity !== undefined && node.opacity < 1 ? { opacity: node.opacity } : {}),
    ...(type === "text"
      ? {
          content: node.text,
          fontSize: Math.round(px(node.font?.size)) || 14,
          fontWeight: Number(node.font?.weight) || 400,
          color: parseCssColor(node.color ?? "").hex,
        }
      : {}),
    ...(isCanvas || node.imgPng ? { locked: true } : {}),
    ...(children.length ? { children } : {}),
  };
  return op;
}

/** DOM 采集结果 → .op 文档 */
export function convertCapturedDom(captured: CapturedDom, options: Partial<ConvertOptions> = {}): OpDoc {
  const vp = options.viewport ?? { width: captured.viewport.w, height: captured.viewport.h };
  const minArea = options.minArea ?? 25;
  let seq = 0;
  const idGen = () => `n${++seq}`;
  const children: OpNode[] = [];
  for (const root of captured.nodes) {
    const board = toOpNode(root, root.rect.x, root.rect.y, idGen, minArea);
    if (board) {
      board.id = `board-dom-${++seq}`;
      board.name = options.boardName ?? captured.title ?? "DOM 反推画板";
      board.screen = options.screen;
      board.width = options.viewport?.width ?? root.rect.w;
      board.height = options.viewport?.height ?? root.rect.h;
      board.x = 0;
      board.y = 0;
      board.clipContent = true;
      children.push(board);
    }
  }
  return { version: "1.1", name: options.boardName ? `${options.boardName} 反推设计稿` : "DOM 反推设计稿", children };
}
