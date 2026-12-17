import Link from "next/link";
import { elementTypeStats, elementFamilyStats, listElementsByType, listElementsByFamily } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "设计模式 - GameLamma" };

// 元素族浏览（P2 T12c，清单 C3）：elements 按 type 分组聚合；4.1-D 增 family/layer 视图
export default async function ElementsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; family?: string }>;
}) {
  const { type: typeFilter, family: familyFilter } = await searchParams;
  const stats = elementTypeStats();
  const familyStats = elementFamilyStats();
  // family 筛选优先，其次 type 筛选；均无时展示类型卡
  const members = familyFilter
    ? listElementsByFamily(familyFilter)
    : typeFilter
      ? listElementsByType(typeFilter)
      : null;

  return (
    <div className="container-page py-8">
      <div className="mb-4 flex items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        <span>/</span>
        <span>设计模式</span>
      </div>

      <h1 className="text-xl font-bold text-label-primary md:text-2xl">UI 元素族</h1>
      <p className="mt-1 text-xs text-label-tertiary">
        全站 {stats.reduce((a, s) => a + s.count, 0)} 个元素标注 · 按类型聚合 · 点击类型查看成员
      </p>

      {/* 组件家族聚合（M3 family，4.1-D）：跨游戏计数条 */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-label-tertiary">组件家族（跨游戏）：</span>
        {familyStats.map((f) => (
          <Link
            key={f.family}
            href={`/elements?family=${encodeURIComponent(f.family)}`}
            className={`rounded-full px-2 py-0.5 text-[11px] transition-colors ${
              familyFilter === f.family
                ? "bg-label-primary text-ink"
                : "bg-ink-soft text-label-secondary hover:text-label-primary"
            }`}
          >
            {f.family} · {f.count}
          </Link>
        ))}
      </div>

      {!typeFilter ? (
        /* 类型卡网格 */
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <Link
              key={s.type}
              href={`/elements?type=${encodeURIComponent(s.type)}`}
              className="group rounded-[1.25rem] border border-sep bg-ink-soft p-5 text-center shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
            >
              <div className="text-2xl font-semibold text-brand">{s.count}</div>
              <div className="mt-1 truncate text-sm text-label-primary">{s.type}</div>
              <div className="mt-0.5 text-[11px] text-label-tertiary">个标注</div>
            </Link>
          ))}
        </div>
      ) : (
        /* 族成员列表 */
        <>
          <div className="mt-4 flex items-center gap-2">
            <Link
              href="/elements"
              className="rounded-full bg-ink-soft px-3 py-1 text-xs text-label-secondary hover:text-label-primary"
            >
              ← 返回全部类型
            </Link>
            <span className="rounded-full bg-label-primary px-3 py-1 text-xs font-medium text-ink shadow-filter-active">
              {familyFilter ?? typeFilter}
            </span>
            <span className="text-xs text-label-tertiary">{familyFilter ? "家族" : "类型"} · {members?.length ?? 0} 个成员</span>
          </div>

          <div className="mt-4 overflow-x-auto rounded-[1.25rem] border border-sep">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-soft text-label-tertiary">
                <tr>
                  <th className="px-3 py-2 font-normal">编号</th>
                  <th className="px-3 py-2 font-normal">名称</th>
                  <th className="px-3 py-2 font-normal">所属游戏</th>
                  <th className="px-3 py-2 font-normal">所在屏</th>
                  <th className="px-3 py-2 font-normal">位置</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sep">
                {members?.map((m) => (
                  <tr key={`${m.game_id}-${m.screen_id}-${m.element_id}`} className="text-label-secondary">
                    <td className="px-3 py-2 font-mono text-[10px] text-label-tertiary">{m.element_id}</td>
                    <td className="max-w-[280px] truncate px-3 py-2 text-label-primary">{m.name ?? "-"}</td>
                    <td className="px-3 py-2">{m.game_title}</td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/games/${m.game_id}/screens/${m.screen_id}`}
                        className="text-brand hover:underline"
                      >
                        {m.screen_name}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{m.position ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
