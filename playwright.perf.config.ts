import { defineConfig, devices } from "@playwright/test";

// Performance measurements (REQ-053, REQ-054) against the built Ramifold (npm run build) with fake-claude
// (TechSpec 4.1 "Testordner und CI-Gate", N-03). Not part of the CI gate: only `npm run test:perf` loads this file;
// the owner checks the limits at the end locally. One worker, so that measurements do not compete for the CPU.
export default defineConfig({
  testDir: "test/perf",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    viewport: { width: 1280, height: 800 },
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: { chromiumSandbox: true } },
    },
  ],
});
