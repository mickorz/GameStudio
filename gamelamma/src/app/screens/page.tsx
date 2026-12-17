import Link from "next/link";
import { listAllScreens, listGames } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "界面 - GameLamma" };

// 全站界面流（P2 T12a，清单 C1）：所有资料包 screens 扁平聚合
export default async function ScreensPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string }>;
}) {
  const { game: gameFilter } = await searchParams;
  const games = listGames();
  const screens = listAllScreens(gameFilter);

  return (
    <div className="container-page py-8">
      <h1 className="text-xl font-bold text-label-primary md:text-2xl">全站界面流</h1>
      <p className="mt-1 text-xs text-label-tertiary">
        共 {screens.length} 屏 · 来自 {new Set(screens.map((s) => s.game_id)).size} 个游戏资料包
      </p>

      {/* 游戏筛选 */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        <Link
          href="/screens"
          className={`rounded-full px-3 py-1 text-xs transition-colors ${
            !gameFilter
              ? "bg-label-primary text-ink shadow-filter-active"
              : "bg-ink-soft text-label-secondary hover:text-label-primary"
          }`}
        >
          全部
        </Link>
        {games.map((g) => (
          <Link
            key={g.gameId}
            href={`/screens?game=${encodeURIComponent(g.gameId)}`}
            className={`rounded-full px-3 py-1 text-xs transition-colors ${
              gameFilter === g.gameId
                ? "bg-label-primary text-ink shadow-filter-active"
                : "bg-ink-soft text-label-secondary hover:text-label-primary"
            }`}
          >
            {g.title}
          </Link>
        ))}
      </div>

      {/* 界面卡片网格 */}
      <div className="mt-6 grid grid-cols-1 gap-y-8 min-[560px]:grid-cols-2 min-[560px]:gap-x-4 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12">
        {screens.map((s) => (
          <Link
            key={`${s.game_id}-${s.screen_id}`}
            href={`/games/${s.game_id}/screens/${s.screen_id}`}
            className="group block overflow-hidden rounded-[1.25rem] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
          >
            <div className="aspect-[9/19.5] overflow-hidden bg-ink">
              {s.image_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={s.image_path}
                  alt={s.name}
                  className="h-full w-full object-cover object-top transition-transform group-hover:scale-[1.02]"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-label-tertiary">
                  截图缺失
                </div>
              )}
            </div>
            <div className="p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-semibold text-label-primary">{s.name}</span>
                {s.type && (
                  <span className="shrink-0 rounded bg-brand/15 px-1.5 py-0.5 text-[11px] text-brand">
                    {s.type}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-label-tertiary">
                <span className="truncate">{s.game_title}</span>
                <span className="ml-auto shrink-0">{s.element_count} 元素</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
