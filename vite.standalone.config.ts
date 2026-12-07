// Builds dist/standalone/flappy-board.js: <flappy-board> with Svelte and the
// styles bundled in, for pages without a Svelte toolchain.
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [svelte({ compilerOptions: { css: "injected" } })],
  build: {
    outDir: "dist/standalone",
    emptyOutDir: true,
    target: "es2022",
    minify: true,
    // Library builds keep whitespace by default; this file ships as-is.
    rolldownOptions: { output: { minify: true } },
    lib: {
      entry: "src/standalone/index.ts",
      formats: ["es"],
      fileName: () => "flappy-board.js",
    },
  },
});
