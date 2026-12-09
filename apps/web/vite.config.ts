import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@app/shared": fileURLToPath(new URL("../../packages/shared/dist", import.meta.url)),
    },
  },
  server: { host: "0.0.0.0", port: 3000, strictPort: false },
  preview: { host: "0.0.0.0", port: 3000 },
  build: { sourcemap: false, chunkSizeWarningLimit: 1200 },
});
