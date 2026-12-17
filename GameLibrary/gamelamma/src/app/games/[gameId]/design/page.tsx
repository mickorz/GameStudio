import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import PaletteCard from "@/components/PaletteCard";
import { getGame, getDesignDoc } from "@/lib/queries";
import type { PaletteEntry } from "@/lib/types";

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
