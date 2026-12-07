// Fail when the standalone bundle grows past its budget (gzip).
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const FILE = "dist/standalone/flappy-board.js";
const BUDGET_KB = 30;

const raw = readFileSync(FILE);
const gzip = gzipSync(raw, { level: 9 }).length;
const kb = (n) => (n / 1024).toFixed(1);
console.log(
  `${FILE}: ${kb(raw.length)} KB, ${kb(gzip)} KB gzip (budget ${BUDGET_KB} KB)`,
);
if (gzip > BUDGET_KB * 1024) {
  console.error("Standalone bundle is over budget.");
  process.exit(1);
}
