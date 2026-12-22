"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CanvasEditorElement, CanvasAnnotation } from "@/components/ModeSwitchTypes";

// Screen Canvas Editor（Batch A.1：统一坐标系修复）
// 三层结构：Viewport（裁剪）→ Scene（居中/缩放/平移，尺寸=图片基准）→ Image + Elements + Annotations
// 截图与所有标注共享同一 Scene transform；标注用百分比定位（相对 Scene = 相对截图，严格对齐）
// Fit to View 只操作 Scene 的 zoom/pan

type Tool = "select" | "rect";

export default function ScreenCanvasEditor({
  imageUrl,
  alt,
  elements,
  annotations,
  onAnnotationsChange,
  saving,
  savedAt,
  error,
}: {
  imageUrl: string;
  alt: string;
  elements: CanvasEditorElement[];
  annotations: CanvasAnnotation[];
  onAnnotationsChange: (next: CanvasAnnotation[]) => void;
  saving?: boolean;
  savedAt?: number | null;
  error?: string | null;
}) {
  const [zoom, setZoom] = useState<number | null>(null); // null = 待 Fit
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const [container, setContainer] = useState<{ w: number; h: number } | null>(null);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const historyRef = useRef<{ undo: CanvasAnnotation[][]; redo: CanvasAnnotation[][] }>({ undo: [], redo: [] });
  const [historyVersion, setHistoryVersion] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);

  const pushHistory = useCallback(
    (prev: CanvasAnnotation[]) => {
      historyRef.current.undo = [...historyRef.current.undo.slice(-49), prev];
      historyRef.current.redo = [];
      setHistoryVersion((v) => v + 1);
    },
    [],
  );

  const undo = useCallback(() => {
    const prev = historyRef.current.undo.pop();
    if (prev) {
      historyRef.current.redo.push(annotations);
      onAnnotationsChange(prev);
      setHistoryVersion((v) => v + 1);
    }
  }, [annotations, onAnnotationsChange]);

  const redo = useCallback(() => {
    const next = historyRef.current.redo.pop();
    if (next) {
      historyRef.current.undo.push(annotations);
      onAnnotationsChange(next);
      setHistoryVersion((v) => v + 1);
    }
  }, [annotations, onAnnotationsChange]);

  // Space 平移模式
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpaceDown(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpaceDown(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Viewport 尺寸（ResizeObserver）
  const viewportRefCb = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setContainer({ w: r.width, h: r.height });
    });
    ro.observe(el);
  }, []);
  const viewportElRef = useRef<HTMLDivElement | null>(null);

  // Fit to View：只操作 Scene 的 zoom/pan（居中）
  const fitToView = useCallback(() => {
    if (!imgSize || !container) return;
    const nz = Math.max(0.1, Math.min(3, Math.min(container.w / imgSize.w, container.h / imgSize.h) * 0.96));
    setZoom(nz);
    setPan({ x: (container.w - imgSize.w * nz) / 2, y: (container.h - imgSize.h * nz) / 2 });
  }, [imgSize, container]);

  useEffect(() => {
    if (zoom === null && imgSize && container) fitToView();
  }, [imgSize, container, zoom, fitToView]);

  // 窗口 resize 后重新适配（仅未手动缩放过时；简化：提供按钮手动触发）
  const hasManualZoom = zoom !== null;

  // 滚轮缩放（围绕鼠标位置）
  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      if (!sceneRef.current) return;
      const rect = sceneRef.current.getBoundingClientRect();
      // 鼠标在 viewport 中的位置（scene 坐标系）
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom((z) => {
        const nz = Math.max(0.1, Math.min(4, (z ?? 1) * factor));
        // 围绕鼠标缩放：调整 pan 使鼠标下的场景点不动
        setPan((p) => ({
          x: mx - ((mx - p.x) * nz) / (z ?? 1),
          y: my - ((my - p.y) * nz) / (z ?? 1),
        }));
        return nz;
      });
    },
    [],
  );


  // 统一坐标转换入口：client 坐标 → 截图归一化坐标（0~1）
  const clientToNormalized = useCallback((clientX: number, clientY: number) => {
    const rect = sceneRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  }, []);

  const dragRef = useRef<{ mode: "pan" | "draw" | "move"; startX: number; startY: number; originPan: { x: number; y: number }; annId?: string; origBounds?: NonNullable<CanvasAnnotation["bounds"]> } | null>(null);

  function onViewportPointerDown(e: React.PointerEvent) {
    // Space 或中键 = 平移 viewport
    if (spaceDown || e.button === 1) {
      dragRef.current = { mode: "pan", startX: e.clientX, startY: e.clientY, originPan: pan };
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      return;
    }
    if (tool === "rect" && e.button === 0) {
      const p = clientToNormalized(e.clientX, e.clientY);
      dragRef.current = { mode: "draw", startX: p.x, startY: p.y, originPan: pan };
      setDrawStart(p);
      setDraft({ x: p.x, y: p.y, width: 0, height: 0 });
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    }
  }

  function onViewportPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    if (d.mode === "pan") {
      setPan({ x: d.originPan.x + (e.clientX - d.startX), y: d.originPan.y + (e.clientY - d.startY) });
    } else if (d.mode === "draw") {
      const p = clientToNormalized(e.clientX, e.clientY);
      setDraft({
        x: Math.min(d.startX, p.x),
        y: Math.min(d.startY, p.y),
        width: Math.abs(p.x - d.startX),
        height: Math.abs(p.y - d.startY),
      });
    }
  }

  function onViewportPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    if (d.mode === "draw") {
      const p = clientToNormalized(e.clientX, e.clientY);
      const bounds = {
        x: +(Math.min(d.startX, p.x)).toFixed(4),
        y: +(Math.min(d.startY, p.y)).toFixed(4),
        width: +(Math.abs(p.x - d.startX)).toFixed(4),
        height: +(Math.abs(p.y - d.startY)).toFixed(4),
      };
      if (bounds.width > 0.005 && bounds.height > 0.005) {
        const id = `ANN-${Date.now().toString(36)}`;
        pushHistory(annotations);
        onAnnotationsChange([...annotations, { id, name: `标注 ${annotations.length + 1}`, bounds, color: "#ffb300" }]);
        setSelectedId(id);
      }
      setDraft(null);
    }
    dragRef.current = null;
  }

  function onAnnotationPointerDown(e: React.PointerEvent, ann: CanvasAnnotation) {
    if (!ann.bounds) return;
    e.stopPropagation();
    const p = clientToNormalized(e.clientX, e.clientY);
    dragRef.current = { mode: "move", startX: p.x, startY: p.y, originPan: pan, annId: ann.id, origBounds: ann.bounds };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setSelectedId(ann.id);
  }

  function onAnnotationPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (d?.mode !== "move" || !d.origBounds) return;
    const p = clientToNormalized(e.clientX, e.clientY);
    const dx = +(p.x - d.startX).toFixed(4);
    const dy = +(p.y - d.startY).toFixed(4);
    onAnnotationsChange(
      annotations.map((a) =>
        a.id === d.annId && a.bounds
          ? { ...a, bounds: { ...a.bounds, x: +(d.origBounds!.x + dx).toFixed(4), y: +(d.origBounds!.y + dy).toFixed(4) } }
          : a,
      ),
    );
  }

  function onAnnotationPointerUp() {
    dragRef.current = null;
  }

  function updateAnnotation(id: string, patch: Partial<CanvasAnnotation>) {
    pushHistory(annotations);
    onAnnotationsChange(annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  const hasUndo = historyVersion > 0 || historyRef.current.undo.length > 0;

  // 渲染基准：截图 CSS 尺寸（Scene 尺寸 = 图片基准尺寸）
  const sceneW = imgSize?.w ?? 390;
  const sceneH = imgSize?.h ?? 844;

  const selAnnotation = annotations.find((a) => a.id === selectedId) ?? null;
  const selElement = elements.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="flex flex-col gap-3">
      {/* 工具栏 */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="text-label-tertiary">缩放 {zoom != null ? (zoom * 100).toFixed(0) : "-"}%</span>
        <button onClick={() => setZoom((z) => Math.max(0.1, (z ?? 1) * 0.85))} className="rounded border border-sep px-1.5 py-0.5 text-label-secondary">−</button>
        <button onClick={fitToView} className="rounded border border-sep px-1.5 py-0.5 text-label-secondary">适应画布</button>
        <button onClick={() => setZoom((z) => Math.min(4, (z ?? 1) * 1.15))} className="rounded border border-sep px-1.5 py-0.5 text-label-secondary">+</button>
        <span className="mx-1 text-label-tertiary/60">|</span>
        <button
          onClick={() => setTool(tool === "rect" ? "select" : "rect")}
          className={`rounded border px-2 py-0.5 transition-colors ${tool === "rect" ? "border-brand bg-brand/15 text-brand" : "border-sep text-label-secondary"}`}
        >
          {tool === "rect" ? "绘制标注中（Esc 退出）" : "新建标注"}
        </button>
        <button onClick={undo} disabled={!hasUndo} className="rounded border border-sep px-2 py-0.5 text-label-secondary enabled:hover:text-label-primary disabled:opacity-40">撤销</button>
        <span className="ml-auto flex items-center gap-3">
          {saving && <span className="text-label-tertiary">保存中…</span>}
          {savedAt && !saving && <span className="text-brand">已保存 ✓</span>}
          {error && <span className="text-critical">{error}</span>}
          <button
            onClick={() => onAnnotationsChange(annotations)}
            disabled={saving}
            className="rounded-full bg-brand px-4 py-1.5 text-[12px] font-semibold text-brand-ink transition-colors hover:bg-brand-bright disabled:opacity-40"
          >
            保存画布标注
          </button>
        </span>
      </div>

      {/* 三栏：图层 / 画布 / 属性 */}
      <div className="flex min-h-0 gap-4" style={{ height: "calc(100vh - 240px)", minHeight: 480 }}>
        {/* 图层 */}
        <div className="w-[240px] shrink-0 overflow-hidden rounded-[18px] border border-sep bg-ink-soft">
          <div className="border-b border-sep px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-label-tertiary">图层</div>
          <ul className="max-h-[52vh] overflow-y-auto text-xs">
            {[
              ...elements.map((e) => ({ kind: "element" as const, id: e.id, name: e.name ?? e.id, isAnn: false })),
              ...annotations.map((a) => ({ kind: "annotation" as const, id: a.id, name: a.name ?? a.id, isAnn: true })),
            ].map((l) => (
              <li key={l.kind + l.id}>
                <button
                  onMouseEnter={() => setSelectedId(l.id)}
                  onClick={() => setSelectedId(l.id)}
                  className={`flex w-full items-center gap-2 border-b border-sep px-3 py-1.5 text-left transition-colors ${
                    selectedId === l.id ? "bg-surface-raised text-brand" : "text-label-secondary hover:bg-ink-hover"
                  }`}
                >
                  <span className="w-10 shrink-0 font-mono text-[9px] text-label-tertiary">{l.isAnn ? "标注" : "采集"}</span>
                  <span className="truncate">{l.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* 画布 Viewport（Scene 统一坐标系） */}
        <div
          ref={(el) => {
            viewportElRef.current = el;
            viewportRefCb(el);
          }}
          className="relative min-w-0 flex-1 overflow-hidden rounded-[18px] border border-sep bg-ink"
          onWheel={onWheel}
        >
          {/* Scene：尺寸 = 截图基准，transform 统一（截图与标注同层） */}
          <div
            ref={sceneRef}
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: sceneW,
              height: sceneH,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom ?? 1})`,
              cursor: spaceDown ? "grab" : tool === "rect" ? "crosshair" : "default",
            }}
            onPointerDown={onViewportPointerDown}
            onPointerMove={onViewportPointerMove}
            onPointerUp={onViewportPointerUp}
          >
            {/* 原始截图（100% 填充 Scene） */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={alt}
              className="pointer-events-none block select-none"
              draggable={false}
              style={{ width: "100%", height: "100%" }}
              onLoad={(e) => setImgSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            />
            {/* 元素标注框（采集只读，点击选中） */}
            {elements
              .filter((el) => el.bounds)
              .map((el) => {
                const b = el.bounds!;
                const sel = selectedId === el.id;
                return (
                  <div
                    key={el.id}
                    title={el.name ?? el.id}
                    onClick={() => setSelectedId(el.id)}
                    className="absolute border transition-colors"
                    style={{
                      left: `${b.x * 100}%`,
                      top: `${b.y * 100}%`,
                      width: `${b.width * 100}%`,
                      height: `${b.height * 100}%`,
                      borderWidth: sel ? 2 : 1,
                      borderStyle: "solid",
                      borderColor: sel ? "#ffb300" : "rgba(255,179,0,0.35)",
                      background: sel ? "rgba(255,179,0,0.08)" : "transparent",
                      pointerEvents: "auto",
                    }}
                  />
                );
              })}
            {/* 人工标注矩形（可拖动） */}
            {annotations
              .filter((a) => a.bounds)
              .map((a) => {
                const b = a.bounds!;
                const sel = selectedId === a.id;
                return (
                  <div
                    key={a.id}
                    title={a.name}
                    onPointerDown={(e) => onAnnotationPointerDown(e as unknown as React.PointerEvent, a)}
                    onPointerMove={onAnnotationPointerMove}
                    onPointerUp={onAnnotationPointerUp}
                    className="absolute cursor-move border-2"
                    style={{
                      left: `${b.x * 100}%`,
                      top: `${b.y * 100}%`,
                      width: `${b.width * 100}%`,
                      height: `${b.height * 100}%`,
                      borderColor: a.color ?? "#ffb300",
                      background: sel ? "rgba(255,179,0,0.12)" : "rgba(255,179,0,0.04)",
                    }}
                  />
                );
              })}
            {/* 绘制草稿 */}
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

          {/* Viewport 底部提示 */}
          <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-label-tertiary/70">
            {spaceDown ? "Space 平移模式" : "滚轮缩放 · Space+拖拽平移"}
          </span>
        </div>

        {/* 属性面板 */}
        <div className="w-[280px] shrink-0 overflow-hidden rounded-[18px] border border-sep bg-ink-soft">
          <div className="border-b border-sep px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-label-tertiary">属性</div>
          {selAnnotation && (
            <div className="space-y-3 p-4 text-xs">
              <div>
                <div className="gate-label mb-1">标注名称</div>
                <input
                  value={selAnnotation.name ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    pushHistory(annotations);
                    onAnnotationsChange(annotations.map((a) => (a.id === selAnnotation.id ? { ...a, name: v } : a)));
                  }}
                  className="w-full rounded border border-sep bg-field px-2 py-1 text-label-primary"
                />
              </div>
              <div>
                <div className="gate-label mb-1">颜色</div>
                <input
                  type="color"
                  value={selAnnotation.color ?? "#ffb300"}
                  onChange={(e) => {
                    const v = e.target.value;
                    pushHistory(annotations);
                    onAnnotationsChange(annotations.map((a) => (a.id === selAnnotation.id ? { ...a, color: v } : a)));
                  }}
                  className="h-7 w-full rounded border border-sep bg-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(["x", "y", "width", "height"] as const).map((k) => (
                  <div key={k}>
                    <div className="gate-label mb-0.5">{k.toUpperCase()}</div>
                    <input
                      type="number"
                      step="0.01"
                      value={selAnnotation.bounds?.[k] ?? 0}
                      onChange={(e) => {
                        const v = +e.target.value;
                        pushHistory(annotations);
                        onAnnotationsChange(
                          annotations.map((a) => (a.id === selAnnotation.id ? { ...a, bounds: { ...a.bounds!, [k]: v } } : a)),
                        );
                      }}
                      className="w-full rounded border border-sep bg-field px-2 py-1 font-mono text-[11px] text-label-secondary"
                    />
                  </div>
                ))}
              </div>
              <button
                onClick={() => {
                  pushHistory(annotations);
                  onAnnotationsChange(annotations.filter((a) => a.id !== selAnnotation.id));
                  setSelectedId(null);
                }}
                className="w-full rounded border border-critical/50 py-1.5 text-[11px] text-critical hover:bg-critical/10"
              >
                删除此标注
              </button>
            </div>
          )}
          {selElement && !selAnnotation && (
            <div className="space-y-3 p-4 text-xs">
              <div>
                <div className="gate-label mb-1">ID</div>
                <div className="font-mono text-label-secondary">{selElement.id}</div>
              </div>
              <div>
                <div className="gate-label mb-1">名称</div>
                <div className="text-label-primary">{selElement.name ?? "未命名"}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(["x", "y", "width", "height"] as const).map((k) => (
                  <div key={k}>
                    <div className="gate-label mb-0.5">{k.toUpperCase()}</div>
                    <div className="font-mono text-label-secondary">{selElement.bounds?.[k] ?? "-"}</div>
                  </div>
                ))}
              </div>
              {selElement.style && Object.keys(selElement.style).length > 0 && (
                <div>
                  <div className="gate-label mb-1">样式</div>
                  <div className="space-y-1">
                    {Object.entries(selElement.style).map(([k, v]) => (
                      <div key={k} className="flex items-center gap-1.5">
                        <span className="text-label-tertiary">{k}</span>
                        {typeof v === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v) ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="inline-block h-3 w-3 rounded-sm border border-white/20" style={{ backgroundColor: v }} />
                            <span className="font-mono text-[10px] text-label-secondary">{v}</span>
                          </span>
                        ) : (
                          <span className="truncate font-mono text-[10px] text-label-secondary">{String(v).slice(0, 30)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selElement.source && (
                <div>
                  <div className="gate-label mb-1">来源</div>
                  <div className="text-label-secondary">{selElement.source}</div>
                </div>
              )}
            </div>
          )}
          {!selElement && !selAnnotation && <p className="p-4 text-xs text-label-tertiary">在画布或图层列表中选择元素查看属性。</p>}
        </div>
      </div>
    </div>
  );
}
