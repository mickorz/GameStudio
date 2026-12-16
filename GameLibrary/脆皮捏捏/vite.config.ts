import { defineConfig } from 'vite';

// 默认端口 5170，避免和其他项目冲突
export default defineConfig({
  server: {
    port: 5170,
    host: true
  },
  build: {
    target: 'es2020'
  }
});
