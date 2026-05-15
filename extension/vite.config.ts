import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "chrome114",
    rollupOptions: {
      input: {
        popup:    "popup.html",
        panel:    "panel.html",
        options:  "options.html",
        embedded: "embedded.html",
        "service-worker": "src/background/service-worker.ts",
        "content/index":    "src/content/index.ts",
        "content/autofill": "src/content/autofill.ts",
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === "service-worker") return "background/service-worker.js";
          if (chunk.name === "content/index")    return "content/index.js";
          if (chunk.name === "content/autofill") return "content/autofill.js";
          return "assets/[name]-[hash].js";
        },
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash].[ext]",
        manualChunks: (id) => {
          if (id.includes("service-worker")) return undefined;
          if (id.includes("content/index"))    return undefined;
          if (id.includes("content/autofill")) return undefined;
        },
      },
    },
  },
});
