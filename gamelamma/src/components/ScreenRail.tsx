"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// 详情页屏幕 rail + 灯箱（完全复刻 appllama screen preview）：
// rail 卡点击 → 全屏灯箱：左影院（大图 + flow 名/总数 + Save to board/Close + Prev/Next + 底部缩略图轨道）
// 右信息侧栏（app 头 + App screen 标题 + chips + 动态信息块：Colors/Fonts/UI Elements/Elements + 底部 Download/Copy options 操作条）
// Esc / 遮罩 / ← → 键盘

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

// localStorage 收藏（boards 最小实现：收藏屏 id 集合）
const BOARD_KEY = "gamelamma.board.v1";

function readBoard(): string[] {
  try {
    return JSON.parse(localStorage.getItem(BOARD_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function writeBoard(ids: string[]) {
  localStorage.setItem(BOARD_KEY, JSON.stringify(ids));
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
  const [saved, setSaved] = useState(false);
  const [copiedTip, setCopiedTip] = useState<string | null>(null);

  const flow = flows[pos.flowIdx];
  const screen = flow?.screens[pos.screenIdx];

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

  // 打开时读取收藏态
  useEffect(() => {
    if (open && screen) setSaved(readBoard().includes(screen.screenId));
  }, [open, screen]);

  function toggleSave() {
    if (!screen) return;
    const ids = readBoard();
    const has = ids.includes(screen.screenId);
    const next = has ? ids.filter((i) => i !== screen.screenId) : [...ids, screen.screenId];
    writeBoard(next);
    setSaved(!has);
  }

  function copy(text: string, tip: string) {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopiedTip(tip);
        setTimeout(() => setCopiedTip(null), 1600);
      },
      () => {},
    );
  }

  function downloadImage() {
    if (!screen?.imagePath) return;
    const a = document.createElement("a");
    a.href = screen.imagePath;
    a.download = `${screen.screenId}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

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

  // 动态信息块数据（当前屏）

  return (
    <>
      {/* rail 轨道 */}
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
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {/* ===== 全屏灯箱（screen preview，完全复刻 appllama） ===== */}
      {open && flow && screen && (
        <div className="fixed inset-0 z-[95] flex" role="dialog" aria-modal="true" aria-label={`${gameTitle} screen preview`}>
          <div className="absolute inset-0 bg-black/80" onClick={() => setOpen(false)} />
          <div className="relative m-4 flex min-w-0 flex-1 overflow-hidden rounded-3xl border border-sep bg-ink-soft shadow-[0_24px_80px_rgb(0_0_0/60%)]">
            {/* 左：影院查看器（theater 主题） */}
            <div className="relative flex min-w-0 flex-1 flex-col bg-[#0a0a0a]">
              <div className="relative flex min-h-0 flex-1 items-center justify-center p-6 pb-2 sm:p-8 sm:pb-2">
                {/* 右上：Save to board + Close */}
                <div className="absolute right-5 top-5 z-10 flex items-center gap-2">
                  <button
                    onClick={toggleSave}
                    aria-label="Save to board"
                    title={saved ? "从收藏移除" : "保存到收藏"}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[15px] backdrop-blur transition-colors ${
                      saved ? "border-brand bg-brand text-brand-ink" : "border-sep bg-field text-label-secondary hover:text-label-primary"
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M6 4h12v17l-6-4.5L6 21V4z" strokeLinejoin="round"/></svg>
                  </button>
                  <button
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sep bg-field text-label-secondary backdrop-blur hover:text-label-primary"
                  >
                    ✕
                  </button>
                </div>

                {/* 大图 */}
                <div className="relative flex max-h-[72vh] items-center justify-center">
                  {screen.videoPath ? (
                    <video src={`${screen.videoPath}#t=0.1`} className="max-h-[72vh] w-auto max-w-full" autoPlay loop muted playsInline controls ref={(el) => { if (el) { el.muted = true; el.play().catch(() => {}); } }} />
                  ) : screen.imagePath ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={screen.imagePath} alt={screen.name} className="max-h-[72vh] w-auto max-w-full object-contain" />
                  ) : (
                    <div className="flex h-[50vh] w-[60vw] items-center justify-center text-sm text-label-tertiary">截图缺失</div>
                  )}
                </div>

                {/* 底部中央 flow 名 / 总数（弱字） */}
                <span className="absolute bottom-2.5 left-1/2 z-10 flex h-8 max-w-[76vw] -translate-x-1/2 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-white/40">
                  <span className="truncate">{flow.name}</span>
                  <span className="mx-1">/</span>
                  <span>{flows.length}</span>
                </span>

                {/* 左右切屏 */}
                <button onClick={prev} aria-label="Previous screen" className="absolute left-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-sep bg-field/80 text-label-secondary backdrop-blur hover:text-label-primary">
                  ‹
                </button>
                <button onClick={next} aria-label="Next screen" className="absolute right-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-sep bg-field/80 text-label-secondary backdrop-blur hover:text-label-primary">
                  ›
                </button>
              </div>

              {/* 底部缩略图轨道 */}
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
              <div className="min-h-0 flex-1 overflow-y-auto p-7 pb-32">
                {/* app 头 */}
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 overflow-hidden rounded-2xl border border-sep bg-ink">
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

                <p className="mt-6 text-[24px] font-semibold leading-snug tracking-[-0.015em] text-label-primary">App screen</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rank-chip">{screen.name}</span>
                  {screen.type && <span className="rank-chip">{screen.type}</span>}
                  <span className="rank-chip">{flow.name}</span>
                </div>
                <div className="my-5 h-px bg-sep" />

                {/* 动态信息块（顺序对齐 appllama：Colors → Type → Elements → Flow） */}
                {screen.colors.length > 0 && (
                  <div>
                    <p className="mb-2.5 text-[13px] font-semibold text-label-primary">Colors</p>
                    <div className="flex flex-wrap gap-2">
                      {screen.colors.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => copy(hex, hex)}
                          title={`点击复制 ${hex}`}
                          className="rank-chip inline-flex items-center gap-1.5 hover:border-brand"
                        >
                          <span className="inline-block h-3 w-3 rounded-sm border border-white/20" style={{ backgroundColor: hex }} />
                          <span className="font-mono text-[10px]">{hex}</span>
                          {copiedTip === hex && <span className="text-[10px] text-brand">已复制</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <p className="mb-2.5 text-[13px] font-semibold text-label-primary">Type</p>
                  <div className="flex flex-wrap gap-2">
                    <span className="rank-chip">{screen.type ?? "other"}</span>
                  </div>
                </div>
                  <div>
                    <p className="mb-2.5 text-[13px] font-semibold text-label-primary">Elements</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="rank-chip">{screen.elementCount} 个标注</span>
                      <Link href={`/games/${gameId}/screens/${screen.screenId}`} className="rank-chip hover:border-brand hover:text-brand">
                        元素叠层 →
                      </Link>
                    </div>
                  </div>
                  <div>
                    <p className="mb-2.5 text-[13px] font-semibold text-label-primary">Flow</p>
                    <div className="text-label-secondary">
                      {flow.name} · {pos.screenIdx + 1}/{flow.screens.length}
                      {flow.status === "verified" && <span className="ml-1.5 text-brand">已验证</span>}
                    </div>
                  </div>
                </div>

              {/* 底部操作条（Download / Copy options，渐变悬浮） */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink-soft to-transparent" />
                <div className="pointer-events-auto relative flex gap-2 px-7 pb-7 pt-4">
                  <button
                    onClick={downloadImage}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-label-primary text-[13px] font-semibold text-ink transition-colors hover:bg-white"
                  >
                    下载截图
                  </button>
                  <button
                    onClick={() => copy(`${location.origin}/games/${gameId}/screens/${screen.screenId}`, "copied-link")}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sep bg-field text-label-secondary transition-colors hover:text-label-primary"
                  >
                    aria-label={copiedTip === "copied-link" ? "已复制" : "复制链接"}
                    title="复制链接"
                    {copiedTip === "copied-link" ? <span className="text-[10px] text-brand">✓</span> : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" strokeLinecap="round"/></svg>}
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}
