// Render the README images in docs/images/ from the real component.
//
//   npm run readme:images
//
// Needs Chrome or Chromium. Set CHROME to its path if it is not on PATH.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { createServer } from "vite";

const root = resolve(import.meta.dirname, "readme-images");
const out = resolve(import.meta.dirname, "../docs/images");
// Rotating shots are captured mid-flip, late enough that the left side has
// settled and the flaps sweep across the right.
const FLIP_AT_MS = { hero: 1500 + 1150 };
const SETTLE_MS = 400;

const server = await createServer({
  root,
  configFile: false,
  logLevel: "warn",
  plugins: [svelte()],
  server: { port: 0, fs: { allow: [resolve(root, "../..")] } },
});
await server.listen();
const base = server.resolvedUrls.local[0];

const profile = await mkdtemp(join(tmpdir(), "flappy-chrome-"));
const chrome = spawn(
  process.env.CHROME ?? "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--hide-scrollbars",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
const browserUrl = await new Promise((done, fail) => {
  let log = "";
  chrome.stderr.on("data", (chunk) => {
    log += chunk;
    const match = log.match(/DevTools listening on (ws:\/\/\S+)/);
    if (match) done(match[1]);
  });
  chrome.on("exit", () => fail(new Error(`Chrome exited:\n${log}`)));
});
const port = new URL(browserUrl).port;
const [page] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((done) => ws.addEventListener("open", done, { once: true }));
let nextId = 0;
const pending = new Map();
ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  const call = pending.get(message.id);
  if (!call) return;
  pending.delete(message.id);
  if (message.error) call.fail(new Error(message.error.message));
  else call.done(message.result);
});
const send = (method, params = {}) =>
  new Promise((done, fail) => {
    const id = ++nextId;
    pending.set(id, { done, fail });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send("Runtime.evaluate", { expression, returnByValue: true })).result
    .value;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
async function open(query) {
  await send("Page.navigate", { url: `${base}?${query}` });
  for (let i = 0; i < 100; i++) {
    if (await evaluate("document.body?.dataset.ready === 'true'")) return;
    await sleep(50);
  }
  throw new Error(`Timed out loading ${query}`);
}

try {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1000,
    height: 1000,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await open("shot=hero");
  const names = await evaluate("window.__shots");
  for (const name of names) {
    await open(`shot=${encodeURIComponent(name)}`);
    await evaluate("document.fonts.ready.then(() => true)");
    await sleep(FLIP_AT_MS[name] ?? SETTLE_MS);
    const rect = await evaluate(
      "(() => { const r = document.getElementById('shot').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()",
    );
    const { data } = await send("Page.captureScreenshot", {
      format: "png",
      clip: { ...rect, scale: 1 },
      captureBeyondViewport: true,
    });
    await writeFile(join(out, `${name}.png`), Buffer.from(data, "base64"));
    console.log(`docs/images/${name}.png`);
  }
} finally {
  ws.close();
  chrome.kill();
  await server.close();
  await rm(profile, { recursive: true, force: true });
}
