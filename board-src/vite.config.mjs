import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2019',
    cssCodeSplit: false,
    rollupOptions: {
      input: { board: 'board.html' },
      output: {
        entryFileNames: 'board-assets/board-[hash].js',
        chunkFileNames: 'board-assets/board-[hash].js',
        assetFileNames: (info) => {
          const n = info.name || '';
          if (n.endsWith('.css')) return 'board-assets/board-[hash][extname]';
          if (n.endsWith('.woff2')) return 'board-assets/uthmanic-[hash][extname]';
          return 'board-assets/[name]-[hash][extname]';
        }
      }
    }
  }
});
