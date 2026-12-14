import { defineConfig, devices } from "@playwright/test";

// End-to-end tests against the built Ramifold (npm run build) with fake-claude (TechSpec 6, Baseline 11).
// REQ-067 (TechSpec 5): every E2E test runs in Chromium, Firefox and WebKit at 1280 x 800, as stand-ins for the
// current major version of Chrome/Chromium, Firefox and Safari. WebKit is Safari's engine, not Safari itself
// (FIND-031); Safari and the previous major versions are checked by hand (docs/qa/browser-check-template.md).
// Chromium always with its sandbox.
export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: { chromiumSandbox: true } },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"], viewport: { width: 1280, height: 800 } },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } },
    },
  ],
});
