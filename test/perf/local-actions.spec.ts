import type { Locator, Page } from "@playwright/test";
import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { expect, nodeAction, ramifoldTest } from "../e2e/fixtures";

// Response times of the local actions without AI (task #161, REQ-053): 95 % of the actions ≤ 1 s and every action
// ≤ 2 s until the visible update, 100 repetitions per kind of action; export of the test plan ≤ 5 s.
// TechSpec 4.1 "Testordner und CI-Gate" (N-03) and 5 (REQ-053): not part of the CI gate; every series prints
// 95th percentile and maximum and fails above its limit, which only matters in the owner's manual run
// (`npm run build && npm run test:perf`) in the reference environment.
//
// Reference environment (Requirements v0.4 section 7): a computer with 4 CPU cores and 8 GB RAM under Ubuntu 24.04 LTS
// and under macOS (current major version); the measurement runs on both operating systems. Test plan: seed scenario
// `two-hundred`, 200 nodes in 6 levels and one chat with 200 messages at node "1 Punkt 1" (A-06).
//
// Measurement: in the browser, against the built Ramifold with fake-claude, Chromium 1280 × 800, one worker. A probe in
// the page takes the time (performance.now()) of the first pointerdown or keydown after it was armed, which is the
// triggering click or key, and the time of the first animation frame after the DOM shows the expected new state (checked on every DOM
// mutation). The difference is one measurement. Preparation between two measurements (selecting another node, opening
// a dialog, filling a field, closing a panel) is not measured.
// TechSpec 5 (REQ-053) v0.31 (task #374): additionally "Append as section" until UI-004 shows, one key step at the
// splitter until the new width (layout settings, 2.19), and the progress counter after saving a fixed plan (2.18).

const REPETITIONS = 100;
const LIMITS = { p95Ms: 1_000, maxMs: 2_000, exportMaxMs: 5_000 };

const test = ramifoldTest;
test.use({ scenario: "two-hundred" });

// Structure of scenario `two-hundred`: node k (0 … 199) is "Punkt k" (the root "200 Knoten"), its parent is node
// ⌊(k − 1) / 3⌋, and it is the ((k − 1) mod 3 + 1)-th child.
const NODE_COUNT = 200;
const parentOf = (k: number) => Math.floor((k - 1) / 3);
const numberOf = (k: number): string => (k === 0 ? "" : parentOf(k) === 0 ? `${k}` : `${numberOf(parentOf(k))}.${((k - 1) % 3) + 1}`);
const titleOf = (k: number) => (k === 0 ? DEFAULT_SEED.twoHundred.title : `Punkt ${k}`);
const headingOf = (k: number) => (k === 0 ? titleOf(0) : `${numberOf(k)} ${titleOf(k)}`);
const isDescendant = (k: number, ancestor: number): boolean => k > 0 && (parentOf(k) === ancestor || isDescendant(parentOf(k), ancestor));
const descendantsOf = (ancestor: number) => Array.from({ length: NODE_COUNT }, (_, k) => k).filter((k) => isDescendant(k, ancestor)).length;

/** One check on the DOM: some element matches `selector` (and its text), or none (`absent`), or exactly `count`. */
type Check = { selector: string; text?: string; exact?: boolean; absent?: boolean; count?: number };
type ProbeWindow = { localActionsProbe: { arm(checks: Check[]): boolean; elapsed(): { ms: number } | null } };

/** Runs in the page before the app (addInitScript); self-contained, since Playwright serializes it. */
function installProbe() {
  let checks: Check[] = [];
  let triggerAt: number | null = null;
  let doneAt: number | null = null;
  let observer: MutationObserver | null = null;
  const holds = (check: Check) => {
    const matches = [...document.querySelectorAll(check.selector)].filter((element) => {
      if (check.text === undefined) return true;
      const text = (element.textContent ?? "").trim();
      return check.exact ? text === check.text : text.includes(check.text);
    });
    if (check.absent) return matches.length === 0;
    return check.count === undefined ? matches.length > 0 : matches.length === check.count;
  };
  const allHold = () => checks.every(holds);
  const trigger = () => {
    if (observer !== null && triggerAt === null) triggerAt = performance.now();
  };
  window.addEventListener("pointerdown", trigger, true);
  window.addEventListener("keydown", trigger, true);
  (window as unknown as ProbeWindow).localActionsProbe = {
    // Returns whether the expected state already holds before the action (then the measurement would be void).
    arm(next) {
      checks = next;
      triggerAt = null;
      doneAt = null;
      observer?.disconnect();
      observer = new MutationObserver(() => {
        if (triggerAt === null || doneAt !== null || !allHold()) return;
        observer?.disconnect();
        observer = null;
        doneAt = -1;
        requestAnimationFrame(() => (doneAt = performance.now()));
      });
      observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
      return allHold();
    },
    elapsed: () => (triggerAt !== null && doneAt !== null && doneAt >= 0 ? { ms: Math.round(doneAt - triggerAt) } : null),
  };
}

const attr = (name: string, value: string) => `[${name}=${JSON.stringify(value)}]`;
const rowSelector = (name: string) => `[role="treegrid"] [role="row"]${attr("aria-label", name)}`;
const headingCheck = (text: string): Check => ({ selector: ".node-header__title", text, exact: true });

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const rowName = (k: number) => `${headingOf(k)}, No result yet`;

/** Arms the probe with the expected state, runs the trigger (a click or a key), and returns the time until the visible update. */
async function measure(page: Page, checks: Check[], trigger: Locator | (() => Promise<void>)): Promise<number> {
  const alreadyHolds = await page.evaluate((c) => (window as unknown as ProbeWindow).localActionsProbe.arm(c), checks);
  expect(alreadyHolds, `expected state before the action: ${JSON.stringify(checks)}`).toBe(false);
  await (typeof trigger === "function" ? trigger() : trigger.click());
  const result = await page.waitForFunction(() => (window as unknown as ProbeWindow).localActionsProbe.elapsed(), undefined, { timeout: 30_000 });
  return ((await result.jsonValue()) as { ms: number }).ms;
}

async function openPlan(page: Page) {
  await page.addInitScript(installProbe);
  await page.goto(`/plans/${DEFAULT_SEED.twoHundred.planId}`);
  await expect(heading(page)).toHaveText(titleOf(0));
  await expect(tree(page).getByRole("row")).toHaveCount(NODE_COUNT);
}

async function selectNode(page: Page, k: number) {
  await treeRow(page, rowName(k)).click();
  await expect(heading(page)).toHaveText(headingOf(k));
}

/** Prints 95th percentile and maximum of a series and checks them against the limits. */
function evaluate(series: string, valuesMs: number[], limits: { p95Ms?: number; maxMs: number }) {
  const sorted = [...valuesMs].sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1]!;
  const max = sorted[sorted.length - 1]!;
  const limitText = limits.p95Ms === undefined ? `limit max ${limits.maxMs} ms` : `limits p95 ${limits.p95Ms} ms, max ${limits.maxMs} ms`;
  const line = `${series}: n=${sorted.length}, p95=${p95} ms, max=${max} ms, ${limitText}`;
  console.log(line);
  test.info().annotations.push({ type: "REQ-053", description: line });
  if (limits.p95Ms !== undefined) expect.soft(p95, `${series}: 95th percentile ≤ ${limits.p95Ms} ms`).toBeLessThanOrEqual(limits.p95Ms);
  expect.soft(max, `${series}: no measurement above ${limits.maxMs} ms`).toBeLessThanOrEqual(limits.maxMs);
}

async function report(series: string, valuesMs: number[], limits: { p95Ms?: number; maxMs: number } = LIMITS) {
  expect(valuesMs).toHaveLength(REPETITIONS);
  await test.info().attach(`${series}.json`, { body: JSON.stringify(valuesMs), contentType: "application/json" });
  evaluate(series, valuesMs, limits);
}

test.beforeEach(() => test.setTimeout(10 * 60_000));

test("REQ-053 open the plan (project list → plan with 200 nodes shown)", async ({ page }) => {
  await openPlan(page);
  await page.goto("/");
  const link = page.getByRole("link", { name: titleOf(0) });
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    await expect(link).toBeVisible();
    times.push(await measure(page, [headingCheck(titleOf(0)), { selector: '[role="treegrid"] [role="row"]', count: NODE_COUNT }], link));
    await page.goBack();
  }
  await report("Open the plan", times);
});

test("REQ-053 open a node with a chat of 200 messages", async ({ page }) => {
  await openPlan(page);
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    times.push(await measure(page, [headingCheck(headingOf(1)), { selector: '[role="log"]', text: "Antwort 100" }], treeRow(page, rowName(1))));
    await selectNode(page, 0);
  }
  await report("Open a node with 200 messages", times);
});

test("REQ-053 add a node and delete it again", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 2);
  const created: number[] = [];
  const deleted: number[] = [];
  // Node 2 has three children; the new one is 2.4 and is selected after adding, its parent 2 after deleting.
  for (let n = 1; n <= REPETITIONS; n++) {
    const title = `Neu ${n}`;
    const newRow = rowSelector(`2.4 ${title}, No result yet`);
    await page.getByRole("button", { name: "Add child", exact: true }).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill(title);
    const addNode = page.getByRole("dialog").getByRole("button", { name: "Add node" });
    created.push(await measure(page, [headingCheck(`2.4 ${title}`), { selector: newRow }], addNode));
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await (await nodeAction(page, "Delete node …")).click();
    const confirm = page.getByRole("alertdialog").locator(".button--danger");
    deleted.push(await measure(page, [headingCheck(headingOf(2)), { selector: newRow, absent: true }], confirm));
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  }
  await report("Add a node", created);
  await report("Delete a node", deleted);
});

test("REQ-053 rename a node", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 2);
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    const title = `Punkt 2 (${n})`;
    await (await nodeAction(page, "Rename")).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill(title);
    const save = page.getByRole("dialog").getByRole("button", { name: "Save title" });
    times.push(await measure(page, [headingCheck(`2 ${title}`), { selector: rowSelector(`2 ${title}, No result yet`) }], save));
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await report("Rename a node", times);
});

test("REQ-053 edit the objective of a node", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 2);
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    const objective = `Auftrag Nr. ${n} geändert`;
    await (await nodeAction(page, "Edit objective")).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Objective" }).fill(objective);
    const save = page.getByRole("dialog").getByRole("button", { name: "Save objective" });
    times.push(await measure(page, [{ selector: ".objective", text: objective }], save));
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await report("Edit the objective", times);
});

test("REQ-053 move a node among its siblings (alternately down and up)", async ({ page }) => {
  await openPlan(page);
  // Node 5 is 1.2; Move down makes it 1.3, Move up 1.2 again.
  await selectNode(page, 5);
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    const down = n % 2 === 1;
    // Opening the ⋯ menu is preparation; the click on the entry is measured.
    const action = await nodeAction(page, down ? "Move down" : "Move up");
    times.push(await measure(page, [headingCheck(`${down ? "1.3" : "1.2"} ${titleOf(5)}`)], action));
  }
  await report("Move a node", times);
});

test("REQ-053 collapse and expand a node (alternately)", async ({ page }) => {
  await openPlan(page);
  // Node 1 with its whole subtree; its row is always the second row of the tree.
  const chevron = tree(page).getByRole("row").nth(1).locator(".tree-row__chevron");
  const collapsedCount = NODE_COUNT - descendantsOf(1);
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    const count = n % 2 === 1 ? collapsedCount : NODE_COUNT;
    times.push(await measure(page, [{ selector: '[role="treegrid"] [role="row"]', count }], chevron));
  }
  await report("Collapse or expand a node", times);
});

test("REQ-053 save a result", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 2);
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    const text = `Ergebnis Nr. ${n} gespeichert`;
    await page.getByRole("button", { name: "Edit result", exact: true }).click();
    await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(text);
    const save = page.getByRole("button", { name: "Save as concept" });
    times.push(await measure(page, [{ selector: ".modal--l", absent: true }, { selector: ".result-content", text }], save));
  }
  await report("Save a result", times);
});

test("REQ-053 show the context of the node with 200 messages", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 1);
  const showContext = page.getByRole("button", { name: "Show context" });
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    times.push(await measure(page, [{ selector: '.context-panel__text[data-state="default"]', text: "<ramifold-context" }], showContext));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await report("Show the context", times);
});

test("REQ-053 export the test plan (200 nodes)", async ({ page }) => {
  await openPlan(page);
  const exportButton = page.getByRole("banner").getByRole("button", { name: "Export", exact: true });
  const banner = page.getByRole("status").filter({ hasText: "Exported to" });
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    times.push(await measure(page, [{ selector: '[role="status"]', text: "Exported to" }], exportButton));
    await banner.getByRole("button", { name: "Dismiss" }).click();
    await expect(banner).toHaveCount(0);
  }
  await report("Export the test plan", times, { maxMs: LIMITS.exportMaxMs });
});

test("REQ-053 Append as section at the answer of the chat with 200 messages until UI-004 shows", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 1);
  const answer = page.getByRole("log").locator(".chat-message").filter({ hasText: "Antwort 100" });
  const dialog = page.getByRole("dialog");
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    await answer.getByRole("button", { name: "Use in result" }).click();
    const append = page.getByRole("menu", { name: "Use in result" }).getByRole("menuitem", { name: "Append as section" });
    times.push(await measure(page, [{ selector: '[role="dialog"]', text: "Started from the message of" }], append));
    // Preparation for the next one: discard the edit of this window (UI-010 "Discard the draft?").
    await dialog.getByRole("button", { name: "Discard draft" }).click();
    await page.getByRole("alertdialog", { name: "Discard the draft?" }).getByRole("button", { name: "Discard draft" }).click();
    await expect(dialog).toHaveCount(0);
  }
  await report("Append as section", times);
});

test("REQ-053 one key step at the splitter (alternately left and right)", async ({ page }) => {
  await openPlan(page);
  await selectNode(page, 1);
  const splitter = page.getByRole("separator", { name: "Resize result", exact: true });
  await expect(splitter).toHaveAttribute("aria-valuenow", "400");
  await splitter.focus();
  const times: number[] = [];
  for (let n = 1; n <= REPETITIONS; n++) {
    // ArrowLeft widens the result by 16 px, ArrowRight narrows it again (TechSpec 2.19 "Trenner").
    const left = n % 2 === 1;
    const check = { selector: `[role="separator"]${attr("aria-valuenow", left ? "416" : "400")}` };
    times.push(await measure(page, [check], () => page.keyboard.press(left ? "ArrowLeft" : "ArrowRight")));
  }
  await report("Key step at the splitter", times);
});

test("REQ-053 progress counter after Save as fixed plan", async ({ page }) => {
  await openPlan(page);
  const times: number[] = [];
  // Nodes 2 to 101, each saved once as a fixed plan: the counter goes from 0 to 100 of 200 fixed.
  for (let n = 1; n <= REPETITIONS; n++) {
    await selectNode(page, n + 1);
    await page.getByRole("button", { name: "Edit result", exact: true }).click();
    await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(`Festgelegt Nr. ${n}`);
    const save = page.getByRole("button", { name: "Save as fixed plan" });
    times.push(await measure(page, [{ selector: ".workspace__plan-head .workspace__plan-count", text: `${n} of ${NODE_COUNT} fixed`, exact: true }], save));
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await report("Progress counter", times);
});
