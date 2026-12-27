import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The Express API to forward to. Override with API_PROXY_TARGET, e.g. when running a
// second API on another port for testing.
const API = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward API calls and uploaded photos to the Express server. The browser only ever
    // talks to :5173, so the auth cookie is same-origin and no CORS setup is needed.
    proxy: {
      '/api': API,
      '/uploads': API,
    },
  },
});
