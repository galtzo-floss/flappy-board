// Builds the demo site in demo/ to demo-dist/ (deployed to GitHub Pages).
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { createServer, defineConfig, type Plugin } from "vite";

/**
 * Replace <!--flappy-no-js--> in index.html with a server render of the
 * board, so the demo shows exactly what visitors get without JavaScript.
 */
function noJsBoard(): Plugin {
  return {
    name: "flappy-no-js",
    async transformIndexHtml(html) {
      const server = await createServer({
        configFile: false,
        logLevel: "error",
        plugins: [svelte()],
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "custom",
      });
      try {
        const { render } = await server.ssrLoadModule("svelte/server");
        const { FlappyBoard } = await server.ssrLoadModule("/src/lib/index.ts");
        const { groups } = await server.ssrLoadModule("/demo/data.ts");
        const { body } = render(FlappyBoard, {
          props: { groups, rowsPerPage: 3, label: "Gems, without JavaScript" },
        });
        return html.replace("<!--flappy-no-js-->", body);
      } finally {
        await server.close();
      }
    },
  };
}

export default defineConfig({
  root: "demo",
  base: "./",
  plugins: [svelte(), noJsBoard()],
  build: { outDir: "../demo-dist", emptyOutDir: true },
  preview: { port: 4173, strictPort: true },
});
