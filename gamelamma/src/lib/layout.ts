// 流程图布局（P1 T10）：BFS 层次布局，输出 SVG 坐标
// 设计取舍：两包规模小（≤10 屏/流程），分层布局足够；不做力导向（YAGNI）

export interface GraphNode {
  screenId: string;
  name: string;
  x: number; // 左上角
  y: number;
}

export interface GraphEdge {
  from: string;
  to: string;
  label?: string;
  status?: string; // skipped → 虚线
  path: string; // SVG path d
  labelX: number;
  labelY: number;
}

export interface GraphLayout {
  width: number;
  height: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodeById: Record<string, GraphNode>;
}

const NODE_W = 150;
const NODE_H = 56;
const GAP_H = 48; // 同层水平间距
const GAP_V = 96; // 层间垂直间距
const PAD = 28;

/** 截断文本（边标注 12 字符上限） */
function truncate(s: string, max = 12): string {
  return s.length > max ? s.slice(0, max) + "…" : s;
}

export interface LayoutEdgeInput {
  from: string;
  to: string;
  label?: string;
  status?: string;
}

/**
 * 层次布局：entry 为根 BFS 分层，同层水平排列。
 * 断链/孤立节点追加在最后一层之后。
 * 自环画节点右侧回环；反向边（层级回退）绕行。
 */
export function layoutFlowGraph(
  screens: { screenId: string; name: string }[],
  edges: LayoutEdgeInput[]
): GraphLayout {
  const ids = screens.map((s) => s.screenId);
  const idSet = new Set(ids);
  const nameOf = new Map(screens.map((s) => [s.screenId, s.name]));
  // 邻接表（仅保留节点集内的边）
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (!idSet.has(e.from) || !idSet.has(e.to)) continue;
    if (!adj.has(e.from)) adj.set(e.from, []);
    if (!adj.get(e.from)!.includes(e.to)) adj.get(e.from)!.push(e.to);
  }

  // BFS 分层（起点取入度为 0 的节点；全环时取第一个）
  const level = new Map<string, number>();
  const roots = ids.filter((id) => !edges.some((e) => e.to === id && e.from !== id));
  const queue = (roots.length ? roots : ids.slice(0, 1)).map((id) => {
    level.set(id, 0);
    return id;
  });
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    const lv = level.get(cur)!;
    for (const nxt of adj.get(cur) ?? []) {
      if (!level.has(nxt)) {
        level.set(nxt, lv + 1);
        queue.push(nxt);
      }
    }
  }
  // BFS 未覆盖的孤立节点追加到末层
  const maxBfs = Math.max(0, ...[...level.values()]);
  ids.forEach((id, i) => {
    if (!level.has(id)) level.set(id, maxBfs + 1 + i);
  });

  // 同层排序（按 screens 原始顺序稳定输出）并计算坐标
  const byLevel = new Map<number, string[]>();
  for (const id of ids) {
    const lv = level.get(id)!;
    if (!byLevel.has(lv)) byLevel.set(lv, []);
    byLevel.get(lv)!.push(id);
  }
  const nodeById: Record<string, GraphNode> = {};
  for (const [lv, list] of byLevel) {
    list.forEach((id, i) => {
      nodeById[id] = {
        screenId: id,
        name: nameOf.get(id) ?? id,
        x: PAD + i * (NODE_W + GAP_H),
        y: PAD + lv * (NODE_H + GAP_V),
      };
    });
  }

  // 边路径
  const cx = (n: GraphNode) => n.x + NODE_W / 2;
  const cy = (n: GraphNode) => n.y + NODE_H / 2;
  const graphEdges: GraphEdge[] = edges
    .filter((e) => nodeById[e.from] && nodeById[e.to])
    .map((e) => {
      const a = nodeById[e.from];
      const b = nodeById[e.to];
      let path: string;
      let labelX: number;
      let labelY: number;
      if (e.from === e.to) {
        // 自环：右侧回环
        const x = a.x + NODE_W;
        const y = cy(a);
        path = `M ${x} ${y - 10} C ${x + 44} ${y - 10}, ${x + 44} ${y + 10}, ${x} ${y + 10}`;
        labelX = x + 30;
        labelY = y;
      } else if (b.y > a.y) {
        // 正向（下层）：右侧中心 → 左侧中心，垂直贝塞尔
        const x1 = a.x + NODE_W;
        const y1 = cy(a);
        const x2 = b.x;
        const y2 = cy(b);
        const mx = (x1 + x2) / 2;
        path = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
        labelX = mx;
        labelY = (y1 + y2) / 2;
      } else {
        // 反向/同层：绕下方弧线
        const x1 = cx(a);
        const y1 = a.y + NODE_H;
        const x2 = cx(b);
        const y2 = b.y + NODE_H;
        const drop = GAP_V * 0.55;
        path = `M ${x1} ${a.y + NODE_H - 6} C ${x1} ${y1 + drop}, ${x2} ${y2 + drop}, ${x2} ${b.y + NODE_H + 6}`;
        labelX = (x1 + x2) / 2;
        labelY = Math.max(y1, y2) + drop * 0.6;
      }
      return {
        from: e.from,
        to: e.to,
        label: e.label ? truncate(e.label) : undefined,
        status: e.status,
        path,
        labelX,
        labelY,
      };
    });

  const width = PAD * 2 + Math.max(...Object.values(nodeById).map((n) => n.x + NODE_W)) - PAD;
  const height = PAD * 2 + Math.max(...Object.values(nodeById).map((n) => n.y + NODE_H)) - PAD;
  return { width, height, nodes: Object.values(nodeById), edges: graphEdges, nodeById };
}
