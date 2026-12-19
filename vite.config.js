/**
 * Vite configuration for Vice Horizon: 1986 Getaway.
 * Uses ES modules with relative base for clean dev and build output.
 */
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false
  }
});
