// Purpose: Vite configuration for the React frontend.
// Connects to: index.html (entry), src/main.jsx (app), Vitest (tests in this same file).
// Dev server is pinned to port 5173 (strictPort) as required by the project spec.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
    include: ['src/**/*.{test,spec}.{js,jsx}'],
  },
});
