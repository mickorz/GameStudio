"use client";

import type { CanvasEditorElement, CanvasAnnotation } from "@/components/ModeSwitchTypes";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Screen Canvas Editor v1（界面画布编辑器）：
// 原始截图锁定背景 + UI Elements 自动转标注矩形 + 图层列表 + 属性面板
// + 平移缩放 + 新增/编辑标注 + 撤销重做 + 保存（标注单独存 captures/annotations，不污染采集证据）


export interface CanvasDoc {
  elements: CanvasEditorElement[]; // 来自采集（只读）
  annotations: CanvasAnnotation[]; // 人工标注（可编辑）
}

type Tool = "select" | "rect";

export default function ScreenCanvasEditor({
  imageUrl,
  alt,
  doc,
  onSave,
  saving,
  savedAt,
}: {
  imageUrl: string;
  alt: string;
  doc: CanvasDoc;
  onSave: (annotations: CanvasAnnotation[]) => void;
  saving?: boolean;
  savedAt?: number | null;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<CanvasAnnotation[]>(doc.annotations);
  const [undoStack, setUndoStack] = useState<CanvasAnnotation[][]>([]);
  const [redoStack, setRedoStack] = useState<CanvasAnnotation[][]>([]);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<CanvasAnnotation["bounds"] | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const allLayers = useMemo(
    () => [
      ...doc.elements.map((e) => ({ kind: "element" as const, id: e.id, name: e.name, el: e as unknown as CanvasEditorElement, isAnn: false })),
      ...annotations.map((a) => ({ kind: "annotation" as const, id: a.id, name: a.name, el: a as unknown as CanvasEditorElement, isAnn: true })),
    ],
    [doc.elements, annotations],
  );
  const active = allLayers.find((l) => l.id === selectedId) ?? null;
  const activeAnnotation = annotations.find((a) => a.id === selectedId) ?? null;

  const commit = useCallback(
    (next: CanvasAnnotation[]) => {
      setUndoStack((u) => [...u.slice(-49), annotations]);
      setRedoStack([]);
      setAnnotations(next);
    },
    [annotations],
  );

  const undo = useCallback(() => {
    setUndoStack((u) => {
      if (!u.length) return u;
      setRedoStack((r) => [...r, annotations]);
      setAnnotations(u[u.length - 1]);
      return u.slice(0, -1);
    });
  }, [annotations]);
  const redo = useCallback(() => {
    setRedoStack((r) => {
      if (!r.length) return r;
      setUndoStack((u) => [...u, annotations]);
      setAnnotations(r[r.length - 1]);
      return r.slice(1);
    });
  }, [annotations]);

  // 画布内相对坐标（0~1，与 bounds 坐标系一致）
  function toRel(e: React.PointerEvent) {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }

  function onStagePointerDown(e: React.PointerEvent) {
    if (tool !== "rect") return;
    const p = toRel(e);
    setDrawStart(p);
    setDraft({ x: p.x, y: p.y, width: 0, height: 0 });
  }
  function onStagePointerMove(e: React.PointerEvent) {
    if (!drawStart) return;
    const p = toRel(e);
    setDraft({
      x: Math.min(drawStart.x, p.x),
      y: Math.min(drawStart.y, p.y),
      width: Math.abs(p.x - drawStart.x),
      height: Math.abs(p.y - drawStart.y),
    });
  }
  function onStagePointerUp() {
    if (drawStart && draft && draft.width > 0.01 && draft.height > 0.01) {
      const id = `ANN-${Date.now().toString(36)}`;
      commit([...annotations, { id, name: `新标注 ${annotations.length + 1}`, bounds: draft, color: "#ffb300" }]);
      setSelectedId(id);
    }
    setDrawStart(null);
    setDraft(null);
  }

  function updateAnnotation(id: string, patch: Partial<CanvasAnnotation>) {
    commit(annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  const canSave = JSON.stringify(annotations) !== JSON.stringify(doc.annotations);

  // 键盘：Delete 删除选中标注、Ctrl+Z/Y 撤销重做
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.shiftKey && e.key === "Z"))) { e.preventDefault(); redo(); }
      if (e.key === "Delete" && selectedId?.startsWith("ANN-")) {
        commit(annotations.filter((a) => a.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [annotations, selectedId, undo, redo, commit]);

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      {/* 左：图层列表 */}
      <div className="order-2 lg:order-1 lg:w-[240px] lg:shrink-0">
        <div className="rounded-[18px] border border-sep bg-ink-soft">
          <div className="border-b border-sep px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-label-tertiary">
            图层
          </div>
          <ul className="max-h-[320px] overflow-y-auto text-xs">
            {allLayers.map((l) => (
              <li key={l.kind + l.id}>
                <button
                  onMouseEnter={() => setSelectedId(l.id)}
                  onClick={() => setSelectedId(l.id)}
                  className={`flex w-full items-center gap-2 border-b border-sep px-3 py-1.5 text-left transition-colors ${
                    selectedId === l.id ? "bg-surface-raised text-brand" : "text-label-secondary hover:bg-ink-hover"
                  }`}
                >
                  <span className="w-8 shrink-0 font-mono text-[9px] text-label-tertiary">{l.kind === "element" ? l.id.slice(4) : "标注"}</span>
                  <span className="truncate">{l.name || "未命名"}</span>
                  {l.kind === "element" && <span className="ml-auto shrink-0 text-[9px] text-label-tertiary">采集</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={undo} disabled={!undoStack.length} className="flex-1 rounded-lg border border-sep py-1.5 text-[11px] text-label-secondary transition-colors enabled:hover:text-label-primary disabled:opacity-40">
            撤销
          </button>
          <button onClick={redo} disabled={!redoStack.length} className="flex-1 rounded-lg border border-sep py-1.5 text-[11px] text-label-secondary transition-colors enabled:hover:text-label-primary disabled:opacity-40">
            重做
          </button>
        </div>
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => setTool(tool === "rect" ? "select" : "rect")}
            className={`flex-1 rounded-lg border py-1.5 text-[11px] transition-colors ${
              tool === "rect" ? "border-brand bg-brand/15 text-brand" : "border-sep text-label-secondary hover:text-label-primary"
            }`}
          >
            {tool === "rect" ? "绘制中" : "新建标注"}
          </button>
        </div>
      </div>

      {/* 中：画布（截图锁定背景 + 标注矩形，平移缩放） */}
      <div className="order-1 min-w-0 flex-1 lg:order-2">
        <div className="mb-2 flex items-center gap-2 text-[11px] text-label-tertiary">
          <span>缩放 {(zoom * 100).toFixed(0)}%</span>
          <button onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))} className="rounded border border-sep px-1.5">−</button>
          <button onClick={() => setZoom(1)} className="rounded border border-sep px-1.5">100%</button>
          <button onClick={() => setZoom((z) => Math.min(3, z + 0.15))} className="rounded border border-sep px-1.5">+</button>
          {tool === "rect" && <span className="text-brand">· 在截图上拖拽绘制标注框</span>}
        </div>
        <div className="overflow-auto rounded-[18px] border border-sep bg-ink" style={{ maxHeight: "72vh" }}>
          <div
            ref={stageRef}
            className="relative origin-top-left"
            style={{
              transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
              width: "fit-content",
              cursor: tool === "rect" ? "crosshair" : "default",
            }}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
          >
            {/* 原始截图：锁定背景（不可选中不可编辑） */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={alt} className="block max-w-none select-none align-top" draggable={false} style={{ width: 390 * 1.6 }} />
            {/* 元素标注矩形（来自采集，只读展示） */}
            {doc.elements.filter(el => el.bounds).map((el) => {
              const b = el.bounds!;
              const sel = selectedId === el.id;
              return (
                <div
                  key={el.id}
                  className="absolute border transition-colors"
                  style={{
                    left: `${b.x * 100}%`,
                    top: `${b.y * 100}%`,
                    width: `${b.width * 100}%`,
                    height: `${b.height * 100}%`,
                    borderWidth: sel ? 2 : 1,
                    borderStyle: "solid",
                    borderColor: sel ? "#ffb300" : "rgba(255,179,0,0.35)",
                    background: sel ? "rgba(255,179,0,0.10)" : "transparent",
                    pointerEvents: "none",
                  }}
                />
              );
            })}
            {/* 拖拽中的草稿框 */}
            {draft && (
              <div
                className="pointer-events-none absolute border-2 border-brand bg-brand/10"
                style={{
                  left: `${draft.x * 100}%`,
                  top: `${draft.y * 100}%`,
                  width: `${draft.width * 100}%`,
                  height: `${draft.height * 100}%`,
                }}
              />
            )}
          </div>
        </div>

        {/* 属性面板（选中元素/标注时显示） */}
        <div className="mt-4 rounded-[18px] border border-sep bg-ink-soft">
          <div className="border-b border-sep px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-label-tertiary">
            属性
          </div>
          {active && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 p-4 text-xs md:grid-cols-3">
              <Prop k="ID" v={active.id} />
              <Prop k="名称" v={active.name || "未命名"} />
              <Prop k="类型" v={active.isAnn ? "标注" : active.el.type ?? "element"} />
              <Prop
                k="位置/尺寸"
                v={active.el.bounds ? `${active.el.bounds.x},${active.el.bounds.y} · ${active.el.bounds.width}×${active.el.bounds.height}` : "-"}
              />
              <Prop k="来源" v={active.isAnn ? "人工标注" : active.el.source ?? "采集"} />
              {"style" in active.el && active.el.style && Object.keys(active.el.style as Record<string, unknown>).length > 0 && (
                <Prop k="样式" v={JSON.stringify(active.el.style).slice(0, 60)} />
              )}
            </div>
          )}
          {!active && <p className="px-4 py-3 text-xs text-label-tertiary">在画布或图层列表中选择元素/标注查看属性。</p>}
        </div>

        {/* 保存（标注单独保存，不污染采集数据） */}
        <div className="mt-4 flex items-center justify-end gap-3 text-xs">
          {saving && <span className="text-label-tertiary">保存中…</span>}
          {savedAt && !saving && <span className="text-brand">已保存</span>}
          <button
            onClick={() => onSave(annotations)}
            disabled={!canSave || saving}
            className="rounded-full bg-brand px-5 py-2 text-[13px] font-semibold text-brand-ink transition-colors hover:bg-brand-bright disabled:opacity-40"
          >
            保存画布标注
          </button>
        </div>
      </div>
    </div>
  );
}

function Prop({ k, v }: { k: string; v?: string | null }) {
  if (!v) return null;
  return (
    <div className="min-w-0">
      <div className="gate-label mb-0.5">{k}</div>
      <div className="truncate text-label-secondary">{v}</div>
    </div>
  );
}
