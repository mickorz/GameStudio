import Link from "next/link";
import type { GameCoverage } from "@/lib/types";

// 首页游戏卡片（清单 A5：icon→首屏截图，screens 数→界面数，营收→覆盖率）
export interface GameCardData {
  gameId: string;
  title: string;
  genre: string | null;
  capturedAt: string | null;
  coverage: GameCoverage | null;
  coverImagePath: string | null;
}

export default function GameCard({ game }: { game: GameCardData }) {
  return (
    <Link
      href={`/games/${game.gameId}`}
      className="group block overflow-hidden rounded-[1.25rem] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
    >
      {/* 封面：首屏截图，统一 16:10 裁切 */}
      <div className="aspect-[16/10] overflow-hidden bg-ink">
        {game.coverImagePath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.coverImagePath}
            alt={game.title}
            className="h-full w-full object-cover object-top transition-transform group-hover:scale-[1.02]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-label-tertiary">
            无截图
          </div>
        )}
      </div>

      <div className="p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate text-sm font-semibold text-label-primary">{game.title}</h3>
          {game.genre && (
            <span className="shrink-0 rounded bg-brand/15 px-1.5 py-0.5 text-[11px] text-brand">
              {game.genre}
            </span>
          )}
        </div>
        <div className="mt-2 flex gap-3 text-xs text-label-tertiary">
          <span>{game.coverage?.screens ?? 0} 屏</span>
          <span>{game.coverage?.flows ?? 0} 流程</span>
          <span>{game.coverage?.elements ?? 0} 元素标注</span>
        </div>
        {game.capturedAt && (
          <div className="mt-1 text-[11px] text-label-tertiary/70">采集于 {game.capturedAt}</div>
        )}
      </div>
    </Link>
  );
}
