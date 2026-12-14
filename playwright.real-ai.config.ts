import { defineConfig, devices } from "@playwright/test";

// Proof with the real Claude Code (REQ-024, TechSpec 6 "echte KI", Baseline 11): only `npm run test:real-ai` loads this
// file, never the CI gate. Requires `npm run build` and a logged-in Claude Code on the PATH; costs real AI requests.
// One worker: Ramifold runs at most one AI request at a time anyway, and the runs stay readable in the protocol.
export default defineConfig({
  testDir: "test/real-ai",
  fullyParallel: false,
  workers: 1,
  timeout: 360_000,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: { chromiumSandbox: true } },
    },
  ],
});
