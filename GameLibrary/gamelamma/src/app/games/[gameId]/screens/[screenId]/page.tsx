import Link from "next/link";
import { notFound } from "next/navigation";
import { getScreenWithElements } from "@/lib/queries";

export const dynamic = "force-dynamic";

// P0 基础版：截图 + 元素表格；P1（T9）在此页升级为截图元素标注叠层
export default async function ScreenDetail({
  params,
}: {
  params: Promise<{ gameId: string; screenId: string }>;
}) {
  const { gameId, screenId } = await params;
  const data = getScreenWithElements(gameId, screenId);
  if (!data) notFound();
  const { screen, elements } = data;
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
            覆盖于 <Link className="text-brand hover:underline" href={`/games/${gameId}/screens/${screen.overlay_of}`}>{screen.overlay_of}</Link>
          </span>
        )}
      </div>

      {/* 截图（P1 叠层挂载点） */}
      <div className="mt-5 overflow-hidden rounded-lg border border-divider bg-ink-soft">
        {screen.image_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={screen.image_path} alt={screen.name} className="w-full" />
        ) : (
          <div className="flex aspect-[16/10] items-center justify-center text-sm text-label-tertiary">
            截图缺失（ingest 已 WARN 记录）
          </div>
        )}
      </div>

      {/* 元素标注表 */}
      {elements.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-label-secondary">元素标注</h2>
          <div className="overflow-x-auto rounded-lg border border-divider">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-soft text-label-tertiary">
                <tr>
                  <th className="px-3 py-2 font-normal">编号</th>
                  <th className="px-3 py-2 font-normal">类型</th>
                  <th className="px-3 py-2 font-normal">名称</th>
                  <th className="px-3 py-2 font-normal">位置</th>
                  <th className="px-3 py-2 font-normal">bounds</th>
                  <th className="px-3 py-2 font-normal">颜色</th>
                  <th className="px-3 py-2 font-normal">来源</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {elements.map((el) => (
                  <tr key={el.id} className="align-top text-label-secondary">
                    <td className="px-3 py-2 font-mono text-[10px] text-label-tertiary">{el.id}</td>
                    <td className="px-3 py-2">{el.type ?? "-"}</td>
                    <td className="max-w-[280px] px-3 py-2 text-label-primary">{el.name ?? "-"}</td>
                    <td className="px-3 py-2">{el.position ?? "-"}</td>
                    <td className="px-3 py-2 font-mono text-[10px] text-label-tertiary">
                      {el.bounds
                        ? `${el.bounds.x},${el.bounds.y} ${el.bounds.width}×${el.bounds.height}`
                        : "-"}
                    </td>
                    <td className="px-3 py-2">
                      {colorChips(el.style)}
                    </td>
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

// style 里的颜色渲染为色块（textColor / backgroundColor / 任意 hex 值）
function colorChips(style?: Record<string, unknown>) {
  if (!style) return "-";
  const hexes = Object.values(style)
    .filter((v): v is string => typeof v === "string" && /^#[0-9a-fA-F]{3,8}$/.test(v));
  if (hexes.length === 0) return "-";
  return (
    <span className="flex flex-wrap gap-1">
      {hexes.slice(0, 4).map((hex) => (
        <span key={hex} className="inline-flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm border border-divider" style={{ backgroundColor: hex }} />
          <span className="font-mono text-[10px]">{hex}</span>
        </span>
      ))}
    </span>
  );
}
