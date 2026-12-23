import { fileURLToPath } from "node:url";
import { defineConfig, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";

// Served at /app/ on the existing Vercel site (spec §5).
export default defineConfig({
  plugins: [react()],
  base: "/app/",
  server: {
    fs: {
      allow: [
        searchForWorkspaceRoot(process.cwd()),
        fileURLToPath(new URL("../landing/assets/svg/cart.svg", import.meta.url)),
      ],
    },
  },
});
