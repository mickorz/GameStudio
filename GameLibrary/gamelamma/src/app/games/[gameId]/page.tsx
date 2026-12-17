import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import TagNav from "@/components/TagNav";
import { getGame, listScreens, listFlows, listExplorations, screenElementCounts, hasDesignDoc } from "@/lib/queries";
import type { GameCoverage } from "@/lib/types";

export const dynamic = "force-dynamic";

// 详情页（P2.5 复刻 appllama AppHero 票根卡形态）：
// 磨砂玻璃撕票卡（rankChip + 标题 + gate 栅栏指标）+ 票根区（unexplored/入口）
// + flow 标签导航 + 资产流横滑轨道 + game.md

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

  const screens = listScreens(gameId);
  const flows = listFlows(gameId);
  const explorations = listExplorations(gameId);

  const coverage: GameCoverage | null = game.coverage_json ? JSON.parse(game.coverage_json) : null;
  const unexplored = game.unexplored_json ? JSON.parse(game.unexplored_json) : [];
  const exploredTotal = coverage ? coverage.explored + coverage.skipped : 0;
  const coveragePct =
    exploredTotal > 0 && coverage ? Math.round((coverage.explored / exploredTotal) * 100) : null;
  const elementCounts = screenElementCounts(gameId);
  const designExists = hasDesignDoc(gameId);

  // 首屏封面（票卡头部展示）
  const cover = screens.find((s) => s.image_path);

  // flow 标签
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

  const screenCards = screens.filter((s) => {
    if (activeFlow === "all") return true;
    try {
      return (JSON.parse(s.flows_json ?? "[]") as string[]).includes(activeFlow);
    } catch {
      return false;
    }
  });

  // 指标栅栏（gate）：对齐 appllama 栅栏字段形态
  const gate: { label: string; value: string; sub?: string }[] = [
    { label: "Screens", value: String(coverage?.screens ?? screens.length), sub: "界面" },
    { label: "Flows", value: String(coverage?.flows ?? flows.length), sub: "流程" },
    { label: "Elements", value: String(coverage?.elements ?? 0), sub: "元素标注" },
    {
      label: "Coverage",
      value: coveragePct != null ? `${coveragePct}%` : "-",
      sub: `${coverage?.explored ?? 0} explored / ${coverage?.skipped ?? 0} skipped`,
    },
    { label: "Tool", value: game.tool ?? "-", sub: game.interaction_mode ?? undefined },
    { label: "Interaction", value: game.interaction_mode ?? "-", sub: "采集交互模式" },
    { label: "Captured", value: game.captured_at ?? "-", sub: "采集日期" },
    { label: "Source", value: "本地构建", sub: "game-clone standalone" },
  ];

  return (
    <div className="container-page py-8">
      {/* 面包屑 */}
      <div className="mb-4 flex items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        {game.genre && <span>/</span>}
        {game.genre && <span>{game.genre}</span>}
      </div>

      {/* ===== AppHero 票根卡（复刻 appllama 磨砂玻璃撕票卡） ===== */}
      <section className="ticket-hero">
        <div className="ticket-ring" aria-hidden />
        {/* 上区：封面缩略 + rankChip + 标题 + gate 栅栏指标 */}
        <div className="relative grid gap-6 p-6 sm:p-8 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8 md:p-9">
          {/* 封面（首屏截图，圆角内嵌） */}
          <div className="overflow-hidden rounded-[18px] border border-sep bg-ink">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover.image_path} alt={game.title} className="aspect-[16/10] w-full object-cover object-top" />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center text-xs text-label-tertiary">无截图</div>
            )}
          </div>

          <div className="min-w-0">
            {/* rankChip 行 */}
            <div className="flex flex-wrap items-center gap-2">
              {game.genre && <span className="rank-chip">{game.genre}</span>}
              <span className="rank-chip">
                {coverage?.screens ?? screens.length} screens
              </span>
              {coveragePct != null && (
                <span className="rank-chip">{coveragePct}% explored</span>
              )}
            </div>

            {/* 标题 + 副标题 */}
            <h1 className="mt-3 text-3xl font-semibold leading-[1.03] tracking-[-0.03em] text-label-primary md:text-4xl">
              {game.title}
            </h1>
            <p className="mt-1.5 text-sm text-label-tertiary">
              {game.source}
              {game.tool && <span className="ml-2">· {game.tool}</span>}
            </p>

            {/* gate 栅栏指标（对齐 appllama：2 列栅栏 + fieldLabel/numeral） */}
            <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              {gate.map((g) => (
                <div key={g.label} className="min-w-0 border-sep md:border-l md:pl-4 md:first:border-l-0 md:first:pl-0">
                  <div className="gate-label">{g.label}</div>
                  <div className="gate-numeral mt-1.5 truncate text-2xl">{g.value}</div>
                  {g.sub && <div className="mt-1 truncate text-[11px] text-label-tertiary">{g.sub}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 票根撕线区：缺口 + unexplored/入口行 */}
        <div className="ticket-perf relative mt-2 px-6 py-4 sm:px-8">
          <span className="ticket-notch ticket-notch-left" style={{ "--notch-y": "50%" } as React.CSSProperties} aria-hidden />
          <span className="ticket-notch ticket-notch-right" style={{ "--notch-y": "50%" } as React.CSSProperties} aria-hidden />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-label-tertiary">
            <span>
              <span className="gate-label mr-2">No.</span>
              <span className="font-mono text-label-secondary">{game.game_id}</span>
            </span>
            <span>
              <span className="gate-label mr-2">Publisher</span>
              <span className="text-label-secondary">game-research 采集包</span>
            </span>
            {designExists && (
              <Link href={`/games/${gameId}/design`} className="text-brand hover:underline">
                设计规范（调色板 / 排版 / 设计模式）
              </Link>
            )}
            {flows.length > 0 && (
              <Link href={`/games/${gameId}/flows`} className="text-brand hover:underline">
                流程图（交互路径可视化）
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* unexplored 提示条（清单 B8） */}
      {unexplored.length > 0 && (
        <section className="mt-6 rounded-[1.25rem] border border-critical/40 bg-critical/5 p-4">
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

      {/* flow 标签导航（清单 B3） */}
      <div className="mt-8">
        <TagNav
          tags={tags}
          activeId={activeFlow}
          hrefFor={(t) => (t.id === "all" ? `/games/${gameId}` : `/games/${gameId}?flow=${t.id}`)}
        />
      </div>

      {/* 资产流：flow 分组横滑轨道（对齐 appllama screens rail 形态） */}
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
            <div className="flex gap-3 overflow-x-auto pb-2">
              {inFlow.map((s) => (
                <Link
                  key={s.screen_id}
                  href={`/games/${gameId}/screens/${s.screen_id}`}
                  className="group w-[240px] shrink-0 overflow-hidden rounded-[1.25rem] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-ink">
                    {s.image_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.image_path}
                        alt={s.name}
                        className="h-full w-full object-cover object-top transition-transform group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-label-tertiary">截图缺失</div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <span className="truncate text-xs text-label-primary">
                      <span className="mr-1.5 font-mono text-[10px] text-label-tertiary">{s.screen_id}</span>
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

      {/* 全部/未分组屏（网格视图，筛选 All 时兜底展示未分组屏） */}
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
            <div className="grid grid-cols-1 gap-y-8 min-[560px]:grid-cols-2 min-[560px]:gap-x-4 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12">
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
                    className="group block overflow-hidden rounded-[1.25rem] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-ink">
                      {s.image_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.image_path} alt={s.name} className="h-full w-full object-cover object-top" loading="lazy" />
                      )}
                    </div>
                    <div className="p-2.5 text-xs text-label-primary">{s.name}</div>
                  </Link>
                ))}
            </div>
          </section>
        )}

      {/* 交互探索记录（表格保留，跳转入口在票卡区） */}
      {explorations.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">
            交互探索记录
            <Link href={`/games/${gameId}/flows`} className="ml-3 text-xs font-normal text-brand hover:underline">
              查看流程图 →
            </Link>
          </h2>
          <div className="overflow-hidden rounded-[1.25rem] border border-sep">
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
              <tbody className="divide-y divide-sep">
                {explorations.map((e) => (
                  <tr key={e.entry_id} className="text-label-secondary">
                    <td className="px-3 py-2 font-mono text-[10px] text-label-tertiary">{e.entry_id}</td>
                    <td className="px-3 py-2">{e.screen}</td>
                    <td className="px-3 py-2 text-label-primary">{e.element}</td>
                    <td className="px-3 py-2">
                      {e.result === e.screen ? "原地" : e.result}
                      {e.note && <span className="ml-1 text-[10px] text-label-tertiary">{e.note}</span>}
                    </td>
                    <td className="px-3 py-2">
                      <span className={e.status === "explored" ? "text-brand" : "text-label-tertiary"}>{e.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* game.md 原文 */}
      {game.doc_md && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">采集说明</h2>
          <article
            className="max-w-none text-sm leading-relaxed text-label-secondary [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-label-primary [&_li]:mt-1 [&_p]:my-2 [&_strong]:text-label-primary"
            dangerouslySetInnerHTML={{ __html: marked.parse(game.doc_md) as string }}
          />
        </section>
      )}
    </div>
  );
}
