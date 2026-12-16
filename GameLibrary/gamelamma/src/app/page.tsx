import Link from "next/link";
import GameCard from "@/components/GameCard";
import { listGames, listGenres, siteStats } from "@/lib/queries";

// 数据来自 SQLite（运行时读库），禁用缓存避免读旧数据
export const dynamic = "force-dynamic";

// 排序器（清单 A4）：最近采集 / 最多界面 / 最多流程 / A→Z
const SORTS = [
  { id: "recent", label: "最近采集" },
  { id: "screens", label: "最多界面" },
  { id: "flows", label: "最多流程" },
  { id: "az", label: "A → Z" },
] as const;

type SortId = (typeof SORTS)[number]["id"];

function sortGames<T extends { title: string; coverage: { screens: number; flows: number } | null }>(
  games: T[],
  sort: SortId
): T[] {
  const by = {
    recent: () => 0, // SQL 已按 captured_at DESC 返回
    screens: (a: T, b: T) => (b.coverage?.screens ?? 0) - (a.coverage?.screens ?? 0),
    flows: (a: T, b: T) => (b.coverage?.flows ?? 0) - (a.coverage?.flows ?? 0),
    az: (a: T, b: T) => a.title.localeCompare(b.title, "zh"),
  }[sort];
  return sort === "recent" ? games : [...games].sort(by);
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; genre?: string }>;
}) {
  const { sort: sortParam, genre: genreParam } = await searchParams;
  const sort = (SORTS.find((s) => s.id === sortParam)?.id ?? "recent") as SortId;

  const allGames = listGames();
  const genres = listGenres();
  const stats = siteStats();

  // 类型筛选（清单 A3：标签条驱动）
  const games = sortGames(
    genreParam ? allGames.filter((g) => g.genre === genreParam) : allGames,
    sort
  );

  const sortHref = (id: string) => {
    const p = new URLSearchParams();
    if (id !== "recent") p.set("sort", id);
    if (genreParam) p.set("genre", genreParam);
    const q = p.toString();
    return `/${q ? `?${q}` : ""}`;
  };

  return (
    <div className="container-page py-10">
      {/* Hero（清单 A2） */}
      <section className="py-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-label-primary md:text-4xl">
          逐屏拆解，看懂每一个游戏的设计
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-label-secondary">
          game-research 采集资料包的结构化展示：界面、流程、元素标注与设计模式，全部来自实机交互采集。
        </p>
        <div className="mt-4 flex justify-center gap-6 text-sm text-label-tertiary">
          <span>
            <b className="text-label-primary">{stats.games}</b> 个游戏
          </span>
          <span>
            <b className="text-label-primary">{stats.screens}</b> 屏
          </span>
          <span>
            <b className="text-label-primary">{stats.flows}</b> 流程
          </span>
          <span>
            <b className="text-label-primary">{stats.elements}</b> 元素标注
          </span>
        </div>
      </section>

      {/* 类型标签条（清单 A3） */}
      {genres.length > 0 && (
        <section className="mb-6 flex flex-wrap justify-center gap-1.5">
          <Link
            href={`/${sort !== "recent" ? `?sort=${sort}` : ""}`}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              !genreParam
                ? "border-brand bg-brand text-brand-ink"
                : "border-divider bg-ink-soft text-label-secondary hover:text-label-primary"
            }`}
          >
            全部
          </Link>
          {genres.map((g) => (
            <Link
              key={g.genre}
              href={`/?genre=${encodeURIComponent(g.genre)}${sort !== "recent" ? `&sort=${sort}` : ""}`}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                genreParam === g.genre
                  ? "border-brand bg-brand text-brand-ink"
                  : "border-divider bg-ink-soft text-label-secondary hover:text-label-primary"
              }`}
            >
              {g.genre} <span className="opacity-70">{g.count}</span>
            </Link>
          ))}
        </section>
      )}

      {/* 排序器 + 视图状态（清单 A4） */}
      <div className="mb-4 flex items-center justify-between border-b border-divider pb-3">
        <div className="text-xs text-label-tertiary">
          共 {games.length} 个游戏{genreParam ? `（类型：${genreParam}）` : ""}
        </div>
        <div className="flex gap-1">
          {SORTS.map((s) => (
            <Link
              key={s.id}
              href={sortHref(s.id)}
              className={`rounded px-2 py-1 text-xs transition-colors ${
                sort === s.id
                  ? "bg-ink-soft text-label-primary"
                  : "text-label-tertiary hover:text-label-secondary"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      {/* 卡片网格（清单 A5/A6，grid 视图） */}
      {games.length === 0 ? (
        <div className="py-20 text-center text-sm text-label-tertiary">
          没有游戏资料包。执行 npm run ingest 导入后刷新。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((g) => (
            <GameCard key={g.gameId} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
