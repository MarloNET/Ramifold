import fsp from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");

describe("package.json and .gitignore (TechSpec 4.7)", () => {
  it("has engines, version, bin and files as specified and no prepare script", async () => {
    const pkg = JSON.parse(await fsp.readFile(path.join(root, "package.json"), "utf8"));
    expect(pkg.engines).toEqual({ node: ">=24" });
    expect(pkg.version).toBe("0.0.0-dev");
    expect(pkg.bin).toEqual({ ramifold: "bin/ramifold.cjs" });
    expect(pkg.files).toEqual(["bin", "dist", "tools/fake-claude", "THIRD_PARTY_NOTICES.md", "README.md"]);
    expect(pkg.scripts.prepare).toBeUndefined();
    for (const script of ["build", "build:web", "build:server", "start:test", "seed", "lint", "typecheck", "test:unit", "test:integration", "test:e2e"]) {
      expect(pkg.scripts[script], script).toBeDefined();
    }
  });

  it("has exactly the runtime dependencies of TechSpec 4.7", async () => {
    const pkg = JSON.parse(await fsp.readFile(path.join(root, "package.json"), "utf8"));
    expect(Object.keys(pkg.dependencies).sort()).toEqual(["@fastify/static", "fastify", "fractional-indexing", "zod"]);
    expect(pkg.devDependencies["@ibm/plex-sans"]).toBeUndefined();
    expect(pkg.devDependencies["@ibm/plex-mono"]).toBeUndefined();
  });

  it("THIRD_PARTY_NOTICES.md contains the IBM Plex license with copyright line and the full Lucide license", async () => {
    const notices = await fsp.readFile(path.join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
    const plex = (await fsp.readFile(path.join(root, "src/web/assets/fonts/IBM-Plex-LICENSE.txt"), "utf8")).trimEnd();
    const lucide = (await fsp.readFile(path.join(root, "node_modules/lucide-react/LICENSE"), "utf8")).trimEnd();
    expect(plex).toContain("Copyright © 2017 IBM Corp.");
    expect(plex).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(notices).toContain(plex);
    expect(lucide).toContain("ISC License");
    expect(lucide).toContain("The MIT License (MIT) (for the icons listed above)");
    expect(notices).toContain(lucide);
  });

  it("THIRD_PARTY_NOTICES.md contains the licenses of the ProseMirror packages and their dependencies (#536)", async () => {
    const notices = await fsp.readFile(path.join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
    const prosemirror = ["commands", "history", "keymap", "model", "state", "transform", "view"].map((name) => `prosemirror-${name}`);
    for (const name of [...prosemirror, "orderedmap", "rope-sequence", "w3c-keyname"]) {
      const folder = path.join(root, "node_modules", name);
      const { version } = JSON.parse(await fsp.readFile(path.join(folder, "package.json"), "utf8"));
      expect(notices).toContain(`### ${name} ${version} (MIT)`);
      expect(notices, name).toContain((await fsp.readFile(path.join(folder, "LICENSE"), "utf8")).trimEnd());
    }
  });

  it("THIRD_PARTY_NOTICES.md contains the license of diff (#547)", async () => {
    const notices = await fsp.readFile(path.join(root, "THIRD_PARTY_NOTICES.md"), "utf8");
    const { version } = JSON.parse(await fsp.readFile(path.join(root, "node_modules/diff/package.json"), "utf8"));
    expect(notices).toContain(`### diff ${version} (BSD-3-Clause)`);
    expect(notices).toContain((await fsp.readFile(path.join(root, "node_modules/diff/LICENSE"), "utf8")).trimEnd());
  });

  it("README.md names the prerequisites, the one install command and the start command (REQ-066)", async () => {
    const readme = await fsp.readFile(path.join(root, "README.md"), "utf8");
    expect(readme).toContain("Node.js 24 or newer");
    expect(readme).toContain("Claude Code v2.1.248 or newer");
    expect(readme).toContain(
      "npm install -g https://github.com/MarloNET/Ramifold/releases/download/v<x.y.z>/ramifold-<x.y.z>.tgz",
    );
    expect(readme).toContain("ramifold [folder]");
  });

  it("ignores dist/ in Git", async () => {
    const gitignore = await fsp.readFile(path.join(root, ".gitignore"), "utf8");
    expect(gitignore.split("\n")).toContain("dist/");
  });
});
