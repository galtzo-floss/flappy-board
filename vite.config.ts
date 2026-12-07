import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [svelte()],
  // Resolve Svelte's client build so tests can mount components.
  resolve: { conditions: ["browser"] },
  test: {
    environment: "jsdom",
    // Load real CSS so theme tests can read it.
    css: true,
    include: ["src/**/*.test.ts"],
  },
});
