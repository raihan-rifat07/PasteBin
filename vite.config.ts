import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The React app builds to dist/, which Express serves in production.
// In dev, Vite serves the UI and proxies API/raw/download to Express.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": `${process.cwd()}/src` },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3000",
      "/raw": "http://localhost:3000",
      "/dl": "http://localhost:3000",
    },
  },
});
