import Link from "next/link";
import { notFound } from "next/navigation";
import ScreenDetailClient from "@/components/ScreenDetailClient";
import { getScreenWithElements, getScreenAnnotations } from "@/lib/queries";

export const dynamic = "force-dynamic";

// P1 T9：截图元素标注叠层（客户端岛屿 ScreenOverlay）；
// 无 bounds 的元素保留表格兜底展示
export default async function ScreenDetail({
  params,
}: {
  params: Promise<{ gameId: string; screenId: string }>;
}) {
  const { gameId, screenId } = await params;
  const data = getScreenWithElements(gameId, screenId);
  if (!data) notFound();
  const { screen, elements } = data;
  const initialAnnotations = getScreenAnnotations(gameId, screen.screen_id);
  const flows = safeParseArray(screen.flows_json);

  return (
    <div className="container-page py-8">
      {/* 面包屑 */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-label-tertiary">
        <Link href="/" className="hover:text-label-secondary">
          游戏库
        </Link>
        <span>/</span>
        <Link href={`/games/${gameId}`} className="hover:text-label-secondary">
          {gameId}
        </Link>
        <span>/</span>
        <span className="font-mono">{screen.screen_id}</span>
      </div>

      <h1 className="text-xl font-bold text-label-primary md:text-2xl">{screen.name}</h1>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-label-tertiary">
        {screen.type && <span className="rounded bg-brand/15 px-1.5 py-0.5 text-brand">{screen.type}</span>}
        {flows.map((f) => (
          <span key={f} className="rounded bg-ink-soft px-1.5 py-0.5">
            {f}
          </span>
        ))}
        <span>{elements.length} 个元素标注</span>
        {screen.overlay_of && (
          <span>
            覆盖于{" "}
            <Link className="text-brand hover:underline" href={`/games/${gameId}/screens/${screen.overlay_of}`}>
              {screen.overlay_of}
            </Link>
          </span>
        )}
      </div>

      {/* 标注叠层（P1 T9） */}
      <div className="mt-5">
        {screen.image_path ? (
          <div className="mx-auto max-w-md"><ScreenDetailClient
          gameId={gameId}
          screenId={screen.screen_id}
          imageUrl={screen.image_path}
          alt={screen.name}
          elements={elements}
          initialAnnotations={initialAnnotations}
        /></div>
        ) : (
          <div className="flex aspect-[16/10] items-center justify-center rounded-[1.25rem] border border-sep bg-ink-soft text-sm text-label-tertiary">
            截图缺失（ingest 已 WARN 记录）
          </div>
        )}
      </div>

      {/* 无 bounds 元素兜底表 */}
      {elements.some((e) => !e.bounds) && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">
            未定位元素（无 bounds，不出现在叠层）
          </h2>
          <div className="overflow-x-auto rounded-[1.25rem] border border-sep">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-soft text-label-tertiary">
                <tr>
                  <th className="px-3 py-2 font-normal">编号</th>
                  <th className="px-3 py-2 font-normal">类型</th>
                  <th className="px-3 py-2 font-normal">名称</th>
                  <th className="px-3 py-2 font-normal">来源</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sep">
                {elements
                  .filter((e) => !e.bounds)
                  .map((el) => (
                    <tr key={el.id} className="text-label-secondary">
                      <td className="px-3 py-2 font-mono text-[10px] text-label-tertiary">{el.id}</td>
                      <td className="px-3 py-2">{el.type ?? "-"}</td>
                      <td className="px-3 py-2 text-label-primary">{el.name ?? "-"}</td>
                      <td className="px-3 py-2 text-label-tertiary">{el.source ?? "-"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function safeParseArray(json: string | null): string[] {
  try {
    return JSON.parse(json ?? "[]") as string[];
  } catch {
    return [];
  }
}
