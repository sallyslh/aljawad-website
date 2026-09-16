import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // listen on the network too, not just localhost — needed for phone testing
    // Vite refuses unrecognized Host headers by default (blocks DNS-rebinding
    // attacks) — the leading dot allows any ngrok subdomain, not just today's.
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.io'],
    // Forward API/websocket calls to the backend through this same dev
    // server, so only one port ever has to be reachable — critical for
    // ngrok's free tier (one tunnel at a time) and simpler than juggling
    // two separate origins either way.
    proxy: {
      '/auth': 'http://localhost:8020',
      '/orders': 'http://localhost:8020',
      '/requests': 'http://localhost:8020',
      '/bot': 'http://localhost:8020',
      '/health': 'http://localhost:8020',
      '/ws': { target: 'ws://localhost:8020', ws: true },
    },
  },
  build: {
    rollupOptions: {
      // Two separate pages: the customer menu app, and the staff/kitchen
      // dashboard — kept apart so customers never land on staff controls.
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        staff: path.resolve(import.meta.dirname, 'staff.html'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test-setup.js',
  },
})
