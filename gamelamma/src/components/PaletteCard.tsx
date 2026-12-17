"use client";

import { useState } from "react";

// 色板卡片：点击色块复制 HEX（P1 T11）
// clipboard API 仅在安全上下文（localhost / https）可用，失败降级为提示文本
export default function PaletteCard({
  purpose,
  hex,
  scenes,
}: {
  purpose: string;
  hex: string;
  scenes?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
    setTimeout(() => {
      setCopied(false);
      setFailed(false);
    }, 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={`点击复制 ${hex}`}
      className="group flex w-full items-center gap-3 rounded-lg border border-divider bg-ink-soft p-2.5 text-left transition-colors hover:border-brand/40"
    >
      <span
        className="h-10 w-10 shrink-0 rounded-md border border-divider"
        style={{ backgroundColor: hex }}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs text-label-primary">{purpose}</span>
        <span className="mt-0.5 block font-mono text-[11px] text-label-secondary">{hex}</span>
        {scenes && <span className="mt-0.5 block truncate text-[10px] text-label-tertiary">{scenes}</span>}
      </span>
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] transition-opacity ${
          copied ? "bg-brand text-brand-ink" : failed ? "bg-critical/20 text-critical" : "opacity-0 group-hover:opacity-100 text-label-tertiary bg-ink"
        }`}
      >
        {copied ? "已复制" : failed ? "复制失败" : "复制"}
      </span>
    </button>
  );
}
