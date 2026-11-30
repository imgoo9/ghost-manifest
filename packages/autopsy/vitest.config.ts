import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: [
      'src/__tests__/unit/**/*.test.ts',
      'src/__tests__/specimens/**/*.test.ts',
      'src/__tests__/properties/**/*.test.ts'
    ],
    exclude: [
      'node_modules',
      'dist'
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/__tests__/**',
        'src/**/*.d.ts'
      ]
    }
  }
});
