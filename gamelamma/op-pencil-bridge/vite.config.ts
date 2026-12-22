import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 9301,
    strictPort: true,
    // 允许 GameLamma (9300) iframe 嵌入
    headers: {
      "Content-Security-Policy": "frame-ancestors http://localhost:9300 http://localhost:4300",
    },
  },
});
