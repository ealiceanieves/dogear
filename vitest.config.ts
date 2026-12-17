import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    passWithNoTests: true,
    exclude: ['**/node_modules/**', '**/.output/**', '**/.wxt/**', '**/e2e/**'],
  },
});
