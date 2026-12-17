"use client";

import { useMemo, useState } from "react";
import type { PaletteEntry } from "@/lib/types";

// 设计规范画廊（复刻 appllama elements 页形态）：
// 筛选 chip 行（sticky）→ 媒体卡网格（色卡大色块 / 模式卡截图驱动）→ 点击弹层看全文

export interface PatternItem {
  patternId: string;
  name: string;
  observation: string;
  interpretation: string | null;
  confidence: string;
  tags: string[];
  evidenceScreens: string[];
  coverImagePath: string | null;
  coverScreenName: string | null;
}

export default function DesignGallery({
  palette,
  patterns,
  screenNameById,
  gameTitle,
}: {
  palette: PaletteEntry[];
  patterns: PatternItem[];
  screenNameById: Record<string, string>;
  gameTitle: string;
}) {
  const [tab, setTab] = useState<"all" | "palette" | "patterns">("all");
  const [openPattern, setOpenPattern] = useState<PatternItem | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const total = palette.length + patterns.length;

  async function copyHex(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(hex);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* 剪贴板不可用（非安全上下文）——静默降级 */
    }
  }

  const chips = [
    { id: "all" as const, label: "全部", count: total },
    { id: "palette" as const, label: "调色板", count: palette.length },
    { id: "patterns" as const, label: "设计模式", count: patterns.length },
  ];
  const showPalette = tab !== "patterns";
  const showPatterns = tab !== "palette";

  return (
    <div>
      {/* 筛选 chip 行（sticky 吸顶） */}
      <div className="sticky top-[64px] z-30 -mx-5 border-b border-sep bg-ink/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
          {chips.map((c) => (
            <button
              key={c.id}
              onClick={() => setTab(c.id)}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-[13.5px] font-medium transition-colors duration-200 ${
                tab === c.id
                  ? "bg-label-primary text-ink"
                  : "border border-sep text-label-secondary hover:text-label-primary"
              }`}
            >
              {c.label} <span className="ml-1 opacity-60">{c.count}</span>
            </button>
          ))}
          <span className="ml-auto hidden text-[11px] text-label-tertiary sm:block">
            点击卡片查看详情 / 复制色值
          </span>
        </div>
      </div>

      {/* 调色板（媒体卡：大色块占卡面 60%） */}
      {showPalette && palette.length > 0 && (
        <section className="mt-8">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
            {palette.map((p, i) => (
              <button
                key={`${p.hex}-${i}`}
                onClick={() => copyHex(p.hex)}
                title={`点击复制 ${p.hex}`}
                className="group overflow-hidden rounded-[24px] border border-sep bg-ink-soft text-left shadow-catalog-card transition-all duration-200 hover:-translate-y-0.5 hover:border-sep-strong"
              >
                {/* 大色块占卡面主体 */}
                <div className="h-[120px] w-full border-b border-white/[0.08] transition-transform duration-300 group-hover:scale-[1.02]" style={{ backgroundColor: p.hex }} />
                <div className="p-3">
                  <div className="truncate text-[13px] font-semibold text-label-primary">{p.purpose}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11.5px] text-label-tertiary">
                    {p.hex}
                    <span className={`ml-auto text-[10px] text-brand transition-opacity ${copied === p.hex ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
                      {copied === p.hex ? "已复制" : "复制"}
                    </span>
                  </div>
                  {p.scenes && <div className="mt-0.5 truncate text-[10px] text-label-tertiary/70">{p.scenes}</div>}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 设计模式卡（截图驱动 + 底部遮罩叠加标题） */}
      {showPatterns && patterns.length > 0 && (
        <section className="mt-10">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {patterns.map((p) => (
              <button
                key={p.patternId}
                onClick={() => setOpenPattern(p)}
                className="group relative overflow-hidden rounded-[24px] border border-sep bg-ink-soft shadow-catalog-card text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-sep-strong"
              >
                <div className="aspect-[9/16] overflow-hidden bg-ink">
                  {p.coverImagePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.coverImagePath} alt={p.name} className="h-full w-full object-cover object-top" loading="lazy" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-label-tertiary">无配图</div>
                  )}
                </div>
                {/* 底部渐变遮罩 + 标题叠加 */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2.5 pt-10">
                  <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-white/95">{p.name}</div>
                </div>
                {/* 置信度 badge（右上角小药丸） */}
                <span className="absolute right-2 top-2 rounded-full border border-white/[0.14] bg-black/50 px-2 py-0.5 text-[10px] text-white/80 backdrop-blur">
                  {p.confidence}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 模式详情弹层 */}
      {openPattern && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setOpenPattern(null)}
        >
          <div
            className="max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-sep bg-ink-soft shadow-[0_24px_80px_rgb(0_0_0/60%)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-sep p-6 pb-4">
              <div>
                <div className="gate-label">{gameTitle} · 设计模式</div>
                <h3 className="mt-2 text-xl font-bold text-label-primary">{openPattern.name}</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="rank-chip">置信度 {openPattern.confidence}</span>
                  {openPattern.evidenceScreens.map((s) => (
                    <span key={s} className="rank-chip font-mono">{screenNameById[s] ?? s}</span>
                  ))}
                </div>
              </div>
              <button
                onClick={() => setOpenPattern(null)}
                className="h-9 w-9 shrink-0 rounded-full border border-sep text-label-secondary hover:text-label-primary"
                aria-label="关闭"
              >
                ✕
              </button>
            </div>
            <div className="space-y-5 p-6 text-sm leading-relaxed">
              <div>
                <div className="gate-label mb-1.5">Observation 观察</div>
                <p className="text-label-primary">{openPattern.observation}</p>
              </div>
              {openPattern.interpretation && (
                <div>
                  <div className="gate-label mb-1.5">Interpretation 解读</div>
                  <p className="text-label-secondary">{openPattern.interpretation}</p>
                </div>
              )}
              <div>
                <div className="gate-label mb-1.5">Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {openPattern.tags.map((t) => (
                    <span key={t} className="rounded-full border border-sep bg-field px-2.5 py-0.5 text-[11px] text-label-secondary">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
