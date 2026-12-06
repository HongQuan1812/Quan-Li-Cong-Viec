/* Đóng gói backend thành dist/main.mjs để chạy bằng Node.
   Gói luôn cả @qlcv/shared (mã nguồn TypeScript), các thư viện khác trong node_modules thì để nguyên. */
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/main.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node24',
  outDir: 'dist',
  sourcemap: true,
  dts: false,
  deps: { alwaysBundle: ['@qlcv/shared'] },
});
