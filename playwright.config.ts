import { defineConfig, devices } from "@playwright/test";

// End-to-end tests against the built Ramifold (npm run build) with fake-claude (TechSpec 6, Baseline 11).
// REQ-067 (TechSpec 5, issue #163): every E2E test in Chromium, Firefox and WebKit at 1280 × 800 as stand-ins for
// Chrome, Firefox and Safari (WebKit is the engine of Safari, not Safari itself; FIND-031). Chromium with its sandbox.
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
