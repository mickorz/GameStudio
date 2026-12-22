<script setup lang="ts">
// B1 最小 POC：OpenPencil SDK 真实画布渲染
// SceneGraph + createEditor + provideEditor + useCanvas + 创建矩形/圆形
import { reactive, ref, onMounted } from "vue";
import { SceneGraph } from "@open-pencil/scene-graph";
import { createEditor, createDefaultEditorState } from "@open-pencil/core";
import { provideEditor } from "@open-pencil/vue";
import { useCanvas } from "@open-pencil/vue/canvas/surface";

const canvasRef = ref<HTMLCanvasElement | null>(null);
const status = ref("初始化中…");
const error = ref("");
const initialized = ref(false);
const editorRef = ref<ReturnType<typeof createEditor> | null>(null);

// useCanvas 需在 provideEditor 之后调用；canvasRef 绑定到模板 canvas 元素
const editor = useEditor();

useCanvas(canvasRef, editor, {
  onReady: () => {
    status.value = "CanvasKit WASM 渲染就绪";
    // 5. 创建矩形和圆形（Figma Plugin API 兼容）
    try {
      const page = editor.currentPage;
      const rect = figma.createRectangle();
      rect.name = "POC Rectangle";
      rect.x = 100;
      rect.y = 100;
      rect.width = 200;
      rect.height = 120;
      rect.fills = [{ type: "SOLID", color: { r: 0.2, g: 0.6, b: 1 } }];
      page.appendChild(rect);

      const circle = figma.createEllipse();
      circle.name = "POC Circle";
      circle.x = 360;
      circle.y = 100;
      circle.width = 150;
      circle.height = 150;
      circle.fills = [{ type: "SOLID", color: { r: 1, g: 0.7, b: 0.3 } }];
      page.appendChild(circle);

      initialized.value = true;
      status.value = "OpenPencil 编辑器已初始化，矩形 + 圆形已创建";
    } catch (e) {
      error.value = (e as Error).message;
    }
  },
});

onMounted(async () => {
  try {
    // 1. SceneGraph 创建文档结构
    const graph = new SceneGraph();
    const page = graph.getPages()[0];
    if (!page) throw new Error("Expected an initial page");

    // 2. createEditor（reactive state 供 Vue 控件观察）
    const editorState = reactive(createDefaultEditorState(page.id));
    const editorInstance = createEditor({ graph, state: editorState });

    // 3. provideEditor 注入 Vue 子树
    provideEditor(editorInstance);
    editorRef.value = editorInstance;

    status.value = "编辑器已创建，等待 CanvasKit…";
  } catch (e) {
    error.value = (e as Error).message;
    status.value = "初始化失败";
  }
});
</script>

<template>
  <div class="poc-root">
    <div class="status-bar">
      <span :class="error ? 'error' : 'ok'">{{ error || status }}</span>
    </div>
    <div class="canvas-wrap">
      <canvas ref="canvasRef" class="size-full" />
    </div>
    <div class="info">
      <p>矩形: {{ initialized ? "✓" : "…" }} · 圆形: {{ initialized ? "✓" : "…" }}</p>
      <p>OpenPencil SDK v0.18.0 · CanvasKit WASM</p>
    </div>
  </div>
</template>

<style scoped>
.poc-root {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #1a1a1a;
  color: #e0e0e0;
  font-family: system-ui, sans-serif;
}
.status-bar {
  padding: 8px 16px;
  font-size: 12px;
}
.ok { color: #4caf50; }
.error { color: #f44336; }
.canvas-wrap {
  flex: 1;
  min-height: 0;
  border: 1px solid #333;
  margin: 8px;
  border-radius: 8px;
}
canvas {
  width: 100%;
  height: 100%;
}
.info {
  padding: 8px 16px;
  font-size: 11px;
  color: #888;
}
</style>
