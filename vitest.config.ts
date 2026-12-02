import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Same "@/..." paths as tsconfig, so a component imports the same way in a
    // test as it does in the app.
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '#data': fileURLToPath(new URL('./data', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Playwright owns e2e/; vitest must not try to run those.
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
