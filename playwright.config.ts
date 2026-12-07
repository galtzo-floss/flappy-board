import { defineConfig, devices } from "@playwright/test";

// The only Node API used here; avoids pulling in @types/node.
declare const process: { env: Record<string, string | undefined> };

// Visual regression tests against the built demo site.
// Update baselines with: npm run test:visual -- --update-snapshots
export default defineConfig({
  testDir: "tests",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  expect: {
    toHaveScreenshot: { animations: "disabled", maxDiffPixelRatio: 0.01 },
  },
  use: { baseURL: "http://localhost:4173/" },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 900 },
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 375, height: 800 },
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "npm run demo:build && npx vite preview -c vite.demo.config.ts",
    url: "http://localhost:4173/",
    reuseExistingServer: !process.env.CI,
  },
});
