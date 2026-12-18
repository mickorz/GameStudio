"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// 详情页屏幕 rail + 灯箱（复刻 appllama screen preview 交互）：
// rail 卡点击 → 全屏灯箱（左影院大图 + flow 序号 + Prev/Next + 底部缩略图轨道；右信息侧栏）
// Esc / 遮罩关闭；← → 键切屏

export interface RailScreen {
  screenId: string;
  name: string;
  type: string | null;
  imagePath: string;
  elementCount: number;
}

export interface RailFlow {
  flowId: string;
  name: string;
  screens: RailScreen[];
  status: string | null;
}

export default function ScreenRail({
  flows,
  gameTitle,
  gameId,
}: {
  flows: RailFlow[];
  gameTitle: string;
  gameId: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ flowIdx: 0, screenIdx: 0 });

  const flow = flows[pos.flowIdx];
  const screen = flow?.screens[pos.screenIdx];

  // 键盘：Esc 关 / ← → 切
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function next() {
    setPos((p) => {
      const f = flows[p.flowIdx];
      if (!f) return p;
      if (p.screenIdx < f.screens.length - 1) return { ...p, screenIdx: p.screenIdx + 1 };
      if (p.flowIdx < flows.length - 1) return { flowIdx: p.flowIdx + 1, screenIdx: 0 };
      return p;
    });
  }
  function prev() {
    setPos((p) => {
      const f = flows[p.flowIdx];
      if (!f) return p;
      if (p.screenIdx > 0) return { ...p, screenIdx: p.screenIdx - 1 };
      if (p.flowIdx > 0) {
        const pf = flows[p.flowIdx - 1];
        return { flowIdx: p.flowIdx - 1, screenIdx: pf.screens.length - 1 };
      }
      return p;
    });
  }

  return (
    <>
      {/* rail 轨道（每 flow 一条，卡点击开灯箱） */}
      {flows.map((f, fi) => {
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
              {f.screens.map((s, si) => (
                <button
                  key={s.screenId}
                  onClick={() => {
                    setPos({ flowIdx: fi, screenIdx: si });
                    setOpen(true);
                  }}
                  className="group w-[148px] shrink-0 overflow-hidden rounded-[18px] border border-sep bg-ink-soft shadow-catalog-card text-left transition-all duration-200 ease-spring hover:-translate-y-0.5 hover:border-sep-strong"
                >
                  <div className="aspect-[9/19.5] overflow-hidden bg-ink">
                    {s.imagePath ? (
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
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {/* ===== 全屏灯箱（screen preview） ===== */}
      {open && flow && screen && (
        <div className="fixed inset-0 z-[95] flex" role="dialog" aria-modal="true" aria-label={`${gameTitle} screen preview`}>
          <div className="absolute inset-0 bg-black/80" onClick={() => setOpen(false)} />
          <div className="relative m-4 flex min-w-0 flex-1 overflow-hidden rounded-3xl border border-sep bg-ink-soft shadow-[0_24px_80px_rgb(0_0_0/60%)]">
            {/* 左：影院查看器 */}
            <div className="relative flex min-w-0 flex-1 flex-col bg-[#0a0a0a]">
              <div className="relative flex min-h-0 flex-1 items-center justify-center p-6 pb-2 sm:p-8 sm:pb-2">
                {/* 右上控制 */}
                <div className="absolute right-5 top-5 z-10 flex items-center gap-2">
                  <Link
                    href={`/games/${gameId}/screens/${screen.screenId}`}
                    className="flex h-10 items-center whitespace-nowrap rounded-full border border-sep bg-field px-3 text-[11.5px] text-label-secondary hover:text-label-primary"
                    title="查看元素标注叠层"
                  >
                    元素叠层
                  </Link>
                  <button
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sep bg-field text-label-secondary hover:text-label-primary"
                  >
                    ✕
                  </button>
                </div>

                {/* 大图 */}
                <div className="relative flex max-h-[72vh] items-center justify-center">
                  {screen.imagePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={screen.imagePath} alt={screen.name} className="max-h-[72vh] w-auto max-w-full object-contain" />
                  ) : (
                    <div className="flex h-[50vh] w-[60vw] items-center justify-center text-sm text-label-tertiary">截图缺失</div>
                  )}
                </div>

                {/* 底部中央 flow 序号（弱字） */}
                <span className="absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-white/40">
                  <span className="truncate">{flow.name}</span>
                  <span className="mx-1">/</span>
                  <span>{flows.length}</span>
                </span>

                {/* 左右切屏 */}
                <button
                  onClick={prev}
                  aria-label="Previous screen"
                  className="absolute left-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-sep bg-field/80 text-label-secondary backdrop-blur hover:text-label-primary"
                >
                  ‹
                </button>
                <button
                  onClick={next}
                  aria-label="Next screen"
                  className="absolute right-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-sep bg-field/80 text-label-secondary backdrop-blur hover:text-label-primary"
                >
                  ›
                </button>
              </div>

              {/* 底部缩略图轨道（点跳） */}
              <div className="mx-auto flex w-full max-w-[860px] overflow-x-auto px-6 pb-5 pt-3 scrollbar-none">
                <div className="mx-auto flex gap-2">
                  {flow.screens.map((s, i) => (
                    <button
                      key={s.screenId}
                      onClick={() => setPos({ flowIdx: pos.flowIdx, screenIdx: i })}
                      aria-label={`Screen ${i + 1}`}
                      title={s.name}
                      className={`h-20 w-[38px] shrink-0 overflow-hidden rounded-md border transition-all duration-200 ${
                        i === pos.screenIdx ? "border-brand opacity-100" : "border-sep opacity-50 hover:opacity-90"
                      }`}
                    >
                      {s.imagePath && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.imagePath} alt="" className="h-full w-full object-cover object-top" loading="lazy" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 右：信息侧栏 */}
            <aside className="relative hidden w-[360px] shrink-0 flex-col border-l border-sep bg-ink-soft lg:flex">
              <div className="min-h-0 flex-1 overflow-y-auto p-7">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 overflow-hidden rounded-xl border border-sep bg-ink">
                    {screen.imagePath && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={screen.imagePath} alt="" className="h-full w-full object-cover object-top" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-label-primary">{gameTitle}</div>
                    <div className="text-[11px] text-label-tertiary">game-research 采集包</div>
                  </div>
                </div>

                <p className="mt-6 text-[24px] font-semibold leading-snug tracking-[-0.015em] text-label-primary">
                  App screen
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rank-chip">{screen.name}</span>
                  {screen.type && <span className="rank-chip">{screen.type}</span>}
                  {flow.name && <span className="rank-chip">{flow.name}</span>}
                </div>
                <div className="my-5 h-px bg-sep" />

                <div className="flex flex-col gap-6 text-xs">
                  <div>
                    <div className="gate-label mb-1">Screen ID</div>
                    <div className="font-mono text-label-secondary">{screen.screenId}</div>
                  </div>
                  <div>
                    <div className="gate-label mb-1">Elements</div>
                    <div className="text-label-secondary">{screen.elementCount} 个元素标注</div>
                  </div>
                  <div>
                    <div className="gate-label mb-1">Flow position</div>
                    <div className="text-label-secondary">
                      {pos.screenIdx + 1} / {flow.screens.length} · {flow.status === "verified" ? "已验证" : flow.status ?? ""}
                    </div>
                  </div>
                  <div>
                    <div className="gate-label mb-1">Detail view</div>
                    <Link
                      href={`/games/${gameId}/screens/${screen.screenId}`}
                      className="text-brand hover:underline"
                    >
                      打开元素标注叠层 →
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}
