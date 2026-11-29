import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    // 開發時(pnpm dev)把 /api 轉給本機後端;正式環境由 nginx 轉,不經過這裡。
    // 原本寫成 "/api": "/api",那不是有效的目標位址,開發模式下所有 API 都會失敗。
    proxy: {
      "/api": "http://localhost:8000",
      // AI 助手(nccu-agentic-rag 的 server.py):去掉前綴再轉,跟 nginx 的 location /assistant-api/ 一致。
      // 前綴刻意不用 /assistant —— 那是 AI 助手頁面本身的路由,重新整理頁面時會被 proxy 攔走。
      "/assistant-api": {
        target: "http://localhost:8001",
        rewrite: (path) => path.replace(/^\/assistant-api/, ""),
      },
    },
  },
})
