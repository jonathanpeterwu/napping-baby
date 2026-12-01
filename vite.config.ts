import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base ensures assets resolve cleanly on GitHub Pages subpaths (/nurture-rhythm/) and Capacitor builds
export default defineConfig({
  base: './',
  plugins: [react()]
});
