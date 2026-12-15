import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Finding about Claude Code at the start (REQ-004, TechSpec 2.2, 2.3, 2.6, 2.16): `connected.agent.status` not_found
// or too_old shows the banner MSG-001 (role="alert", circle-x) in UI-001 and in the banner strip of UI-003;
// checking and ok show none. docs/ux/screens/UI-001-project-list/screen.md, UI-003-workspace/screen.md (error).

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R3P1", root: "01JDQ7Z8M3A6Y2W4X5V7T9R3A0", title: "Eigenes produktives RAG" };

const NOT_FOUND =
  "Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.";
const TOO_OLD =
  'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.';

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [{ id: PLAN.root, parentId: null, title: PLAN.title, objective: "Produktives RAG für interne Dokumente planen" }],
  });
});

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function expectAgentBanner(page: Page, text: string) {
  const banner = page.getByRole("alert");
  await expect(banner).toHaveText(text);
  await expect(banner.locator("[data-icon]")).toHaveCount(1);
  await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
}

/** UI-001 with the banner and the list still usable (planning without AI still works). */
async function expectProjectList(page: Page, text: string) {
  await page.goto("/");
  await expect(page.getByRole("link", { name: PLAN.title })).toBeVisible();
  await expectAgentBanner(page, text);
  await expect(page.getByRole("button", { name: "New project" })).toBeEnabled();
  await expectNoAxeViolations(page);
}

/** UI-003: the banner stands in the banner strip above the three columns (TechSpec 2.19 "Aufbau", DER-353-02). */
async function expectWorkspace(page: Page, text: string) {
  await page.getByRole("link", { name: PLAN.title }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(PLAN.title);
  await expectAgentBanner(page, text);
  await expect(page.locator(".banner-strip > [role=alert]")).toHaveText(text);
  const strip = (await page.locator(".banner-strip").boundingBox())!;
  for (const column of [".workspace__plan", ".workspace__chat", ".workspace__result"]) {
    expect((await page.locator(column).boundingBox())!.y).toBeGreaterThanOrEqual(strip.y + strip.height);
  }
  await expectNoAxeViolations(page);
}

test.describe("Claude Code not found (RAMIFOLD_CLAUDE_CMD=/nicht/vorhanden)", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_CLAUDE_CMD: "/nicht/vorhanden" } });

  test("AC-REQ-004-01: after the start the window says Claude Code was not found and names the step to install it", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("alert")).toContainText("Claude Code was not found. Install Claude Code");
  });

  test("DER-35-01 UI-001.error: banner MSG-001 start variant 'not found' with circle-x, list usable", async ({ page }) => {
    await expectProjectList(page, NOT_FOUND);
  });

  test("DER-35-01 UI-003.error: banner MSG-001 start variant 'not found' in the banner strip", async ({ page }) => {
    await page.goto("/");
    await expectWorkspace(page, NOT_FOUND);
  });
});

test.describe("Claude Code too old (scenario version_old)", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "version_old" } });

  test("DER-35-06 UI-001.error: banner MSG-001 variant 'too old' when loading the page, also after reloading", async ({ page }) => {
    await expectProjectList(page, TOO_OLD);
    await page.reload();
    await expectAgentBanner(page, TOO_OLD);
  });

  test("DER-35-06 UI-003.error: banner MSG-001 variant 'too old' when loading the workspace", async ({ page }) => {
    await page.goto("/");
    await expectWorkspace(page, TOO_OLD);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PLAN.title);
    await expectAgentBanner(page, TOO_OLD);
  });
});

test("no banner MSG-001 when Claude Code is recent enough (status ok)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: PLAN.title })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("link", { name: PLAN.title }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Result" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
