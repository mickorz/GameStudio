"use client";

import Link from "next/link";
import ScreenDeck from "@/components/ScreenDeck";
import type { GameCoverage } from "@/lib/types";

// 首页游戏卡片（清单 A5）：图片区 = 屏幕轮播 deck（复刻 appllama board 卡组交互）

export interface GameCardData {
  gameId: string;
  title: string;
  genre: string | null;
  capturedAt: string | null;
  coverage: GameCoverage | null;
  deckScreens: { screenId: string; name: string; imagePath: string; videoPath?: string | null; videoBg?: string | null }[];
}

export default function GameCard({ game }: { game: GameCardData }) {
  return (
    <div className="group overflow-hidden rounded-[1.25rem] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised">
      <ScreenDeck
        screens={game.deckScreens}
        href={`/games/${game.gameId}`}
        alt={game.title}
      />

      {/* 标题行（点击跳详情） */}
      <Link href={`/games/${game.gameId}`} className="block p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate text-sm font-semibold text-label-primary">{game.title}</h3>
          {game.genre && (
            <span className="shrink-0 rounded bg-brand/15 px-1.5 py-0.5 text-[11px] text-brand">
              {game.genre}
            </span>
          )}
        </div>
        {game.coverage && (
          <div className="mt-2 flex gap-3 text-xs text-label-tertiary">
            <span>{game.coverage.screens} 屏</span>
            <span>{game.coverage.flows} 流程</span>
            <span>{game.coverage.elements} 元素标注</span>
          </div>
        )}
        {game.capturedAt && (
          <div className="mt-1 text-[11px] text-label-tertiary/70">采集于 {game.capturedAt}</div>
        )}
      </Link>
    </div>
  );
}
