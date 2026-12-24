import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['raporty/luki2/*.test.ts'], environment: 'node' } });
