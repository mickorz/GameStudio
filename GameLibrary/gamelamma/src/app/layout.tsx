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
        <header className="sticky top-0 z-40 border-b border-divider bg-ink/95 backdrop-blur">
          <div className="container-page flex h-14 items-center gap-6">
            <Link href="/" className="text-lg font-bold tracking-tight text-brand">
              GameLamma
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 text-label-secondary transition-colors hover:bg-ink-soft hover:text-label-primary"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              {/* 搜索：P2 接入，先占位 */}
              <input
                type="search"
                placeholder="搜索（即将上线）"
                disabled
                className="w-44 rounded-md border border-divider bg-field px-3 py-1.5 text-sm text-label-tertiary placeholder:text-label-tertiary/60 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-divider py-6">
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
