import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { webBuild } from './scripts/web-build';
export default defineConfig(({ mode }) => ({
  plugins: [react(), webBuild(mode === 'native')],
  base: './',
  test: {
    environment: 'node',
    exclude: ['node_modules/**', 'ios/**'],
    pool: 'forks',
    maxWorkers: 2,
  },
}));
