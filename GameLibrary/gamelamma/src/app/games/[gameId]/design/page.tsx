import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import PaletteCard from "@/components/PaletteCard";
import { getGame, getDesignDoc, listPatterns } from "@/lib/queries";
import type { PaletteEntry } from "@/lib/types";
import type { PatternRow } from "@/lib/queries";

export const dynamic = "force-dynamic";

// 设计规范页（P1 T11，清单 B7）：色板可复制 + design.md 原文
export default async function DesignPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) notFound();
  const design = getDesignDoc(gameId);
  const palette: PaletteEntry[] = design?.palette_json ? JSON.parse(design.palette_json) : [];

  return (
    <div className="container-page py-8">
      {/* 面包屑 */}
      <div className="mb-4 flex items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        <span>/</span>
        <Link href={`/games/${gameId}`} className="hover:text-label-secondary">
          {game.title}
        </Link>
        <span>/</span>
        <span>设计规范</span>
      </div>

      <h1 className="text-xl font-bold text-label-primary md:text-2xl">
        {game.title} · 设计规范
      </h1>
      <p className="mt-1 text-xs text-label-tertiary">
        从采集截图与 DOM 证据提炼；色值来源 design.md 调色板表格
      </p>

      {/* 色板区（点击复制 HEX） */}
      {palette.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">
            调色板 <span className="text-xs font-normal text-label-tertiary">（{palette.length} 色，点击色卡复制 HEX）</span>
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {palette.map((p, i) => (
              <PaletteCard key={`${p.hex}-${i}`} purpose={p.purpose} hex={p.hex} scenes={p.scenes} />
            ))}
          </div>
        </section>
      )}

      {/* 设计模式区（4.1-D：24 条结构化 Pattern 的 Web 展示） */}
      {(() => {
        const patterns = listPatterns(gameId);
        if (patterns.length === 0) return null;
        const confidenceStyle = (c: string) =>
          c === "high"
            ? "bg-emerald-100 text-emerald-700"
            : c === "medium"
              ? "bg-amber-100 text-amber-700"
              : "bg-slate-100 text-slate-600";
        return (
          <section className="mt-10">
            <h2 className="mb-3 text-sm font-semibold text-label-secondary">
              设计模式 <span className="text-xs font-normal text-label-tertiary">（{patterns.length} 条，来自 patterns.json；观察可信度逐条透出）</span>
            </h2>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {patterns.map((p: PatternRow) => {
                const evidence = p.evidence_json ? JSON.parse(p.evidence_json) : null;
                const tags: string[] = p.tags_json ? JSON.parse(p.tags_json) : [];
                return (
                  <article
                    key={p.pattern_id}
                    className="rounded-xl border border-divider bg-surface p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-label-primary">
                        {p.pattern_id} · {p.name}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${confidenceStyle(p.observation_confidence)}`}
                        title="观察可信度：仅表达观察事实可信度，不代表跨游戏泛化已验证"
                      >
                        观察可信度 {p.observation_confidence}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-label-secondary">
                      <span className="font-medium text-label-primary">观察：</span>
                      {p.observation}
                    </p>
                    {p.interpretation && (
                      <p className="mt-1 text-xs leading-relaxed text-label-tertiary">
                        <span className="font-medium">解读：</span>
                        {p.interpretation}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-label-tertiary">
                      {evidence?.screens?.map((s: string) => (
                        <Link
                          key={s}
                          href={`/games/${gameId}/screens/${s}`}
                          className="rounded bg-slate-100 px-1.5 py-0.5 hover:text-label-secondary"
                        >
                          {s}
                        </Link>
                      ))}
                      {tags.map((t) => (
                        <span key={t} className="rounded bg-slate-100 px-1.5 py-0.5">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* design.md 原文 */}
      {design?.doc_md && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">设计分析全文</h2>
          <article
            className="max-w-none text-sm leading-relaxed text-label-secondary [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-label-primary [&_h3]:mt-4 [&_h3]:font-semibold [&_h3]:text-label-primary [&_li]:mt-1 [&_p]:my-2 [&_strong]:text-label-primary [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-divider [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-divider [&_th]:px-2 [&_th]:py-1"
            dangerouslySetInnerHTML={{ __html: marked.parse(design.doc_md) as string }}
          />
        </section>
      )}

      {!design && (
        <div className="mt-10 py-12 text-center text-sm text-label-tertiary">
          该资料包没有 design.md 设计分析文件。
        </div>
      )}
    </div>
  );
}
