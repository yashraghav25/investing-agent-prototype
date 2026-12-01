import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Local development proxy: forwards API calls to the local Node server.
// (Production uses VITE_API_URL pointing at the Render backend.)
const devBackend = process.env.DEV_BACKEND_URL || "http://localhost:5000";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": { target: devBackend, changeOrigin: true },
      "/data_lake": { target: devBackend, changeOrigin: true },
    },
  },
});
