import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AreaInitializer } from "../../src/server/area/area-initializer";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { consentFileSchema } from "../../src/server/area/file-schemas";
import { systemClock } from "../../src/server/clock";
import { confirmConsentResponseSchema, consentSchema } from "../../src/shared/api-schemas";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// GET and PUT /api/consent (TechSpec 2.11, 3.2; REQ-030) on a real project folder in a Git repository: the
// confirmation lives only in .ramifold/local/consent.json and never appears in Git.

let project: TempProject;
let paths: AreaPaths;
let t: TestApp | undefined;

beforeEach(async () => {
  project = await createTempProject({ git: true });
  paths = areaPaths(project.dir);
  await new AreaInitializer(paths, systemClock).ensureArea();
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  await fsp.chmod(paths.local, 0o755).catch(() => undefined);
  await project.cleanup();
});

function headersOf(app: TestApp) {
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": app.windowHub.open({ write: () => true, on: () => undefined }),
  };
}

const getConsent = (app: TestApp) => app.app.inject({ method: "GET", url: "/api/consent", headers: headersOf(app) });

const putConsent = (app: TestApp, body: unknown) =>
  app.app.inject({
    method: "PUT",
    url: "/api/consent",
    headers: { ...headersOf(app), "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() },
    payload: JSON.stringify(body),
  });

describe("GET /api/consent", () => {
  it("answers confirmed: false while the notice was never confirmed in this project folder", async () => {
    t = await startTestApp({ projectFolder: project.dir });
    const res = await getConsent(t);
    expect(res.statusCode).toBe(200);
    expect(consentSchema.parse(res.json())).toEqual({ confirmed: false });
  });

  it("answers confirmed: false for an unreadable consent.json", async () => {
    await fsp.writeFile(paths.consentJson, "{not json");
    t = await startTestApp({ projectFolder: project.dir });
    expect((await getConsent(t)).json()).toEqual({ confirmed: false });
  });
});

describe("PUT /api/consent", () => {
  it("stores the confirmation only in .ramifold/local/consent.json, never in Git; GET answers confirmed: true", async () => {
    t = await startTestApp({ projectFolder: project.dir });
    const before = await checksums(project.dir);

    const res = await putConsent(t, { confirmed: true });

    expect(res.statusCode).toBe(200);
    expect(confirmConsentResponseSchema.parse(res.json())).toEqual({ confirmed: true });
    const consent = consentFileSchema.parse(JSON.parse(await fsp.readFile(paths.consentJson, "utf8")));
    expect(consent.noticeVersion).toBe(1);
    expect(Date.now() - Date.parse(consent.confirmedAt)).toBeLessThan(60_000);
    const after = await checksums(project.dir);
    const changed = Object.keys(after).filter((file) => after[file] !== before[file]);
    expect(changed).toEqual([path.join(".ramifold", "local", "consent.json")]);
    expect((await getConsent(t)).json()).toEqual({ confirmed: true });

    // Never in Git (REQ-030, REQ-050): ignored by .ramifold/.gitignore, also with `git add -A`.
    expect(await project.git("check-ignore", ".ramifold/local/consent.json")).toBe(".ramifold/local/consent.json\n");
    await project.git("add", "-A");
    expect(await project.git("diff", "--cached", "--name-only")).not.toContain("consent.json");
  });

  it.each([[{}], [{ confirmed: false }], [{ confirmed: true, extra: 1 }]])(
    "rejects the body %j with 400 bad_request and writes nothing",
    async (body) => {
      t = await startTestApp({ projectFolder: project.dir });
      const res = await putConsent(t, body);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ error: { code: "bad_request" } });
      await expect(fsp.access(paths.consentJson)).rejects.toMatchObject({ code: "ENOENT" });
    },
  );

  it("answers 500 save_failed with cause file_system_error when local/ is a link, and reports one error line", async () => {
    const outside = await createTempProject();
    try {
      await fsp.rm(paths.local, { recursive: true });
      await fsp.symlink(outside.dir, paths.local);
      t = await startTestApp({ projectFolder: project.dir });
      const before = await checksums(outside.dir);

      const res = await putConsent(t, { confirmed: true });

      expect(res.statusCode).toBe(500);
      expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "file_system_error" } } });
      expect(await checksums(outside.dir)).toEqual(before);
      expect(t.errorLines).toHaveLength(1);
      expect(t.errorLines[0]).toMatch(/^\[ramifold\] \S+ save_failed cause=file_system_error ELOOP$/);
      expect((await getConsent(t)).json()).toEqual({ confirmed: false });
    } finally {
      await outside.cleanup();
    }
  });

  it.skipIf(process.getuid?.() === 0)(
    "answers 500 save_failed with cause no_permission when local/ is not writable, and stays unconfirmed",
    async () => {
      await fsp.chmod(paths.local, 0o555);
      t = await startTestApp({ projectFolder: project.dir });
      const res = await putConsent(t, { confirmed: true });
      expect(res.statusCode).toBe(500);
      expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "no_permission" } } });
      expect(t.errorLines).toEqual([expect.stringMatching(/ save_failed cause=no_permission EACCES$/)]);
      expect((await getConsent(t)).json()).toEqual({ confirmed: false });
    },
  );
});
