import { defineConfig } from 'vitest/config';
import { release } from './scripts/lib/release';

export default defineConfig({
  // Relative base so the static build can be dropped in any sub-folder.
  base: './',
  plugins: [release()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4175, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: { environment: 'node', /** Those that go over the whole map take a while on a busy machine. */ testTimeout: 15000, include: ['tests/**/*.test.ts'] },
});
