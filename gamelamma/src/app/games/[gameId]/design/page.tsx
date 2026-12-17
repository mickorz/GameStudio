import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import DesignGallery, { type PatternItem } from "@/components/DesignGallery";
import { getGame, getDesignDoc, listPatterns, listScreens } from "@/lib/queries";
import type { PaletteEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

// 设计规范页（对齐 appllama elements 画廊形态）：
// 筛选 chip（sticky）→ 调色板媒体卡（大色块复制）/ 设计模式卡（截图驱动 + 详情弹层）
// design.md 原文折叠为文档补充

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
  const patternRows = listPatterns(gameId);
  const screens = listScreens(gameId);
  const screenNameById = Object.fromEntries(screens.map((s) => [s.screen_id, s.name]));
  const imgByScreen = Object.fromEntries(screens.map((s) => [s.screen_id, s.image_path]));

  const patterns: PatternItem[] = patternRows.map((r) => {
    let ev: { screens?: string[] } = {};
    try {
      ev = r.evidence_json ? JSON.parse(r.evidence_json) : {};
    } catch {}
    const firstScreen = ev.screens?.[0];
    return {
      patternId: r.pattern_id,
      name: r.name,
      observation: r.observation,
      interpretation: r.interpretation,
      confidence: r.observation_confidence,
      tags: r.tags_json ? JSON.parse(r.tags_json) : [],
      evidenceScreens: ev.screens ?? [],
      coverImagePath: firstScreen ? imgByScreen[firstScreen] ?? null : null,
      coverScreenName: firstScreen ?? null,
    };
  });

  return (
    <div className="container-page pb-16 pt-8">
      {/* 面包屑（chevron 分隔） */}
      <div className="mb-7 flex items-center gap-1.5 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        <span aria-hidden>›</span>
        <Link href={`/games/${gameId}`} className="hover:text-label-secondary">
          {game.title}
        </Link>
        <span aria-hidden>›</span>
        <span>设计规范</span>
      </div>

      {/* Hero（对齐 appllama elements 页：大 H1 + 两行约束副标题） */}
      <h1 className="max-w-3xl text-[clamp(34px,4.5vw,52px)] font-bold leading-[1.05] tracking-[-0.02em] text-label-primary">
        {game.title} 的设计语言
      </h1>
      <p className="mt-4 max-w-[640px] text-[15px] leading-relaxed text-label-secondary">
        从实机采集截图提炼的调色板与可复用设计模式。点击色卡复制
        HEX，点击模式卡查看观察与解读全文。
      </p>

      {/* 画廊（筛选 chip + 媒体卡） */}
      <div className="mt-8">
        <DesignGallery palette={palette} patterns={patterns} screenNameById={screenNameById} gameTitle={game.title} />
      </div>

      {/* design.md 原文（折叠，文档补充） */}
      {design?.doc_md && (
        <details className="mt-12 rounded-[1.25rem] border border-sep bg-ink-soft">
          <summary className="cursor-pointer list-none px-5 py-3.5 text-sm font-semibold text-label-secondary [&::-webkit-details-marker]:hidden">
            完整设计分析文档（design.md 原文）
          </summary>
          <article
            className="max-w-none border-t border-sep px-5 py-4 text-sm leading-relaxed text-label-secondary [&_h2]:mt-5 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-label-primary [&_li]:mt-1 [&_p]:my-2 [&_strong]:text-label-primary [&_td]:border [&_td]:border-sep [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-sep [&_th]:px-2 [&_th]:py-1"
            dangerouslySetInnerHTML={{ __html: marked.parse(design.doc_md) as string }}
          />
        </details>
      )}
    </div>
  );
}
