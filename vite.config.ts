/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` makes ONE self-contained dist/index.html (fonts, code and styles inlined),
// so the demo opens by double-click, works offline and can be copied to any laptop.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
  },
  server: { port: 5180 },
  preview: { port: 5181 },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/domain/**/*.ts', 'src/store/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/domain/**/index.ts'],
      reporter: ['text-summary', 'text'],
    },
  },
});
