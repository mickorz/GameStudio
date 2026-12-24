"use client";

// P10-Final：资产流横滑轨道。点击截图直达设计工作台并定位对应画板
// （/games/{gameId}/design?screen=<screenId>，真实页面导航，方案 A）。
// 旧的全屏灯箱已随旧截图标注画布一并下线。

export interface RailScreen {
  screenId: string;
  name: string;
  type: string | null;
  imagePath: string;
  videoPath?: string | null;
  videoBg?: string | null;
  elementCount: number;
  colors: string[];
}

export interface RailFlow {
  flowId: string;
  name: string;
  screens: RailScreen[];
  status: string | null;
}

export default function ScreenRail({
  flows,
  gameId,
}: {
  flows: RailFlow[];
  /** 游戏标题仅旧灯箱使用，已随灯箱移除；gameId 用于构造工作台跳转 */
  gameTitle?: string;
  gameId: string;
}) {
  return (
    <>
      {flows.map((f) => {
        if (!f.screens.length) return null;
        return (
          <section key={f.flowId} className="mt-8">
            <h2 className="mb-3 flex items-center gap-3 text-sm font-semibold text-label-secondary">
              {f.name}
              <span className="text-xs font-normal text-label-tertiary">
                {f.screens.length} 屏 · {f.status === "verified" ? "已验证" : f.status ?? ""}
              </span>
            </h2>
            <div className="rail-none flex gap-4 overflow-x-auto pb-2">
              {f.screens.map((s) => (
                <a
                  key={s.screenId}
                  href={`/games/${gameId}/design?screen=${s.screenId}`}
                  className="group w-[148px] shrink-0 overflow-hidden rounded-[18px] border border-sep bg-ink-soft shadow-catalog-card text-left transition-all duration-200 ease-spring hover:-translate-y-0.5 hover:border-sep-strong"
                >
                  <div className="aspect-[9/19.5] overflow-hidden bg-ink" style={s.videoBg ? { backgroundColor: s.videoBg } : undefined}>
                    {s.videoPath ? (
                      <video src={`${s.videoPath}#t=0.1`} className="h-full w-full object-cover object-top" muted loop playsInline autoPlay preload="auto" />
                    ) : s.imagePath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imagePath} alt={s.name} className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-label-tertiary">缺失</div>
                    )}
                  </div>
                  <div className="p-2.5">
                    <div className="truncate text-[12px] font-semibold text-label-primary">{s.name}</div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-label-tertiary">
                      <span className="font-mono">{s.screenId}</span>
                      <span>{s.elementCount} 元素</span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
