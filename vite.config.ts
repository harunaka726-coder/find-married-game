import { resolve } from "node:path";
import { defineConfig } from "vite";

const rootDir = import.meta.dirname;

export default defineConfig({
  // Relative base so Cloudflare Pages / subdirectory deploys and local preview both work
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, "index.html"),
        howto: resolve(rootDir, "howto.html"),
        privacy: resolve(rootDir, "privacy-policy.html"),
      },
    },
  },
});
