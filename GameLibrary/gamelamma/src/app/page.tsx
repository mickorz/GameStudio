import Link from "next/link";
import GameCard from "@/components/GameCard";
import { listGames, listGenres, siteStats } from "@/lib/queries";

// 数据来自 SQLite（运行时读库），禁用缓存避免读旧数据
export const dynamic = "force-dynamic";

// Hero 背景漂浮卡：固定伪随机布点（首屏氛围层，复刻 appllama 漂浮截图卡），纯 SSR 零 JS
const FLOATERS = [
  { l: "4%", t: "8%", r: -14, w: 150, o: 0.4 },
  { l: "16%", t: "58%", r: 9, w: 120, o: 0.3 },
  { l: "8%", t: "78%", r: -7, w: 140, o: 0.35 },
  { l: "28%", t: "4%", r: 12, w: 110, o: 0.3 },
  { l: "70%", t: "6%", r: -11, w: 130, o: 0.35 },
  { l: "84%", t: "30%", r: 16, w: 165, o: 0.45 },
  { l: "90%", t: "64%", r: -13, w: 135, o: 0.3 },
  { l: "78%", t: "82%", r: 8, w: 120, o: 0.3 },
  { l: "58%", t: "88%", r: -9, w: 145, o: 0.28 },
  { l: "38%", t: "90%", r: 14, w: 125, o: 0.25 },
  { l: "22%", t: "30%", r: -18, w: 105, o: 0.22 },
  { l: "62%", t: "2%", r: 6, w: 100, o: 0.25 },
  { l: "2%", t: "44%", r: 18, w: 115, o: 0.26 },
  { l: "94%", t: "8%", r: -16, w: 110, o: 0.28 },
  { l: "48%", t: "92%", r: -12, w: 130, o: 0.24 },
  { l: "88%", t: "46%", r: 10, w: 118, o: 0.26 },
  { l: "12%", t: "94%", r: 11, w: 138, o: 0.24 },
  { l: "68%", t: "40%", r: -8, w: 112, o: 0.22 },
  { l: "33%", t: "72%", r: 15, w: 122, o: 0.24 },
];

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
      {/* Hero（清单 A2，对齐 appllama：超大 font-medium 紧字距标题 + 主 CTA + 统计） */}
      {/* Hero（复刻 appllama：漂浮截图背景层 + 品牌形象 + 重点色断行标题 + 双 CTA） */}
      <section className="relative -mx-5 overflow-hidden py-16 text-center sm:-mx-8 md:py-20">
        {/* 背景漂浮截图卡（SSR 静态层） */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {allGames
            .flatMap((g) => g.deckScreens.slice(0, 5).map((s) => ({ ...s, alt: g.title })))
            
            
            .map((s, i) => {
              const f = FLOATERS[i % FLOATERS.length];
              return (
                <div
                  key={s.screenId + i}
                  className="absolute overflow-hidden rounded-xl border border-white/10 bg-ink-soft shadow-catalog-card"
                  style={{
                    left: f.l,
                    top: f.t,
                    width: f.w,
                    opacity: f.o,
                    transform: `rotate(${f.r}deg)`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.imagePath} alt="" className="w-full object-cover" loading="lazy" />
                </div>
              );
            })}
          {/* 中央渐晕保证可读性 */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(13_13_13/92%)_0%,rgb(13_13_13/55%)_55%,rgb(13_13_13/20%)_100%)]" />
        </div>

        {/* 内容层 */}
        <div className="relative">
          {/* 品牌形象（对齐 appllama 吉祥物位） */}
          <div className="mx-auto mb-8 flex h-[104px] w-[104px] items-center justify-center rounded-[26px] bg-brand shadow-[0_14px_34px_rgb(240_220_200/22%)]">
            <span className="text-[44px] font-bold text-brand-ink">G</span>
          </div>

          <h1 className="mx-auto max-w-5xl text-[48px] font-medium leading-[1.12] tracking-[-0.035em] text-label-primary sm:text-[72px] lg:text-[84px]">
            逐屏拆解，
            <br className="hidden sm:block" />
            看懂<span className="text-brand">每一个游戏</span>的设计
          </h1>
          <p className="mx-auto mt-7 max-w-xl text-[15.5px] leading-relaxed text-label-secondary">
            game-research 采集资料包的结构化展示：界面、流程、元素标注与设计模式，全部来自实机交互采集。
          </p>
          <div className="mt-9 flex justify-center gap-4">
            <a href="#catalog" className="btn-accent">
              浏览游戏
            </a>
            <a href="#catalog" className="btn-glass">
              了解采集方法
            </a>
          </div>
          <div className="mt-9 flex justify-center gap-6 text-sm text-label-tertiary">
            <span>
              <b className="font-semibold text-label-primary">{stats.games}</b> 个游戏
            </span>
            <span>
              <b className="font-semibold text-label-primary">{stats.screens}</b> 屏
            </span>
            <span>
              <b className="font-semibold text-label-primary">{stats.flows}</b> 流程
            </span>
            <span>
              <b className="font-semibold text-label-primary">{stats.elements}</b> 元素标注
            </span>
          </div>
        </div>
      </section>

      {/* 类型标签条（清单 A3，激活态对齐 appllama：白底墨字 + 阴影） */}
      {genres.length > 0 && (
        <section className="mb-6 flex flex-wrap justify-center gap-1.5">
          <Link
            href={`/${sort !== "recent" ? `?sort=${sort}` : ""}`}
            className={`rounded-full px-[18px] py-2 text-[14.5px] font-medium transition-[background-color,color,box-shadow] duration-300 ease-spring ${
              !genreParam
                ? "bg-label-primary text-ink shadow-filter-active"
                : "bg-ink-soft text-label-secondary hover:text-label-primary"
            }`}
          >
            全部
          </Link>
          {genres.map((g) => (
            <Link
              key={g.genre}
              href={`/?genre=${encodeURIComponent(g.genre)}${sort !== "recent" ? `&sort=${sort}` : ""}`}
              className={`rounded-full px-[18px] py-2 text-[14.5px] font-medium transition-[background-color,color,box-shadow] duration-300 ease-spring ${
                genreParam === g.genre
                  ? "bg-label-primary text-ink shadow-filter-active"
                  : "bg-ink-soft text-label-secondary hover:text-label-primary"
              }`}
            >
              {g.genre} <span className="opacity-70">{g.count}</span>
            </Link>
          ))}
        </section>
      )}

      {/* 排序器 + 视图状态（清单 A4，激活态对齐 appllama filter） */}
      <div className="mb-4 flex items-center justify-between border-b border-sep pb-3">
        <div className="text-xs text-label-tertiary">
          共 {games.length} 个游戏{genreParam ? `（类型：${genreParam}）` : ""}
        </div>
        <div className="flex gap-1">
          {SORTS.map((s) => (
            <Link
              key={s.id}
              href={sortHref(s.id)}
              className={`rounded-full px-3 py-1.5 text-[13.5px] font-medium transition-colors duration-300 ease-spring ${
                sort === s.id
                  ? "bg-label-primary text-ink shadow-filter-active"
                  : "text-label-tertiary hover:text-label-secondary"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      {/* 卡片网格（清单 A5/A6，对齐 appllama：lg 3 列 gap-x-6 gap-y-12） */}
      {games.length === 0 ? (
        <div className="py-20 text-center text-sm text-label-tertiary">
          没有游戏资料包。执行 npm run ingest 导入后刷新。
        </div>
      ) : (
        <div id="catalog" className="grid grid-cols-1 gap-y-8 min-[560px]:grid-cols-2 min-[560px]:gap-x-4 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12">
          {games.map((g) => (
            <GameCard key={g.gameId} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
