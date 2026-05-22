import { defineConfig } from 'vite';

export default defineConfig({
  // Use relative paths so Electron file:// protocol works correctly
  base: './',
});
