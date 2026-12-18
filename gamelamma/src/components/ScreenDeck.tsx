"use client";

import { useRef, useState } from "react";
import Link from "next/link";

// 屏幕轮播卡（复刻 appllama board 卡组交互）：
// 图片区 = 该游戏的屏幕 deck，拖拽换屏（尾部橡皮筋不循环）+ 顶部 3px 进度条 +
// 底部屏名/计数徽章 + hover 左右箭头；普通单击（无拖拽位移）跳详情页。

export interface DeckScreen {
  screenId: string;
  name: string;
  imagePath: string;
  videoPath?: string | null;
  videoBg?: string | null;
}

export default function ScreenDeck({
  screens,
  href,
  alt,
}: {
  screens: DeckScreen[];
  href: string;
  alt: string;
}) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; moved: boolean; handled: boolean } | null>(null);
  const count = screens.length;
  const W = 100; // 百分比宽度/屏

  function onPointerDown(e: React.PointerEvent) {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, moved: false, handled: false };
    setDragging(true);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!start.current || start.current.handled) return;
    const delta = e.clientX - start.current.x;
    if (Math.abs(delta) > 6) start.current.moved = true;
    // 橡皮筋：首尾拖出只跟手 1/3
    const atStart = index === 0 && delta > 0;
    const atEnd = index === count - 1 && delta < 0;
    setDx(atStart || atEnd ? delta / 3 : delta);
  }
  function onPointerUp(e: React.PointerEvent) {
    if (!start.current || start.current.handled) return;
    start.current.handled = true; // 单次拖拽只处理一次，防重复触发
    const delta = e.clientX - start.current.x;
    const moved = start.current.moved;
    const dy = Math.abs(e.clientY - start.current.y);
    start.current = null;
    setDragging(false);
    setDx(0);
    if (moved && Math.abs(delta) > 48 && dy < 80) {
      // 函数式更新，避免闭包 stale index
      setIndex((i) => Math.max(0, Math.min(count - 1, i + (delta < 0 ? 1 : -1))));
    } else if (!moved) {
      // 纯点击 = 跳详情页
      window.location.href = href;
    }
  }

  if (count === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center bg-ink text-xs text-label-tertiary">
        无截图
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden bg-ink"
      role="group"
      aria-label={`${alt} 屏幕轮播`}
    >
      {/* 轨道（跟手位移 + 回弹） */}
      <div
        className={`flex h-full ${dragging ? "" : "transition-transform duration-300 ease-spring"}`}
        style={{ transform: `translateX(calc(${index * -W}% + ${dx}px))` }}
      >
        {screens.map((s, i) => (
          <div
            key={s.screenId}
            aria-label={`${i + 1} of ${count}: ${s.name}`}
            className="relative min-w-0 flex-[0_0_100%]"
            style={s.videoBg ? { backgroundColor: s.videoBg } : undefined}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.videoPath ? (
              <video
                src={`${s.videoPath}#t=0.1`}
                className="aspect-[9/19.5] w-full object-cover object-top"
                muted
                loop
                playsInline
                autoPlay
                preload="auto"
                ref={(el) => { if (el) { el.muted = true; el.play().catch(() => {}); } }}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.imagePath}
                alt={`${alt} - ${s.name}`}
                className="aspect-[9/19.5] w-full object-cover object-top select-none"
                draggable={false}
                loading={i === 0 ? "eager" : "lazy"}
              />
            )}
          </div>
        ))}
      </div>

      {/* 交互层：拖拽/点击（覆盖在图上） */}
      <div
        className={`absolute inset-0 ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        aria-hidden
      />

      {/* 顶部进度条（3px，当前屏亮） */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex gap-1">
        {screens.map((s, i) => (
          <span
            key={s.screenId}
            className={`h-[3px] min-w-0 flex-1 rounded-full transition-colors ${
              i === index ? "bg-white/90" : "bg-white/30"
            }`}
          />
        ))}
      </div>

      {/* 底部：屏名 + 计数徽章 */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 bg-gradient-to-t from-black/60 to-transparent px-3 pb-2 pt-8">
        <span className="truncate text-[13.5px] font-semibold text-white/90">
          {screens[index]?.name ?? ""}
        </span>
        <span className="shrink-0 rounded-full border border-white/[0.14] bg-white/[0.16] px-2 py-1 text-[11.5px] text-white/90">
          {index + 1}/{count}
        </span>
      </div>

      {/* 左右箭头（hover 显示） */}
      {index > 0 && (
        <button
          aria-label="Previous screen"
          onClick={(e) => {
            e.stopPropagation();
            setIndex((i) => Math.max(0, i - 1));
          }}
          className="absolute left-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white/90 backdrop-blur group-hover:flex hover:bg-black/75"
        >
          ‹
        </button>
      )}
      {index < count - 1 && (
        <button
          aria-label="Next screen"
          onClick={(e) => {
            e.stopPropagation();
            setIndex((i) => Math.min(count - 1, i + 1));
          }}
          className="absolute right-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white/90 backdrop-blur group-hover:flex hover:bg-black/75"
        >
          ›
        </button>
      )}
    </div>
  );
}
