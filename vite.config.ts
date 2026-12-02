import { defineConfig } from 'vite';

// GitHub Pages serves the site from /fuelcell-dc-atlas/
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/fuelcell-dc-atlas/' : '/',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
  },
});
