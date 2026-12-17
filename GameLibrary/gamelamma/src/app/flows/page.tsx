import Link from "next/link";
import { listAllFlows } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "流程 - GameLamma" };

// 全站流程索引（P2 T12b，清单 C2 的落地形态）
// 说明：appllama 的跨游戏同名流程对比依赖标准化 flow slug；本站流程名为自由中文文本，
// 暂无标准 slug，故按「全站流程索引 + 跳转」实现，跨游戏对比待采集 skill 支持 slug 后再补
export default async function FlowsPage() {
  const flows = listAllFlows();

  return (
    <div className="container-page py-8">
      <h1 className="text-xl font-bold text-label-primary md:text-2xl">全站流程索引</h1>
      <p className="mt-1 text-xs text-label-tertiary">
        共 {flows.length} 条实机验证过的交互流程 · 点击卡片查看流程图
      </p>

      <div className="mt-6 grid grid-cols-1 gap-y-8 min-[560px]:grid-cols-2 min-[560px]:gap-x-4 sm:gap-x-5 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12">
        {flows.map((f) => {
          const screens = safeParse(f.screens_json);
          return (
            <Link
              key={`${f.game_id}-${f.flow_id}`}
              href={`/games/${f.game_id}/flows`}
              className="group block rounded-[1.25rem] border border-sep bg-ink-soft p-4 shadow-catalog-card transition-colors duration-200 ease-spring hover:border-sep-strong hover:bg-surface-raised"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="truncate text-sm font-semibold text-label-primary">{f.name}</h2>
                {f.status === "verified" && (
                  <span className="shrink-0 rounded bg-brand/15 px-1.5 py-0.5 text-[11px] text-brand">
                    已验证
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-label-tertiary">
                <span>{f.game_title}</span>
                {f.flow_type && (
                  <span
                    className="rounded bg-field px-1.5 py-0.5 font-mono text-[10px] text-label-secondary"
                    title="M2 标准分类：跨游戏 Flow 聚合按 flowType 查询"
                  >
                    {f.flow_type}
                  </span>
                )}
              </div>
              {/* 屏序列链 */}
              <div className="mt-3 flex flex-wrap items-center gap-1 text-[10px] font-mono text-label-secondary">
                {screens.map((sid, i) => (
                  <span key={sid} className="inline-flex items-center gap-1">
                    {i > 0 && <span className="text-label-tertiary">→</span>}
                    <span className="rounded bg-field px-1.5 py-0.5">{sid}</span>
                  </span>
                ))}
                {screens.length === 0 && <span className="text-label-tertiary">无屏序列</span>}
              </div>
              <div className="mt-2 text-[11px] text-label-tertiary">
                {f.entry && `入口 ${f.entry} · `}
                {screens.length} 屏
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function safeParse(json: string | null): string[] {
  try {
    return JSON.parse(json ?? "[]") as string[];
  } catch {
    return [];
  }
}
