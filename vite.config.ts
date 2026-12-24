import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: {
    // Keep the fonts and original vector identity with the application.
    assetsInlineLimit: 180_000,
    outDir: mode === 'offline' ? 'portable' : 'dist',
    modulePreload: false,
    target: 'es2022',
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
}))
