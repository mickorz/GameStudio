import Link from "next/link";
import { search } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "搜索 - GameLamma" };

// 全站搜索（P2 T13）：游戏 / 屏幕 / 元素三组 LIKE
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const result = query ? search(query) : null;
  const total = result
    ? result.games.length + result.screens.length + result.elements.length
    : 0;

  return (
    <div className="container-page py-8">
      <h1 className="text-xl font-bold text-label-primary md:text-2xl">搜索</h1>

      {/* 搜索框（GET 表单，无客户端 JS） */}
      <form action="/search" className="mt-4 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="搜游戏名 / 类型 / 屏幕名 / 元素名"
          autoFocus
          className="w-full max-w-md rounded-[10px] border border-sep bg-field px-4 py-2.5 text-sm text-label-primary placeholder:text-label-tertiary/60 focus:border-brand/50 focus:outline-none"
        />
        <button type="submit" className="btn-accent h-auto rounded-[10px] px-6 py-2.5 text-sm">
          搜索
        </button>
      </form>

      {!query ? (
        <p className="mt-10 text-sm text-label-tertiary">
          输入关键词搜索游戏、屏幕或元素标注（支持中文与编号，如 SCR-001）。
        </p>
      ) : total === 0 ? (
        <p className="mt-10 text-sm text-label-tertiary">
          没有与「<span className="text-label-primary">{query}</span>」匹配的内容。
        </p>
      ) : (
        <div className="mt-8 space-y-8">
          <p className="text-xs text-label-tertiary">
            「<span className="text-label-primary">{query}</span>」共 {total} 条结果
          </p>

          {/* 游戏 */}
          {result!.games.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-label-secondary">游戏</h2>
              <div className="space-y-1.5">
                {result!.games.map((g) => (
                  <Link
                    key={g.game_id}
                    href={`/games/${g.game_id}`}
                    className="block rounded-lg border border-sep bg-ink-soft px-4 py-2.5 text-sm text-label-primary transition-colors hover:border-sep-strong hover:bg-surface-raised"
                  >
                    {g.title}
                    {g.genre && <span className="ml-2 text-xs text-label-tertiary">{g.genre}</span>}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 屏幕 */}
          {result!.screens.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-label-secondary">屏幕</h2>
              <div className="space-y-1.5">
                {result!.screens.map((s) => (
                  <Link
                    key={`${s.game_id}-${s.screen_id}`}
                    href={`/games/${s.game_id}/screens/${s.screen_id}`}
                    className="flex items-center gap-2 rounded-lg border border-sep bg-ink-soft px-4 py-2.5 text-sm text-label-primary transition-colors hover:border-sep-strong hover:bg-surface-raised"
                  >
                    <span className="font-mono text-[10px] text-label-tertiary">{s.screen_id}</span>
                    {s.name}
                    <span className="ml-auto text-xs text-label-tertiary">{s.game_title}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 元素 */}
          {result!.elements.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-label-secondary">元素标注</h2>
              <div className="space-y-1.5">
                {result!.elements.map((e) => (
                  <Link
                    key={`${e.game_id}-${e.screen_id}-${e.element_id}`}
                    href={`/games/${e.game_id}/screens/${e.screen_id}`}
                    className="flex items-center gap-2 rounded-lg border border-sep bg-ink-soft px-4 py-2.5 text-sm text-label-primary transition-colors hover:border-sep-strong hover:bg-surface-raised"
                  >
                    <span className="font-mono text-[10px] text-label-tertiary">{e.element_id}</span>
                    <span className="truncate">{e.name ?? "-"}</span>
                    <span className="ml-auto shrink-0 text-xs text-label-tertiary">{e.game_title}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
