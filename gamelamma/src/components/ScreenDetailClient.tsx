"use client";

import { useCallback, useState } from "react";
import ScreenOverlay from "@/components/ScreenOverlay";
import ScreenCanvasEditor from "@/components/ScreenCanvasEditor";
import type { CanvasEditorElement, CanvasAnnotation } from "@/components/ModeSwitchTypes";

// 单屏页客户端包装：原图模式（ScreenOverlay 浏览）/ 画布模式（ScreenCanvasEditor 编辑）切换
// 标注保存走 /api annotations PUT（单独保存，不污染采集证据）

export default function ScreenDetailClient({
  gameId,
  screenId,
  imageUrl,
  alt,
  elements,
  initialAnnotations,
}: {
  gameId: string;
  screenId: string;
  imageUrl: string;
  alt: string;
  elements: CanvasEditorElement[];
  initialAnnotations: CanvasAnnotation[];
}) {
  const [mode, setMode] = useState<"canvas" | "image">("canvas");
  const [annotations, setAnnotations] = useState<CanvasAnnotation[]>(initialAnnotations);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const onSave = useCallback(
    async (next: CanvasAnnotation[]) => {
      setSaving(true);
      try {
        const res = await fetch(`/api/games/${gameId}/screens/${screenId}/annotations`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ annotations: next }),
        });
        if (res.ok) { setAnnotations(next); setSavedAt(Date.now()); setSaveError(null); }
        else setSaveError(`保存失败（HTTP ${res.status}）`);
      } finally {
        setSaving(false);
      }
    },
    [gameId, screenId],
  );

  return (
    <div>
      <div className="mb-3 inline-flex rounded-full border border-sep p-0.5">
        {(
          [
            ["canvas", "画布模式"],
            ["image", "原图模式"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-colors ${
              mode === m ? "bg-label-primary text-ink" : "text-label-secondary hover:text-label-primary"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="ml-3 self-center text-[11px] text-label-tertiary">
          {mode === "canvas" ? "拖拽绘制标注框 · 图层列表选择 · 保存到项目" : "浏览截图与切换界面"}
        </span>
      </div>

      {/* 画布模式独占全宽；原图模式限宽居中（宽度约束放在原图模式内部） */}
      {mode === "canvas" ? (
        <div className="w-full min-w-0">
        <ScreenCanvasEditor
          imageUrl={imageUrl}
          alt={alt}
          elements={elements}
          annotations={annotations}
          onAnnotationsChange={setAnnotations}
          saving={saving}
          savedAt={savedAt}
          error={saveError}
        />
        </div>
      ) : (
        <div className="mx-auto max-w-md">
          <ScreenOverlay imageUrl={imageUrl} alt={alt} elements={elements.map(e => ({ ...e, type: e.type ?? null }))} />
        </div>
      )}
    </div>
  );
}
