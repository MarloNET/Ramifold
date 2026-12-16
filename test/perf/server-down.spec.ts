import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "../e2e/fixtures";
import { startRamifold } from "../helpers/ramifold-process";

// Time from the end of Ramifold in the terminal (SIGTERM) until the window shows MSG-013, without any user action
// (task #442, DER-65-01): no measurement above 1 s over 20 repetitions.
// TechSpec 2.2 "Prüfhinweise" and 4.1 "Testordner und CI-Gate" (N-03, N-30): not part of the CI gate; prints 95th
// percentile and maximum and fails above the limit (`npm run build && npm run test:perf`).
// The behavior of the state "server-down" itself is checked in test/e2e/server-down.spec.ts, without a time limit.
//
// Measurement: times are ms since epoch, taken with Date.now() in the test process right before the signal and in the
// browser on the same machine. A probe in the page takes the first animation frame after the DOM shows MSG-013 above
// the header. Every repetition has its own Ramifold and loads the window again; starting and loading are not measured.

const REPETITIONS = 20;
const LIMIT_MS = 1_000;

const test = ramifoldTest;
test.use({ scenario: "two-hundred" });
// The browser logs the end of the event stream when Ramifold ends.
test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

type ProbeWindow = { serverDownShownAt: number | null };

/** Runs in the page before the app (addInitScript); self-contained, since Playwright serializes it. */
function installProbe() {
  const probe = window as unknown as ProbeWindow;
  probe.serverDownShownAt = null;
  const observer = new MutationObserver(() => {
    const banner = document.querySelector('.server-down-banner [role="alert"]');
    if (!banner?.textContent?.includes("Ramifold is no longer running.")) return;
    observer.disconnect();
    requestAnimationFrame(() => (probe.serverDownShownAt = Date.now()));
  });
  observer.observe(document, { subtree: true, childList: true, characterData: true });
}

test("DER-65-01 MSG-013 ≤ 1 s after SIGTERM over 20 repetitions", async ({ page, project, ramifold }) => {
  test.setTimeout(10 * 60_000);
  await page.addInitScript(installProbe);

  const times: number[] = [];
  let instance = ramifold;
  try {
    for (let n = 1; n <= REPETITIONS; n++) {
      if (n > 1) instance = await startRamifold({ folder: project.dir });
      await page.goto(`${instance.url}/plans/${DEFAULT_SEED.twoHundred.planId}`);
      // The plan loads only after the event stream is connected.
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(DEFAULT_SEED.twoHundred.title);
      await expect(page.locator(".server-down-banner")).toHaveCount(0);

      const signalAt = Date.now();
      instance.kill("SIGTERM");
      const shownAt = await page.waitForFunction(() => (window as unknown as ProbeWindow).serverDownShownAt, undefined, { timeout: 30_000 });
      times.push((await shownAt.jsonValue())! - signalAt);
      await expect(page.locator(".server-down-banner").getByRole("alert")).toBeVisible();
      await instance.exited;
    }
  } finally {
    await instance.stop();
  }
  await test.info().attach("measurements.json", { body: JSON.stringify(times), contentType: "application/json" });

  const sorted = [...times].sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1]!;
  const max = sorted[sorted.length - 1]!;
  const line = `MSG-013 (SIGTERM → banner shown): n=${sorted.length}, p95=${p95} ms, max=${max} ms, limit max ${LIMIT_MS} ms`;
  console.log(line);
  test.info().annotations.push({ type: "DER-65-01", description: line });
  expect(max, `no measurement above ${LIMIT_MS} ms`).toBeLessThanOrEqual(LIMIT_MS);
});
