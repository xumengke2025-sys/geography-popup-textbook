import { defineConfig } from "vitest/config";
export default defineConfig({
  base: "./",
  assetsInclude: ["**/*.hdr"],
  // Generated reviews and source backups are not application modules. Watching
  // them reloads the book during native input checks and wastes watcher work.
  server: {
    fs: { allow: ['.', '../atlas/shared', '../geography-popup-textbook-main/node_modules'] },
    watch: { ignored: [
      "**/work/**", "**/output/**", "**/archive/**", "**/release/**",
      "**/research/**", "**/test-results/**", "**/.playwright-cli/**",
    ] },
  },
  test: { include: ["tests/*.test.ts"] },
  build: { chunkSizeWarningLimit: 650 },
});
