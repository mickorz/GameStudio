import Link from "next/link";
import { notFound } from "next/navigation";
import FlowGraph from "@/components/FlowGraph";
import { getGame, listFlows, listScreens, listExplorations } from "@/lib/queries";
import type { LayoutEdgeInput } from "@/lib/layout";

export const dynamic = "force-dynamic";

// 流程图视图页（P1 T10，清单 B6）：exploration 交互图可视化
export default async function FlowsPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = getGame(gameId);
  if (!game) notFound();

  const flows = listFlows(gameId);
  const screens = listScreens(gameId);
  const explorations = listExplorations(gameId);

  const screenNameById = Object.fromEntries(screens.map((s) => [s.screen_id, s.name]));
  const edges: LayoutEdgeInput[] = explorations
    .filter((e) => e.screen && e.result)
    .map((e) => ({ from: e.screen!, to: e.result!, label: e.element ?? undefined, status: e.status ?? undefined }));

  const flowData = flows.map((f) => ({
    flowId: f.flow_id,
    name: f.name,
    status: f.status,
    screens: safeParse(f.screens_json),
  }));

  return (
    <div className="container-page py-8">
      <div className="mb-4 flex items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        <span>/</span>
        <Link href={`/games/${gameId}`} className="hover:text-label-secondary">
          {game.title}
        </Link>
        <span>/</span>
        <span>流程图</span>
      </div>

      <h1 className="text-xl font-bold text-label-primary md:text-2xl">{game.title} · 流程图</h1>
      <p className="mt-1 text-xs text-label-tertiary">
        节点为实机采集到的屏幕，边为探索验证过的交互路径（exploration.json）
      </p>

      <div className="mt-6">
        {flowData.length > 0 ? (
          <FlowGraph flows={flowData} screenNameById={screenNameById} edges={edges} baseHref={`/games/${gameId}`} />
        ) : (
          <p className="py-12 text-center text-sm text-label-tertiary">该资料包没有流程数据。</p>
        )}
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
