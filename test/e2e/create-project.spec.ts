import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, ramifoldTest as test } from "./fixtures";

// UI-002 create project (docs/ux/screens/UI-002-create-project/screen.md): states default, validation, loading,
// success, actions and keyboard; TechSpec 2.3; story #20 (AC-REQ-005-01 to -04, DER-20-01 to -05). Wording from the
// design. Seed scenario `empty` (project folder without plans).

const RAG_TITLE = "Eigenes produktives RAG";
const RAG_OBJECTIVE = "Produktives RAG für interne Dokumente planen";

const dialog = (page: Page) => page.getByRole("dialog", { name: "New project" });
const titleField = (page: Page) => dialog(page).getByRole("textbox", { name: "Title (required)" });
const objectiveField = (page: Page) => dialog(page).getByRole("textbox", { name: "Objective" });
const createButton = (page: Page) => dialog(page).getByRole("button", { name: "Create project" });
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });

async function openDialog(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).click();
  await expect(dialog(page)).toBeVisible();
}

/** Plan folders in the area of the project folder; none before the first plan. */
async function planFolders(projectFolder: string): Promise<string[]> {
  return fsp.readdir(path.join(projectFolder, ".ramifold", "plans")).catch(() => []);
}

/** Counts the POST /api/plans requests of the page. */
function countCreateRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/plans") count++;
  });
  return () => count;
}

async function expectNoAxeViolations(page: Page, options: { workspace?: boolean } = {}) {
  // The h1 of UI-003 is the node header that comes with task #78 (as in workspace.spec.ts).
  const builder = new AxeBuilder({ page });
  const axe = await (options.workspace ? builder.disableRules(["page-has-heading-one"]) : builder).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

test("UI-002.default (DER-20-01): modal, focus in Title, empty fields, tab order and focus trap", async ({ page }) => {
  await openDialog(page);

  await expect(dialog(page)).toHaveAttribute("aria-modal", "true");
  await expect(dialog(page).getByRole("heading", { level: 2, name: "New project" })).toBeVisible();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveValue("");
  await expect(objectiveField(page)).toHaveValue("");
  await expect(objectiveField(page)).toHaveJSProperty("tagName", "TEXTAREA");
  // The head shows only the title, no symbol; the only symbol is the close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(dialog(page).locator("[data-icon]")).toHaveCount(1);
  await expect(dialog(page).getByRole("button", { name: "Close" }).locator('[data-icon="close"]')).toHaveCount(1);

  // Tab order Title → Objective → Cancel → Create project, then the close "x"; the focus stays in the dialog.
  const order = [objectiveField(page), dialog(page).getByRole("button", { name: "Cancel" }), createButton(page)];
  for (const element of order) {
    await page.keyboard.press("Tab");
    await expect(element).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(titleField(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog(page).getByRole("button", { name: "Close" })).toBeFocused();

  await expectNoAxeViolations(page);
});

test.describe("UI-002.default below 1024 px (DER-20-01)", () => {
  test.use({ viewport: { width: 800, height: 700 } });

  test("the dialog fills the width minus 16 px", async ({ page }) => {
    await openDialog(page);
    const box = await page.locator(".modal").boundingBox();
    expect(box?.width).toBe(800 - 16);
    await expectNoAxeViolations(page);
  });
});

test.describe("UI-002.validation (DER-20-02, AC-REQ-005-02, AC-REQ-005-03)", () => {
  test("an empty title: error under the field on submit, red border, focus on Title, nothing created", async ({ page, project }) => {
    const createRequests = countCreateRequests(page);
    await openDialog(page);
    await objectiveField(page).fill(RAG_OBJECTIVE);
    await createButton(page).click();

    const error = dialog(page).getByRole("alert");
    await expect(error).toHaveText("A title is required.");
    await expect(error.locator('[data-icon="error"]')).toHaveCount(1);
    await expect(titleField(page)).toBeFocused();
    await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
    await expect(titleField(page)).toHaveAccessibleDescription("A title is required.");
    await expect(titleField(page)).toHaveCSS("border-top-width", "2px");
    await expect(titleField(page)).toHaveCSS("border-top-color", "rgb(180, 35, 24)");
    await expect(objectiveField(page)).toHaveValue(RAG_OBJECTIVE);
    await expectNoAxeViolations(page);

    // Only spaces count as empty.
    await titleField(page).fill("     ");
    await createButton(page).click();
    await expect(error).toHaveText("A title is required.");
    await expect(titleField(page)).toHaveValue("     ");

    expect(createRequests()).toBe(0);
    expect(await planFolders(project.dir)).toEqual([]);
  });

  test("a title with 201 characters: maximum length; checked on submit, not while typing", async ({ page, project }) => {
    const createRequests = countCreateRequests(page);
    await openDialog(page);
    const tooLong = "a".repeat(201);
    await titleField(page).fill(tooLong);
    await objectiveField(page).fill(RAG_OBJECTIVE);
    // Typing alone shows no error.
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
    await expect(titleField(page)).not.toHaveAttribute("aria-invalid", "true");

    await createButton(page).click();
    await expect(dialog(page).getByRole("alert")).toHaveText("The title can be at most 200 characters.");
    await expect(titleField(page)).toBeFocused();
    await expect(titleField(page)).toHaveValue(tooLong);
    await expect(objectiveField(page)).toHaveValue(RAG_OBJECTIVE);
    await expectNoAxeViolations(page);
    expect(createRequests()).toBe(0);
    expect(await planFolders(project.dir)).toEqual([]);

    // 200 characters are allowed.
    await titleField(page).fill("a".repeat(200));
    await createButton(page).click();
    await expect(page).toHaveURL(/\/plans\/[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  test.describe("server answer", () => {
    // The browser logs the failed request as a console error.
    test.use({ expectedConsoleErrors: [/status of 422/] });

    test("a server 422 is shown like the own check", async ({ page }) => {
      await page.route("**/api/plans", (route) =>
        route.request().method() === "POST"
          ? route.fulfill({
              status: 422,
              contentType: "application/json",
              body: JSON.stringify({ error: { code: "validation_failed", details: { fields: [{ field: "title", rule: "max_length" }] } } }),
            })
          : route.fallback(),
      );
      await openDialog(page);
      await titleField(page).fill("Monitoring-Konzept");
      await createButton(page).click();
      await expect(dialog(page).getByRole("alert")).toHaveText("The title can be at most 200 characters.");
      await expect(titleField(page)).toBeFocused();
      await expect(titleField(page)).toHaveValue("Monitoring-Konzept");
      await expect(createButton(page)).not.toHaveAttribute("aria-disabled", "true");
    });
  });
});

test("UI-002.loading (DER-20-03): Creating…, disabled with aria-busy, fields locked", async ({ page }) => {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/plans", async (route) => {
    if (route.request().method() === "POST") await released;
    await route.fallback();
  });
  await openDialog(page);
  await titleField(page).fill(RAG_TITLE);
  await objectiveField(page).fill(RAG_OBJECTIVE);
  await createButton(page).click();

  const pending = dialog(page).getByRole("button", { name: "Creating…" });
  await expect(pending).toBeVisible();
  await expect(pending).toHaveAttribute("aria-disabled", "true");
  await expect(pending).toHaveAttribute("aria-busy", "true");
  await expect(titleField(page)).not.toBeEditable();
  await expect(objectiveField(page)).not.toBeEditable();
  await expect(titleField(page)).toHaveValue(RAG_TITLE);
  await expectNoAxeViolations(page);

  release();
  await expect(dialog(page)).toHaveCount(0);
  await expect(tree(page).getByRole("row", { name: `${RAG_TITLE}, No result yet`, exact: true })).toBeVisible();
});

test("UI-002 success (DER-20-04, AC-REQ-005-01): toast, UI-003 with the root selected, objective saved", async ({ page, project }) => {
  await openDialog(page);
  await titleField(page).fill(RAG_TITLE);
  await objectiveField(page).fill(RAG_OBJECTIVE);
  await createButton(page).click();

  await expect(dialog(page)).toHaveCount(0);
  const toast = page.getByRole("status").filter({ hasText: "Project created" });
  await expect(toast).toBeVisible();
  // Toast without symbol; the only symbol is its close "x".
  await expect(toast.locator("[data-icon]")).toHaveCount(1);
  await expect(toast.getByRole("button", { name: "Close" }).locator('[data-icon="close"]')).toHaveCount(1);

  await expect(page).toHaveURL(/\/plans\/[0-9A-HJKMNP-TV-Z]{26}$/);
  const planId = new URL(page.url()).pathname.split("/")[2]!;
  const root = tree(page).getByRole("row", { name: `${RAG_TITLE}, No result yet`, exact: true });
  await expect(root).toBeVisible();
  await expect(root).toHaveAttribute("aria-selected", "true");
  await expect(tree(page).getByRole("row")).toHaveCount(1);
  await expect(page.getByRole("banner").getByText(RAG_TITLE)).toBeVisible();
  await expectNoAxeViolations(page, { workspace: true });

  // The plan in the area: root node with this objective (shown in the node area with task #78) and status open (no result).
  expect(await planFolders(project.dir)).toEqual([planId]);
  const planDir = path.join(project.dir, ".ramifold", "plans", planId);
  const [rootFile] = await fsp.readdir(path.join(planDir, "nodes"));
  expect(JSON.parse(await fsp.readFile(path.join(planDir, "nodes", rootFile!), "utf8"))).toMatchObject({
    parentId: null,
    title: RAG_TITLE,
    objective: RAG_OBJECTIVE,
  });
  await expect(fsp.readdir(path.join(planDir, "results"))).rejects.toMatchObject({ code: "ENOENT" });

  // The toast can be closed.
  await toast.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("Project created")).toHaveCount(0);

  // Back in the list, the plan is there.
  await page.getByRole("banner").getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("link", { name: RAG_TITLE })).toBeVisible();
});

test("UI-002 success (DER-20-04): the toast disappears after 6 s", async ({ page }) => {
  await page.clock.install();
  await openDialog(page);
  await titleField(page).fill(RAG_TITLE);
  await createButton(page).click();
  const toast = page.getByText("Project created");
  await expect(toast).toBeVisible();
  // The clock also runs on its own between the steps, a few hundred milliseconds at most.
  await page.clock.runFor(5000);
  await expect(toast).toBeVisible();
  await page.clock.runFor(1100);
  await expect(toast).toHaveCount(0);
});

test("AC-REQ-005-04: a plan with an empty objective is created; the same title again is allowed", async ({ page, project }) => {
  for (let i = 1; i <= 2; i++) {
    await openDialog(page);
    await titleField(page).fill("Monitoring-Konzept");
    await createButton(page).click();
    await expect(tree(page).getByRole("row", { name: "Monitoring-Konzept, No result yet", exact: true })).toBeVisible();
    expect(await planFolders(project.dir)).toHaveLength(i);
  }
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Monitoring-Konzept" })).toHaveCount(2);
});

test.describe("UI-002 actions (DER-20-05)", () => {
  for (const [name, close] of [
    ["Cancel", (page: Page) => dialog(page).getByRole("button", { name: "Cancel" }).click()],
    ["x", (page: Page) => dialog(page).getByRole("button", { name: "Close" }).click()],
    ["ESC", (page: Page) => page.keyboard.press("Escape")],
  ] as const) {
    test(`${name} closes the dialog, creates nothing and returns the focus to New project`, async ({ page, project }) => {
      const createRequests = countCreateRequests(page);
      await openDialog(page);
      await titleField(page).fill(RAG_TITLE);
      await objectiveField(page).fill(RAG_OBJECTIVE);
      await close(page);
      await expect(dialog(page)).toHaveCount(0);
      await expect(page.getByRole("button", { name: "New project" })).toBeFocused();
      expect(createRequests()).toBe(0);
      expect(await planFolders(project.dir)).toEqual([]);
      await expectNoAxeViolations(page);

      // Opening again starts with empty fields.
      await page.getByRole("button", { name: "New project" }).click();
      await expect(titleField(page)).toHaveValue("");
      await expect(objectiveField(page)).toHaveValue("");
    });
  }

  for (const key of ["Control+Enter", "Meta+Enter"]) {
    test(`${key} confirms like Create project, also in the objective`, async ({ page, project }) => {
      await openDialog(page);
      await titleField(page).fill("Monitoring-Konzept");
      await objectiveField(page).fill("Metriken\n");
      await page.keyboard.press(key);
      await expect(tree(page).getByRole("row", { name: "Monitoring-Konzept, No result yet", exact: true })).toBeVisible();
      expect(await planFolders(project.dir)).toHaveLength(1);
    });
  }

  test("UI-002.default, DER-360-03: Enter in Title confirms like Create project; Enter in Objective is a line break", async ({ page, project }) => {
    await openDialog(page);
    await titleField(page).fill("Monitoring-Konzept");
    await objectiveField(page).fill("Metriken");
    await objectiveField(page).press("Enter");
    await objectiveField(page).pressSequentially("Alarme");
    await expect(objectiveField(page)).toHaveValue("Metriken\nAlarme");
    await expect(dialog(page)).toBeVisible();
    // Shift+Enter in Title confirms nothing.
    await titleField(page).press("Shift+Enter");
    await expect(dialog(page)).toBeVisible();
    await expectNoAxeViolations(page);
    await titleField(page).press("Enter");
    await expect(tree(page).getByRole("row", { name: "Monitoring-Konzept, No result yet", exact: true })).toBeVisible();
    expect(await planFolders(project.dir)).toHaveLength(1);
  });

  test("Enter in an empty Title shows the validation like Create project", async ({ page }) => {
    await openDialog(page);
    await titleField(page).press("Enter");
    await expect(dialog(page).getByRole("alert")).toHaveText("A title is required.");
  });

  test("Ctrl+Enter with an empty title shows the validation like Create project", async ({ page }) => {
    await openDialog(page);
    await page.keyboard.press("Control+Enter");
    await expect(dialog(page).getByRole("alert")).toHaveText("A title is required.");
  });

  test("a double click on Create project creates only one plan", async ({ page, project }) => {
    const createRequests = countCreateRequests(page);
    await openDialog(page);
    await titleField(page).fill(RAG_TITLE);
    await createButton(page).dblclick();
    await expect(tree(page).getByRole("row", { name: `${RAG_TITLE}, No result yet`, exact: true })).toBeVisible();
    expect(createRequests()).toBe(1);
    expect(await planFolders(project.dir)).toHaveLength(1);
  });

  test.describe("with plans in the list", () => {
    test.use({ scenario: "unreadable" });

    test("the header button New project opens the dialog; ESC returns the focus to it", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("table")).toBeVisible();
      await page.getByRole("button", { name: "New project" }).click();
      await expect(titleField(page)).toBeFocused();
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: "New project" })).toBeFocused();
    });
  });
});

test.describe("UI-002 with a German browser language (REQ-068)", () => {
  test.use({ locale: "de-DE" });

  test("all texts of dialog and toast stay English", async ({ page }) => {
    await openDialog(page);
    await createButton(page).click();
    await expect(dialog(page).getByRole("alert")).toHaveText("A title is required.");
    const names = await dialog(page).getByRole("button").evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent),
    );
    expect(names).toEqual(["Cancel", "Create project", "Close"]);
    await expect(page.getByText(/Schließen|Abbrechen|Verwerfen|erforderlich/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Schließen|Verwerfen/ })).toHaveCount(0);

    await titleField(page).fill(RAG_TITLE);
    await createButton(page).click();
    const toast = page.getByRole("status").filter({ hasText: "Project created" });
    await expect(toast).toBeVisible();
    await expect(toast.getByRole("button", { name: "Close" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Schließen|Verwerfen/ })).toHaveCount(0);
  });
});
