<script setup lang="ts">
// OpenPencil Bridge 子应用（Batch B POC）
// 接收 GameLamma postMessage → 加载截图 → 转节点 → OpenPencil 渲染
// postMessage 协议：
//   GameLamma → Bridge: { type: "load-screen", imageUrl, elements, annotations }
//   Bridge → GameLamma: { type: "ready" } | { type: "selection-changed", nodeId } | { type: "error", message }

import { ref, onMounted, onUnmounted } from "vue";

const ready = ref(false);
const status = ref("等待 GameLamma 数据…");
const errorMsg = ref("");
const screenData = ref<{ imageUrl: string; alt: string; elements: unknown[] } | null>(null);

function onMessage(e: MessageEvent) {
  if (e.data?.type === "load-screen") {
    screenData.value = e.data;
    status.value = "已收到数据";
    ready.value = true;
  }
}

onMounted(() => {
  window.addEventListener("message", onMessage);
  // 通知父页面就绪
  window.parent.postMessage({ type: "bridge-ready" }, "*");
});

onUnmounted(() => {
  window.removeEventListener("message", onMessage);
});
</script>

<template>
  <div class="bridge-root">
    <template v-if="screenData">
      <div class="editor-area">
        <p>OpenPencil SDK 集成点（Batch B POC）</p>
        <p>elements: {{ screenData.elements.length }}</p>
      </div>
    </template>
    <template v-else>
      <div class="status-area">
        <p>{{ status }}</p>
        <p class="hint">等待 GameLamma 发送 load-screen 消息…</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.bridge-root {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #e0e0e0;
  font-family: system-ui, sans-serif;
}
.editor-area {
  text-align: center;
}
.status-area {
  text-align: center;
}
.hint {
  color: #888;
  font-size: 12px;
}
</style>
