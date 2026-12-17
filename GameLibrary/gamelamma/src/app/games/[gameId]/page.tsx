import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import StatCard from "@/components/StatCard";
import TagNav from "@/components/TagNav";
import { getGame, listScreens, listFlows, listExplorations, screenElementCounts, hasDesignDoc } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function GameDetail({
  params,
  searchParams,
}: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ flow?: string }>;
}) {
  const { gameId } = await params;
  const { flow: flowFilter } = await searchParams;

  const game = getGame(gameId);
  if (!game) notFound();

  const designExists = hasDesignDoc(gameId);

  const screens = listScreens(gameId);
  const flows = listFlows(gameId);
  const explorations = listExplorations(gameId);

  const coverage = game.coverage_json ? JSON.parse(game.coverage_json) : null;
  const unexplored = game.unexplored_json ? JSON.parse(game.unexplored_json) : [];
  const exploredTotal = coverage ? coverage.explored + coverage.skipped : 0;
  const coveragePct =
    exploredTotal > 0 ? Math.round((coverage.explored / exploredTotal) * 100) : null;

  // flow 标签（All + 各 flow，带关联屏数）
  const screensInFlow = (flowId: string) =>
    screens.filter((s) => {
      try {
        return (JSON.parse(s.flows_json ?? "[]") as string[]).includes(flowId);
      } catch {
        return false;
      }
    }).length;
  const tags = [
    { id: "all", label: "全部", count: screens.length },
    ...flows.map((f) => ({ id: f.flow_id, label: f.name, count: screensInFlow(f.flow_id) })),
  ];
  const activeFlow = flowFilter && flows.some((f) => f.flow_id === flowFilter) ? flowFilter : "all";

  // 资产流分组：flow 关联的屏按 flow 展示，未关联的归"未分组"
  const screenCards = screens
    .filter((s) => {
      if (activeFlow === "all") return true;
      try {
        return (JSON.parse(s.flows_json ?? "[]") as string[]).includes(activeFlow);
      } catch {
        return false;
      }
    });
  // 元素计数：一次查询按屏分组
  const elementCounts = screenElementCounts(gameId);

  const flowNameOf = (flowId: string) => flows.find((f) => f.flow_id === flowId)?.name ?? flowId;

  return (
    <div className="container-page py-8">
      {/* 面包屑（清单 B1） */}
      <div className="mb-4 flex items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        {game.genre && <span>/</span>}
        {game.genre && <span>{game.genre}</span>}
      </div>

      {/* 标题区 */}
      <h1 className="text-2xl font-bold text-label-primary md:text-3xl">{game.title}</h1>
      <div className="mt-1 text-sm text-label-tertiary">
        {game.source}
        {game.tool && <span className="ml-2">· {game.tool}</span>}
      </div>

      {/* 指标卡 × 7（清单 B2：换成我们的分析维度） */}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        <StatCard label="界面" value={String(coverage?.screens ?? screens.length)} sub="screens" />
        <StatCard label="流程" value={String(coverage?.flows ?? flows.length)} sub="flows" />
        <StatCard label="元素标注" value={String(coverage?.elements ?? 0)} sub="elements" />
        <StatCard
          label="探索覆盖率"
          value={coveragePct != null ? `${coveragePct}%` : "-"}
          sub={`${coverage?.explored ?? 0} explored / ${coverage?.skipped ?? 0} skipped`}
        />
        <StatCard label="采集工具" value={game.tool ?? "-"} sub={game.interaction_mode ?? undefined} />
        <StatCard label="交互模式" value={game.interaction_mode ?? "-"} sub="interaction" />
        <StatCard label="采集日期" value={game.captured_at ?? "-"} sub="captured at" />
      </div>

      {/* 设计规范入口（有 design.md 时显示，P1 T11） */}
      {designExists && (
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href={`/games/${gameId}/design`}
            className="inline-flex items-center gap-2 rounded-lg border border-sep bg-ink-soft px-4 py-2 text-sm text-brand transition-colors hover:border-sep-strong"
          >
            查看设计规范（调色板 / 排版 / 设计模式）
          </Link>
          {flows.length > 0 && (
            <Link
              href={`/games/${gameId}/flows`}
              className="inline-flex items-center gap-2 rounded-lg border border-sep bg-ink-soft px-4 py-2 text-sm text-brand transition-colors hover:border-sep-strong"
            >
              查看流程图（交互路径可视化）
            </Link>
          )}
        </div>
      )}
      {!designExists && flows.length > 0 && (
        <div className="mt-4">
          <Link
            href={`/games/${gameId}/flows`}
            className="inline-flex items-center gap-2 rounded-lg border border-sep bg-ink-soft px-4 py-2 text-sm text-brand transition-colors hover:border-sep-strong"
          >
            查看流程图（交互路径可视化）
          </Link>
        </div>
      )}

      {/* flow 标签导航（清单 B3，筛选驱动） */}
      <div className="mt-6">
        <TagNav
          tags={tags}
          activeId={activeFlow}
          hrefFor={(t) =>
            t.id === "all" ? `/games/${gameId}` : `/games/${gameId}?flow=${t.id}`
          }
        />
      </div>

      {/* 资产流（清单 B4：按 flow 分组的截图网格） */}
      {flows.map((f) => {
        const inFlow = screenCards.filter((s) => {
          try {
            return (JSON.parse(s.flows_json ?? "[]") as string[]).includes(f.flow_id);
          } catch {
            return false;
          }
        });
        if (inFlow.length === 0) return null;
        return (
          <section key={f.flow_id} className="mt-8">
            <h2 className="mb-3 text-sm font-semibold text-label-secondary">
              {f.name}
              <span className="ml-2 text-xs font-normal text-label-tertiary">
                {inFlow.length} 屏 · {f.status === "verified" ? "已验证" : f.status}
              </span>
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {inFlow.map((s) => (
                <Link
                  key={s.screen_id}
                  href={`/games/${gameId}/screens/${s.screen_id}`}
                  className="group block overflow-hidden rounded-lg border border-divider bg-ink-soft transition-colors hover:border-brand/40"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-ink">
                    {s.image_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.image_path}
                        alt={s.name}
                        className="h-full w-full object-cover object-top"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-label-tertiary">
                        截图缺失
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <span className="truncate text-xs text-label-primary">
                      <span className="mr-1.5 font-mono text-[10px] text-label-tertiary">
                        {s.screen_id}
                      </span>
                      {s.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-label-tertiary">
                      {elementCounts.get(s.screen_id) ?? 0} 元素
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      {/* 未分组屏 */}
      {activeFlow === "all" &&
        screenCards.filter((s) => {
          try {
            return (JSON.parse(s.flows_json ?? "[]") as string[]).length === 0;
          } catch {
            return true;
          }
        }).length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-sm font-semibold text-label-secondary">未分组</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {screenCards
                .filter((s) => {
                  try {
                    return (JSON.parse(s.flows_json ?? "[]") as string[]).length === 0;
                  } catch {
                    return true;
                  }
                })
                .map((s) => (
                  <Link
                    key={s.screen_id}
                    href={`/games/${gameId}/screens/${s.screen_id}`}
                    className="block overflow-hidden rounded-lg border border-divider bg-ink-soft hover:border-brand/40"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-ink">
                      {s.image_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={s.image_path}
                          alt={s.name}
                          className="h-full w-full object-cover object-top"
                          loading="lazy"
                        />
                      )}
                    </div>
                    <div className="p-2.5 text-xs text-label-primary">{s.name}</div>
                  </Link>
                ))}
            </div>
          </section>
        )}

      {/* unexplored 提示条（清单 B8：覆盖率诚实标注） */}
      {unexplored.length > 0 && (
        <section className="mt-8 rounded-lg border border-critical/40 bg-critical/5 p-4">
          <h2 className="text-sm font-semibold text-critical">未探索入口（采集边界）</h2>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed text-label-secondary">
            {unexplored.map((u: { entry: string; reason?: string }) => (
              <li key={u.entry}>
                <span className="text-label-primary">{u.entry}</span>
                {u.reason && <span className="ml-1 text-label-tertiary">—— {u.reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 交互探索记录（exploration 交互边列表，P1 升级为流程图视图） */}
      {explorations.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">交互探索记录</h2>
          <div className="overflow-hidden rounded-lg border border-divider">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-soft text-label-tertiary">
                <tr>
                  <th className="px-3 py-2 font-normal">编号</th>
                  <th className="px-3 py-2 font-normal">起点屏</th>
                  <th className="px-3 py-2 font-normal">触发元素</th>
                  <th className="px-3 py-2 font-normal">结果</th>
                  <th className="px-3 py-2 font-normal">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {explorations.map((e) => (
                  <tr key={e.entry_id} className="text-label-secondary">
                    <td className="px-3 py-2 font-mono text-[10px] text-label-tertiary">
                      {e.entry_id}
                    </td>
                    <td className="px-3 py-2">{e.screen}</td>
                    <td className="px-3 py-2 text-label-primary">{e.element}</td>
                    <td className="px-3 py-2">
                      {e.result === e.screen ? "原地" : e.result}
                      {e.note && <span className="ml-1 text-[10px] text-label-tertiary">{e.note}</span>}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={
                          e.status === "explored" ? "text-brand" : "text-label-tertiary"
                        }
                      >
                        {e.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* game.md 原文（自有 skill 产出，可信源） */}
      {game.doc_md && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">采集说明</h2>
          <article
            className="prose-invert max-w-none text-sm leading-relaxed text-label-secondary [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-label-primary [&_li]:mt-1 [&_p]:my-2 [&_strong]:text-label-primary"
            dangerouslySetInnerHTML={{ __html: marked.parse(game.doc_md) as string }}
          />
        </section>
      )}
    </div>
  );
}
