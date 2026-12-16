import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GameLamma - 游戏设计研究库",
  description: "game-research 采集资料包的结构化展示站：逐屏拆解游戏设计",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
