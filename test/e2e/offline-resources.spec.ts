import type { Request } from "@playwright/test";
import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest as test } from "./fixtures";

// REQ-056 (TechSpec 2.16, 5 row REQ-056; task #145): the interface loads everything from its own origin. All requests
// of the browser are recorded while the project list, the workspace, a node with Markdown chat and the result editor
// load: 0 requests leave the instance, the IBM Plex files come from the bundle (`font-src 'self'`, no CDN) and the
// symbols are inline SVG. The fixture additionally fails every E2E test with a request outside 127.0.0.1 and localhost.

test.use({ scenario: "default" });

const { rag } = DEFAULT_SEED;
const unquote = (family: string) => family.replace(/^["']|["']$/g, "");

test("all requests stay on the own origin; IBM Plex comes from the bundle, symbols are inline SVG", async ({ page, baseURL }) => {
  const requests: Request[] = [];
  page.on("request", (request) => requests.push(request));

  const index = await page.goto("/");
  expect(index!.headers()["content-security-policy"]).toContain("font-src 'self'");
  await page.getByRole("link", { name: rag.title }).click();
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2 Retrieval, Concept", exact: true }).click();
  await expect(page.getByRole("log").getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Result (Markdown)" })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.evaluate(() => document.fonts.ready);

  const origin = new URL(baseURL!).origin;
  expect(requests.map((r) => r.url()).filter((url) => new URL(url).origin !== origin)).toEqual([]);

  const fonts = requests.filter((r) => r.resourceType() === "font");
  for (const font of fonts) {
    expect(new URL(font.url()).pathname).toMatch(/^\/assets\/IBMPlex(Sans|Mono)-[A-Za-z]+-[A-Za-z0-9]+-[A-Za-z0-9_-]{8}\.woff2$/);
    expect((await font.response())?.status(), font.url()).toBe(200);
  }
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
  expect(new Set(loaded.map(unquote))).toEqual(new Set(["IBM Plex Sans", "IBM Plex Mono"]));

  const icons = await page.locator("[data-icon]").evaluateAll((elements) => elements.map((e) => e.tagName.toLowerCase()));
  expect(icons.length).toBeGreaterThan(0);
  expect(new Set(icons)).toEqual(new Set(["svg"]));
  await expect(page.locator("img, link[rel='stylesheet'][href^='http'], script[src^='http']")).toHaveCount(0);
});
