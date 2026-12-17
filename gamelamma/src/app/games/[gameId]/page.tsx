import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import TagNav from "@/components/TagNav";
import { getGame, listScreens, listFlows, listExplorations, screenElementCounts, hasDesignDoc } from "@/lib/queries";
import type { GameCoverage } from "@/lib/types";

export const dynamic = "force-dynamic";

// 详情页（AppHero 票根卡 v2，对齐 appllama monopoly-go 实测版式）：
// 上区：icon 大图 + rankChip + 大写标题 + 口号副标题 + 4 缩略图
// 撕线打孔分隔（两半圆缺口）
// 票根区（stub）：三大指标超大数字三列 + 右侧元数据竖栏（Captured/Tool/Interaction/Source）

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

  const cover = screens.find((s) => s.image_path);
  const thumbs = screens.filter((s) => s.image_path).slice(0, 4);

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

  // 屏归组：每屏只归入其 flows 列表中第一个存在于 flows 表的 flow（防跨组重复）
  const flowIds = new Set(flows.map((f) => f.flow_id));
  const primaryFlowOf = (s: (typeof screens)[number]) => {
    try {
      const list = (JSON.parse(s.flows_json ?? "[]") as string[]).filter((id) => flowIds.has(id));
      return list[0] ?? null;
    } catch {
      return null;
    }
  };
  const grouped = new Map<string, typeof screens>();
  const ungrouped: typeof screens = [];
  for (const s of screens) {
    const pf = primaryFlowOf(s);
    if (activeFlow !== "all") {
      // 筛选模式：只显示被选 flow 的屏
      try {
        if ((JSON.parse(s.flows_json ?? "[]") as string[]).includes(activeFlow)) {
          const key = activeFlow;
          if (!grouped.has(key)) grouped.set(key, []);
          grouped.get(key)!.push(s);
        }
      } catch {
        /* ignore */
      }
      continue;
    }
    if (pf) {
      if (!grouped.has(pf)) grouped.set(pf, []);
      grouped.get(pf)!.push(s);
    } else {
      ungrouped.push(s);
    }
  }

  // 三大核心指标（票根区超大数字）
  const heroStats = [
    { label: "Screens", value: String(coverage?.screens ?? screens.length), sub: "界面" },
    { label: "Elements", value: String(coverage?.elements ?? 0), sub: "元素标注" },
    { label: "Coverage", value: coveragePct != null ? `${coveragePct}%` : "-", sub: `${coverage?.explored ?? 0} explored` },
  ];
  // 右侧元数据竖栏（对齐 appllama PRICE/SHIPPED/UPDATED/PUBLISHER 形态）
  const metaCol = [
    { label: "Captured", value: game.captured_at ?? "-" },
    { label: "Tool", value: game.tool ?? "-" },
    { label: "Interaction", value: game.interaction_mode ?? "-" },
    { label: "No.", value: game.game_id },
  ];

  return (
    <div className="container-page py-8">
      {/* 面包屑（带返回箭头） */}
      <div className="mb-4 flex items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-label-secondary">
          <span aria-hidden>←</span> 游戏库
        </Link>
        {game.genre && <span>/</span>}
        {game.genre && <span>{game.genre}</span>}
      </div>

      {/* ===== AppHero 票根卡 v3：左内容列 + 右票根栏（垂直撕线全高 + 上下打孔嵌卡边） ===== */}
      <section className="ticket-hero">
        <div className="ticket-ring" aria-hidden />
        <div className="relative grid md:grid-cols-[minmax(0,1fr)_230px]">
          {/* 左列：上区 + 三大指标 */}
          <div className="min-w-0 p-6 sm:p-8 md:border-r md:border-dashed md:border-sep-strong/40 md:p-9">
            <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
              {/* icon 大图 */}
              <div className="h-[92px] w-[92px] shrink-0 overflow-hidden rounded-[24%] border border-sep bg-ink shadow-[0_10px_24px_rgb(0_0_0/35%)]">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover.image_path} alt={game.title} className="h-full w-full object-cover" />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                {/* 徽章并入标题块（icon 右侧） */}
                <div className="flex flex-wrap items-center gap-2">
                  {game.genre && <span className="rank-chip">{game.genre}</span>}
                  {coveragePct != null && <span className="rank-chip">{coveragePct}% explored</span>}
                  <span className="rank-chip">{coverage?.flows ?? flows.length} flows</span>
                </div>
                <h1 className="mt-3 text-[34px] font-bold uppercase leading-[1.02] tracking-[0.01em] text-label-primary md:text-[40px]">
                  {game.title}
                </h1>
                <p className="mt-1.5 text-[15px] text-label-secondary">
                  {game.genre ?? "解压玩具集"} · 实机交互采集
                </p>
              </div>

              {/* 缩略图行（标题区右端 4 占位） */}
              <div className="flex gap-2">
                {thumbs.map((t) => (
                  <Link
                    key={t.screen_id}
                    href={`/games/${gameId}/screens/${t.screen_id}`}
                    className="h-[72px] w-[40px] overflow-hidden rounded-lg border border-sep bg-ink"
                    title={t.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.image_path} alt={t.name} className="h-full w-full object-cover object-top" loading="lazy" />
                  </Link>
                ))}
              </div>
            </div>

            {/* 上区与指标区细实线分隔（对齐 appllama） */}
            <div className="mt-7 grid grid-cols-3 divide-x divide-sep border-t border-sep pt-6">
              {heroStats.map((s) => (
                <div key={s.label} className="px-5 first:pl-0">
                  <div className="gate-label">{s.label}</div>
                  <div className="gate-numeral mt-2 text-[44px] font-medium md:text-[56px]">{s.value}</div>
                  <div className="mt-1.5 text-[11px] text-label-tertiary">{s.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 右票根栏：垂直虚线贯穿全高 + 上下打孔嵌卡边 + 竖排水印 */}
          <div className="relative border-t border-dashed border-sep-strong/40 p-6 md:border-l md:border-t-0 md:p-7">
            <span className="ticket-notch" style={{ top: -14, left: -14, transform: "none" }} aria-hidden />
            <span className="ticket-notch" style={{ bottom: -14, left: -14, transform: "none" }} aria-hidden />
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs md:mt-6 md:grid-cols-1">
              {metaCol.map((m) => (
                <div key={m.label} className="min-w-0">
                  <div className="gate-label">{m.label}</div>
                  <div className="mt-0.5 truncate text-label-secondary" title={m.value}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
            <div
              className="pointer-events-none absolute bottom-6 right-2 hidden text-[10px] font-semibold uppercase tracking-[0.3em] text-label-tertiary/50 md:block"
              style={{ writingMode: "vertical-rl" }}
              aria-hidden
            >
              gamelamma
            </div>
          </div>
        </div>
      </section>

      {/* 入口行（设计规范 / 流程图 / unexplored 摘要） */}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        {designExists && (
          <Link href={`/games/${gameId}/design`} className="inline-flex items-center gap-1.5 text-brand hover:underline">
            设计规范（调色板 / 排版 / 设计模式）
          </Link>
        )}
        {flows.length > 0 && (
          <Link href={`/games/${gameId}/flows`} className="inline-flex items-center gap-1.5 text-brand hover:underline">
            流程图（交互路径可视化）
          </Link>
        )}
        {unexplored.length > 0 && (
          <span className="text-label-tertiary" title={unexplored.map((u: { entry: string; reason?: string }) => `${u.entry}：${u.reason ?? ""}`).join("\n")}>
            ⚠ 未探索入口 {unexplored.length} 项（hover 查看详情）
          </span>
        )}
      </div>

      {/* flow 标签导航 */}
      <div className="mt-8">
        <TagNav
          tags={tags}
          activeId={activeFlow}
          hrefFor={(t) => (t.id === "all" ? `/games/${gameId}` : `/games/${gameId}?flow=${t.id}`)}
        />
      </div>

      {/* 资产流：flow 分组横滑轨道（每屏只归入主 flow，防重复） */}
      {[...grouped.entries()].map(([flowId, list]) => {
        const f = flows.find((x) => x.flow_id === flowId);
        if (!list.length) return null;
        return (
          <section key={flowId} className="mt-8">
            <h2 className="mb-3 flex items-center gap-3 text-sm font-semibold text-label-secondary">
              {f?.name ?? flowId}
              <span className="text-xs font-normal text-label-tertiary">
                {list.length} 屏 · {f?.status === "verified" ? "已验证" : f?.status ?? ""}
              </span>
            </h2>
            <div className="rail-none flex gap-4 overflow-x-auto pb-2">
              {list.map((s) => (
                <Link
                  key={s.screen_id}
                  href={`/games/${gameId}/screens/${s.screen_id}`}
                  className="group w-[148px] shrink-0 overflow-hidden rounded-[18px] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
                >
                  <div className="aspect-[9/19.5] overflow-hidden bg-ink">
                    {s.image_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.image_path}
                        alt={s.name}
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-label-tertiary">截图缺失</div>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="truncate text-[13.5px] font-semibold text-label-primary">{s.name}</div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-label-tertiary">
                      <span className="font-mono">{s.screen_id}</span>
                      <span>{elementCounts.get(s.screen_id) ?? 0} 元素</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      {/* 未分组屏 */}
      {activeFlow === "all" && ungrouped.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">未分组</h2>
          <div className="grid grid-cols-1 gap-y-8 min-[560px]:grid-cols-2 min-[560px]:gap-x-4 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12">
            {ungrouped.map((s) => (
              <Link
                key={s.screen_id}
                href={`/games/${gameId}/screens/${s.screen_id}`}
                className="group block overflow-hidden rounded-[18px] border border-sep bg-ink-soft shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
              >
                <div className="aspect-[9/19.5] overflow-hidden bg-ink">
                  {s.image_path && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.image_path} alt={s.name} className="h-full w-full object-cover object-top" loading="lazy" />
                  )}
                </div>
                <div className="p-3 text-[13.5px] font-semibold text-label-primary">{s.name}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 交互探索记录（默认折叠，开发者向内容不占版面） */}
      {explorations.length > 0 && (
        <section className="mt-10">
          <details className="group rounded-[1.25rem] border border-sep bg-ink-soft">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-label-secondary [&::-webkit-details-marker]:hidden">
              交互探索记录（{explorations.length} 条）
              <span className="ml-2 text-xs font-normal text-label-tertiary group-open:hidden">点开查看日志</span>
              <Link
                href={`/games/${gameId}/flows`}
                className="ml-3 text-xs font-normal text-brand hover:underline"
              >
                流程图视图 →
              </Link>
            </summary>
            <div className="overflow-x-auto border-t border-sep px-1 py-1">
              <table className="w-full text-left text-xs">
                <thead className="text-label-tertiary">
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
          </details>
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
