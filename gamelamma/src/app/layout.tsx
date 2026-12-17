import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "GameLamma - 游戏设计研究库",
  description: "game-research 采集资料包的结构化展示站：逐屏拆解游戏设计",
};

const NAV_ITEMS = [
  { href: "/", label: "游戏库" },
  { href: "/screens", label: "界面" },
  { href: "/flows", label: "流程" },
  { href: "/elements", label: "设计模式" },
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-40 border-b border-sep bg-ink/95 backdrop-blur">
          <div className="mx-auto grid h-[62px] w-full max-w-[1440px] grid-cols-[auto_1fr_auto] items-center gap-3 px-5 sm:px-8 lg:flex lg:h-20 lg:gap-1.5">
            <Link href="/" className="flex items-center gap-2">
              <span className="inline-grid h-7 w-7 place-items-center rounded-[8px] bg-brand text-[13px] font-bold text-brand-ink">
                G
              </span>
              <span className="text-lg font-bold tracking-[-0.01em] text-brand transition-colors ease-spring hover:text-brand-bright">
                GameLamma
              </span>
            </Link>
            <nav className="hidden items-center lg:flex lg:flex-1 lg:justify-center lg:gap-1">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="whitespace-nowrap rounded-md px-[clamp(9px,1.12vw,16px)] py-2.5 text-[clamp(13.5px,1.15vw,16px)] font-medium tracking-[-0.01em] text-label-primary transition-colors duration-[250ms] ease-spring hover:text-brand"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              {/* 搜索（P2 T13 接通；胶囊样式对齐 appllama） */}
              <form action="/search" className="flex">
                <button
                  type="submit"
                  className="flex h-10 w-[210px] cursor-text items-center gap-2 rounded-full border border-sep bg-field px-4 text-[13.5px] text-label-tertiary transition-colors hover:border-sep-strong"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                  </svg>
                  搜索
                  <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="1.6" fill="currentColor" stroke="none"/><path d="m5 17 4-4 3 3 4-5 3 4" strokeLinejoin="round"/></svg>
                  <span className="rounded border border-sep px-1.5 font-mono text-[10px] text-label-tertiary">/</span>
                </button>
              </form>
              {/* 米色 CTA（对齐 appllama Get started；真实动作=GitHub 仓库） */}
              <a
                href="https://github.com/mickorz/GameStudio"
                target="_blank"
                rel="noreferrer"
                className="hidden h-10 items-center whitespace-nowrap rounded-full bg-brand px-4 text-[13.5px] font-semibold text-brand-ink transition-colors duration-300 ease-spring hover:bg-brand-bright sm:inline-flex"
              >
                GitHub 仓库
              </a>
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-sep py-6">
          <div className="container-page text-xs leading-relaxed text-label-tertiary">
            <p>
              GameLamma —— game-research 采集资料包的结构化展示（内部工具）。
            </p>
            <p className="mt-1">
              资料包含他人游戏的截图与设计分析，仅限内部竞品研究与设计模式学习，不得对外发布或商用。
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
