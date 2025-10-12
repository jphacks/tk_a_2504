import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // フロント → /api/... → ここで http://localhost:8000/... に中継
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        // /api/posts → /posts に書き換える
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});