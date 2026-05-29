import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": {
        //backend url here
        target: "https://investing-agent-prototype.onrender.com",
        changeOrigin: true,
        secure: false,
      },
      "/data_lake": {
        //fastapi url here
        target: "https://investing-agent-prototype.onrender.com",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
