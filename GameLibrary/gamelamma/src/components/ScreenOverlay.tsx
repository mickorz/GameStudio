"use client";

import { useState } from "react";

// 元素标注叠层（P1 T9，清单 B5）：截图上按 bounds 画框，框与下方列表双向联动
// bounds 为 0~1 归一化坐标，直接换算百分比定位；无需知道图片实际尺寸

export interface OverlayElement {
  id: string;
  name?: string;
  type?: string;
  position?: string;
  bounds?: { x: number; y: number; width: number; height: number };
  style?: Record<string, unknown>;
  source?: string;
}

export default function ScreenOverlay({
  imageUrl,
  alt,
  elements,
}: {
  imageUrl: string;
  alt: string;
  elements: OverlayElement[];
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  // 点击优先（pin），未点击时跟随 hover
  const activeId = pinnedId ?? hoverId;
  const active = elements.find((e) => e.id === activeId) ?? null;

  const bounded = elements.filter((e) => e.bounds);
  const unbounded = elements.filter((e) => !e.bounds);

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      {/* 左：截图 + 标注框 */}
      <div
        className="relative flex-1 overflow-hidden rounded-[1.25rem] border border-sep bg-ink-soft shadow-catalog-card"
        onMouseLeave={() => setHoverId(null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt={alt} className="block w-full select-none" draggable={false} />
        {bounded.map((el) => {
          const b = el.bounds!;
          const isActive = el.id === activeId;
          // 激活框边色优先取元素自身 textColor（归档 meta 行为）
          const textColor =
            isActive && typeof el.style?.textColor === "string"
              ? (el.style.textColor as string)
              : undefined;
          return (
            <div
              key={el.id}
              role="button"
              tabIndex={0}
              onMouseEnter={() => setHoverId(el.id)}
              onClick={() => setPinnedId(pinnedId === el.id ? null : el.id)}
              className={`absolute cursor-pointer transition-colors duration-150 ${
                isActive
                  ? "z-10 border-2 bg-brand/15"
                  : "border border-brand/30 bg-transparent hover:border-brand/70 hover:bg-brand/10"
              }`}
              style={{
                left: `${b.x * 100}%`,
                top: `${b.y * 100}%`,
                width: `${b.width * 100}%`,
                height: `${b.height * 100}%`,
                borderColor: textColor,
              }}
              title={el.name ?? el.id}
            >
              {isActive && (
                <span
                  className="absolute -top-6 left-0 max-w-full truncate rounded bg-ink px-1.5 py-0.5 text-[10px] font-medium text-label-primary shadow-catalog-card"
                  style={textColor ? { color: textColor } : undefined}
                >
                  {el.name ?? el.id}
                </span>
              )}
            </div>
          );
        })}
        <span className="absolute bottom-2 right-3 rounded bg-ink/80 px-2 py-0.5 text-[10px] text-label-tertiary">
          {bounded.length} 个标注框 · 点击框查看详情
        </span>
      </div>

      {/* 右：元素列表（联动 + 详情面板） */}
      <div className="lg:w-[340px] lg:shrink-0">
        {/* 激活元素详情面板 */}
        <div
          className={`rounded-[1.25rem] border p-4 transition-colors ${
            active ? "border-sep-strong bg-surface-raised" : "border-sep bg-ink-soft"
          }`}
        >
          {active ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-label-tertiary">{active.id}</span>
                {pinnedId === active.id && (
                  <button
                    onClick={() => setPinnedId(null)}
                    className="rounded-full bg-ink px-2 py-0.5 text-[10px] text-label-secondary hover:text-label-primary"
                  >
                    取消固定
                  </button>
                )}
              </div>
              <div className="mt-1 text-sm font-semibold text-label-primary">
                {active.name ?? "未命名元素"}
              </div>
              <dl className="mt-3 space-y-1.5 text-xs">
                <Row k="类型" v={active.type} />
                <Row k="位置" v={active.position} />
                <Row k="来源" v={active.source} />
                {active.bounds && (
                  <Row
                    k="bounds"
                    v={`${active.bounds.x}, ${active.bounds.y} · ${active.bounds.width}×${active.bounds.height}`}
                  />
                )}
              </dl>
              {active.style && Object.keys(active.style).length > 0 && (
                <div className="mt-3 border-t border-sep pt-2">
                  {Object.entries(active.style).map(([k, v]) => (
                    <div key={k} className="mt-1 flex items-center gap-2 text-[11px]">
                      <span className="text-label-tertiary">{k}</span>
                      {typeof v === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v) ? (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="inline-block h-3 w-3 rounded-sm border border-sep"
                            style={{ backgroundColor: v }}
                          />
                          <span className="font-mono text-label-secondary">{v}</span>
                        </span>
                      ) : (
                        <span className="font-mono text-label-secondary">{String(v)}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs leading-relaxed text-label-tertiary">
              hover 截图上的标注框或下方列表查看元素详情；点击可固定详情面板。
              {!unbounded.length && "本屏全部元素均有 bounds。"}
            </p>
          )}
        </div>

        {/* 元素列表 */}
        <ul className="mt-3 max-h-[420px] overflow-y-auto rounded-[1.25rem] border border-sep bg-ink-soft">
          {elements.map((el) => {
            const isActive = el.id === activeId;
            return (
              <li key={el.id}>
                <button
                  onMouseEnter={() => setHoverId(el.id)}
                  onMouseLeave={() => setHoverId(null)}
                  onClick={() => setPinnedId(pinnedId === el.id ? null : el.id)}
                  className={`flex w-full items-center gap-2 border-b border-sep px-3 py-2 text-left text-xs last:border-b-0 transition-colors ${
                    isActive ? "bg-surface-raised" : "hover:bg-ink-hover"
                  }`}
                >
                  <span className="shrink-0 font-mono text-[10px] text-label-tertiary">{el.id}</span>
                  <span className={`truncate ${isActive ? "text-brand" : "text-label-primary"}`}>
                    {el.name ?? "未命名"}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] text-label-tertiary">
                    {el.type ?? ""}
                  </span>
                  {!el.bounds && <span className="shrink-0 text-[10px] text-critical/70" title="无 bounds，不画框">无框</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v?: string | null }) {
  if (!v) return null;
  return (
    <div className="flex gap-2">
      <dt className="w-14 shrink-0 text-label-tertiary">{k}</dt>
      <dd className="font-mono text-label-secondary">{v}</dd>
    </div>
  );
}
