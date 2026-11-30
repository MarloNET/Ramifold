import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { positionKeySchema } from "../../src/server/area/file-schemas";
import { writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { createTempProject, type TempProject } from "../helpers/temp-project";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "../..");
const seed = (...args: string[]) =>
  run(process.execPath, [path.join(root, "node_modules/tsx/dist/cli.mjs"), path.join(root, "tools/seed/seed.ts"), ...args]);

let base: TempProject;
beforeEach(async () => (base = await createTempProject()));
afterEach(() => base.cleanup());

describe("seed", () => {
  it("creates an empty project folder with scenario empty", async () => {
    const folder = path.join(base.dir, "new", "project");
    await seed(folder, "--scenario", "empty");
    expect(await fsp.readdir(folder)).toEqual([]);
  });

  it("refuses a folder that is not empty", async () => {
    await fsp.writeFile(path.join(base.dir, "file"), "");
    await expect(seed(base.dir, "--scenario", "empty")).rejects.toMatchObject({ code: 1 });
  });

  it("refuses an unknown scenario", async () => {
    await expect(seed(path.join(base.dir, "x"), "--scenario", "nope")).rejects.toMatchObject({ code: 1 });
  });

  it("DER-18-09: writeSeedPlan gives nodes without own position valid keys, ascending in the order of the node list", async () => {
    const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P1";
    const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R100";
    const childIds = Array.from({ length: 14 }, (_, i) => `01JDQ7Z8M3A6Y2W4X5V7T9R1${String(i + 1).padStart(2, "0")}`);
    await writeSeedPlan(base.dir, {
      planId,
      createdAt: "2026-11-03T10:00:00.000Z",
      nodes: [{ id: rootId, parentId: null, title: "Wurzel" }, ...childIds.map((id) => ({ id, parentId: rootId, title: id }))],
    });

    const keys: string[] = [];
    for (const id of [rootId, ...childIds]) {
      const file = path.join(base.dir, ".ramifold", "plans", planId, "nodes", `${id}.json`);
      keys.push((JSON.parse(await fsp.readFile(file, "utf8")) as { position: string }).position);
    }
    for (const key of keys) expect(positionKeySchema.safeParse(key).success).toBe(true);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
