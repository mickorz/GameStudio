"use client";

// 单屏页客户端包装（P10-Final 后简化）：统一设计工作台上线后，人工标注编辑已迁移至
// /games/{gameId}/design 设计工作台；本页仅保留截图与采集元素的浏览视图。
import ScreenOverlay from "@/components/ScreenOverlay";
import type { ScreenElement } from "@/lib/types";

export default function ScreenDetailClient({
  gameId,
  imageUrl,
  alt,
  elements,
}: {
  gameId: string;
  imageUrl: string;
  alt: string;
  elements: ScreenElement[];
}) {
  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-center gap-3 text-[11px] text-label-tertiary">
        <span>浏览截图与采集元素</span>
        {/* 方案 A：设计工作台必须真实页面导航（a 而非 Link 客户端路由） */}
        <a href={`/games/${gameId}/design`} className="text-brand transition-colors hover:text-brand-bright">
          标注与设计请前往设计工作台 →
        </a>
      </div>
      <div className="mx-auto max-w-md">
        <ScreenOverlay imageUrl={imageUrl} alt={alt} elements={elements} />
      </div>
    </div>
  );
}
