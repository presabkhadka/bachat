import path from 'node:path';

import { defineConfig } from 'vitest/config';

// Unit tests for pure TypeScript (domain, parser, ingestion). They run in Node with
// better-sqlite3 standing in for expo-sqlite; React Native code is not tested here.
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
