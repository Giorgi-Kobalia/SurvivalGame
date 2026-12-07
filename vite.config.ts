import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "localhost",
    port: 3000,
    strictPort: false,
  },
  preview: {
    host: "localhost",
    port: 3000,
    strictPort: false,
  },
});
