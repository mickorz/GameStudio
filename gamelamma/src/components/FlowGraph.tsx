"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { layoutFlowGraph, type LayoutEdgeInput } from "@/lib/layout";

// 流程图视图（P1 T10，清单 B6）：exploration 交互图 SVG 可视化
// 节点=屏幕（点击跳单屏页），边=交互（贝塞尔 + 箭头；自环回弧；skipped 虚线）

interface FlowData {
  flowId: string;
  name: string;
  status: string | null;
  screens: string[];
}

export default function FlowGraph({
  flows,
  screenNameById,
  edges,
  baseHref,
}: {
  flows: FlowData[];
  screenNameById: Record<string, string>;
  edges: LayoutEdgeInput[]; // 已含 element/status
  baseHref: string; // /games/<gameId>
}) {
  const [activeFlow, setActiveFlow] = useState(flows[0]?.flowId ?? "");

  const layout = useMemo(() => {
    const flow = flows.find((f) => f.flowId === activeFlow) ?? flows[0];
    if (!flow) return null;
    const screens = flow.screens.map((sid) => ({
      screenId: sid,
      name: screenNameById[sid] ?? sid,
    }));
    const flowEdges = edges.filter((e) => flow.screens.includes(e.from) && flow.screens.includes(e.to));
    return { flow, graph: layoutFlowGraph(screens, flowEdges) };
  }, [activeFlow, flows, screenNameById, edges]);

  if (!layout) {
    return <p className="text-sm text-label-tertiary">该资料包没有流程数据。</p>;
  }
  const { graph, flow } = layout;

  return (
    <div>
      {/* flow 切换标签（复用 appllama filter 激活规格） */}
      <div className="flex flex-wrap gap-1.5">
        {flows.map((f) => (
          <button
            key={f.flowId}
            onClick={() => setActiveFlow(f.flowId)}
            className={`rounded-full px-[18px] py-2 text-[14.5px] font-medium transition-[background-color,color,box-shadow] duration-300 ease-spring ${
              f.flowId === activeFlow
                ? "bg-label-primary text-ink shadow-filter-active"
                : "bg-ink-soft text-label-secondary hover:text-label-primary"
            }`}
          >
            {f.name}
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-[1.25rem] border border-sep bg-ink-soft p-4 shadow-catalog-card">
        <svg
          viewBox={`0 0 ${graph.width} ${graph.height}`}
          className="mx-auto block h-auto w-full min-w-[640px]"
          role="img"
          aria-label={`流程图：${flow.name}`}
        >
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="rgb(240 220 200 / 70%)" />
            </marker>
            <marker id="arrow-skipped" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="rgb(122 122 122 / 60%)" />
            </marker>
          </defs>

          {/* 边（先画，节点压在上层） */}
          {graph.edges.map((e, i) => {
            const skipped = e.status === "skipped";
            const stroke = skipped ? "rgb(122 122 122 / 60%)" : "rgb(240 220 200 / 60%)";
            return (
              <g key={`${e.from}-${e.to}-${i}`}>
                <path
                  d={e.path}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={1.5}
                  strokeDasharray={skipped ? "5 4" : undefined}
                  markerEnd={skipped ? "url(#arrow-skipped)" : "url(#arrow)"}
                />
                {e.label && (
                  <text
                    x={e.labelX}
                    y={e.labelY}
                    textAnchor="middle"
                    className="fill-[rgb(174_174_174)]"
                    fontSize={11}
                  >
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* 节点 */}
          {graph.nodes.map((n) => (
            <g key={n.screenId}>
              <Link href={`${baseHref}/screens/${n.screenId}`}>
                <rect
                  x={n.x}
                  y={n.y}
                  width={150}
                  height={56}
                  rx={12}
                  className="fill-[rgb(33_32_32)] stroke-[rgb(247_245_243/14%)] hover:stroke-[rgb(240_220_200/60%)]"
                  strokeWidth={1.5}
                  style={{ cursor: "pointer" }}
                />
                <text
                  x={n.x + 75}
                  y={n.y + 24}
                  textAnchor="middle"
                  className="fill-[rgb(247_247_247)]"
                  fontSize={12.5}
                  fontWeight={600}
                >
                  {truncateName(n.name)}
                </text>
                <text
                  x={n.x + 75}
                  y={n.y + 41}
                  textAnchor="middle"
                  className="fill-[rgb(122_122_122)]"
                  fontSize={10.5}
                  fontFamily="ui-monospace, monospace"
                >
                  {n.screenId}
                </text>
              </Link>
            </g>
          ))}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-label-tertiary">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-6 bg-brand/60" /> 实测交互（explored）
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-6 border-t-2 border-dashed border-label-tertiary/60" /> 跳过（skipped）
        </span>
        <span>节点点击进入对应屏幕；边标注为触发元素</span>
      </div>
      <p className="mt-1 text-[11px] text-label-tertiary/70">
        当前流程：{flow.name}
        {flow.status === "verified" && <span className="ml-2 text-brand">已实机验证</span>}
      </p>
    </div>
  );
}

function truncateName(s: string, max = 14): string {
  return s.length > max ? s.slice(0, max) + "…" : s;
}
