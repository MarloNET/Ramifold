import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { withRamifold } from "../helpers/ramifold-api";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Include chats in Git (REQ-051, REQ-068, TechSpec 2.14; task #153): the step is taken from the section
// "Include chats in Git" of README.md, not from the code, and followed with real git against the built Ramifold with
// the simulated Claude Code. AC-REQ-051-01, AC-REQ-051-02, AC-REQ-051-03, DER-69-01.

const README = path.resolve(import.meta.dirname, "../../README.md");

let projects: TempProject[] = [];
afterEach(async () => {
  await Promise.all(projects.map((project) => project.cleanup()));
  projects = [];
});

async function tempProject(options: { git?: boolean } = {}): Promise<TempProject> {
  const project = await createTempProject(options);
  projects.push(project);
  return project;
}

/** The text of the README section "Include chats in Git" up to the next section. */
async function readmeSection(): Promise<string> {
  const readme = await fsp.readFile(README, "utf8");
  const section = /^## Include chats in Git\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(readme);
  expect(section, 'README.md has the section "Include chats in Git"').not.toBeNull();
  return section![1]!;
}

/**
 * Follows the documented step: deletes the line named in the section from the file named there, then runs the git
 * commands of the section's shell block in the project folder.
 */
async function followReadmeStep(project: TempProject): Promise<void> {
  const section = await readmeSection();
  const [, line, file] = /delete the line `([^`]+)` in `([^`]+)`/.exec(section) ?? [];
  expect(line && file, "the section names the line and the file").toBeTruthy();
  const target = path.join(project.dir, file!);
  const lines = (await fsp.readFile(target, "utf8")).split("\n");
  expect(lines).toContain(line);
  await fsp.writeFile(target, lines.filter((l) => l !== line).join("\n"));

  const commands = (/```sh\n([\s\S]*?)```/.exec(section)?.[1] ?? "").split("\n").filter(Boolean);
  expect(commands.length).toBeGreaterThan(0);
  for (const command of commands) {
    const [program, ...args] = command.match(/"[^"]*"|\S+/g)!.map((arg) => arg.replace(/^"(.*)"$/, "$1"));
    expect(program).toBe("git");
    await project.git(...args);
  }
}

/** `git status` as sorted porcelain lines, with every untracked file listed on its own. */
async function gitStatus(project: TempProject): Promise<string[]> {
  return (await project.git("status", "--porcelain", "--untracked-files=all")).split("\n").filter(Boolean).sort();
}

async function commitAll(project: TempProject, message: string): Promise<void> {
  await project.git("add", "-A");
  await project.git("commit", "--quiet", "-m", message);
}

type Plan = { planId: string; rootNodeId: string; nodeId: string; chatFiles: string[]; nodeChatFile: string };

/** A Git repository with a committed plan of two nodes with a chat each; the chats are still excluded. */
async function repoWithPlanAndChats(): Promise<{ project: TempProject; plan: Plan }> {
  const project = await tempProject({ git: true });
  const ids = await withRamifold(project.dir, async ({ call, chat }) => {
    await call("PUT", "/api/consent", { confirmed: true });
    const { planId, rootNodeId } = (await call("POST", "/api/plans", { title: "Eigenes produktives RAG", objective: "" })) as {
      planId: string;
      rootNodeId: string;
    };
    const { nodeId } = (await call("POST", `/api/plans/${planId}/nodes`, { parentId: rootNodeId, title: "Retrieval", objective: "" })) as {
      nodeId: string;
    };
    await chat(planId, rootNodeId, "Wie gehen wir vor?");
    await chat(planId, nodeId, "Brauchen wir eine hybride Suche?");
    return { planId, rootNodeId, nodeId };
  });
  await commitAll(project, "plan");
  // The chat files exist, but Git does not offer them yet.
  const chatsDir = `.ramifold/plans/${ids.planId}/chats`;
  const names = await fsp.readdir(path.join(project.dir, chatsDir));
  expect(names).toHaveLength(2);
  const chatFiles = names.map((name) => `${chatsDir}/${name}`).sort();
  // The header line of a chat file names its node (TechSpec 3.1).
  const headers = await Promise.all(chatFiles.map(async (file) => (await fsp.readFile(path.join(project.dir, file), "utf8")).split("\n")[0]!));
  const nodeChatFile = chatFiles[headers.findIndex((header) => header.includes(ids.nodeId))]!;
  expect(nodeChatFile).toBeDefined();
  expect(await gitStatus(project)).toEqual([]);
  const plan: Plan = { ...ids, chatFiles, nodeChatFile };
  return { project, plan };
}

const LOCAL_FILES = [".gitignore", "consent.json", "sessions.json"];

describe("REQ-051: include chats in Git with the step from README.md (built server, real git)", () => {
  it("DER-69-01: the README section names the one step, that Ramifold never restores the line and that local/ stays excluded, in English", async () => {
    const section = await readmeSection();
    expect(section).toContain("delete the line `plans/*/chats/` in `.ramifold/.gitignore` and commit the change");
    expect(section).toContain("git commit");
    expect(section).toContain("Ramifold never restores this line");
    expect(section).toMatch(/`\.ramifold\/local\/` stays excluded: the error log, the confirmation of the Data notice and the sessions/);
    // English text: no German umlauts or ß in the section.
    expect(section).not.toMatch(/[äöüÄÖÜß]/);
  });

  it("AC-REQ-051-01, DER-69-01: after the documented step git status shows the chat files", async () => {
    const { project, plan } = await repoWithPlanAndChats();

    await followReadmeStep(project);

    expect(await gitStatus(project)).toEqual(plan.chatFiles.map((file) => `?? ${file}`));
    expect((await project.git("log", "--format=%s", "-1")).trim()).toBe("Include chats in Git");
  }, 60_000);

  it("AC-REQ-051-02: after a restart and further messages the chats stay included", async () => {
    const { project, plan } = await repoWithPlanAndChats();
    await followReadmeStep(project);
    await commitAll(project, "chats");
    const gitignore = await fsp.readFile(path.join(project.dir, ".ramifold/.gitignore"), "utf8");

    await withRamifold(project.dir, async ({ chat }) => {
      await chat(plan.planId, plan.rootNodeId, "Und das Reranking?");
      await chat(plan.planId, plan.nodeId, "Welche Embeddings?");
    });

    expect(await fsp.readFile(path.join(project.dir, ".ramifold/.gitignore"), "utf8")).toBe(gitignore);
    expect(gitignore.split("\n")).not.toContain("plans/*/chats/");
    expect(await gitStatus(project)).toEqual(plan.chatFiles.map((file) => ` M ${file}`));
  }, 60_000);

  it("AC-REQ-051-03: in a fresh clone a new message shows the changed chat file, but neither the error log nor the consent", async () => {
    const { project, plan } = await repoWithPlanAndChats();
    await followReadmeStep(project);
    await commitAll(project, "chats");
    expect(await gitStatus(project)).toEqual([]);

    const clone = await tempProject();
    await clone.git("clone", "--quiet", project.dir, ".");
    expect(await gitStatus(clone)).toEqual([]);
    await withRamifold(clone.dir, async ({ call, chat }) => {
      await call("PUT", "/api/consent", { confirmed: true });
      await chat(plan.planId, plan.nodeId, "Und das Reranking?");
    });
    // A failed request of the simulated Claude Code writes an entry to the error log of the clone.
    await withRamifold(clone.dir, ({ chat }) => chat(plan.planId, plan.nodeId, "Noch eine Frage"), "provider_error");

    const local = path.join(clone.dir, ".ramifold/local");
    expect(await fsp.readdir(local)).toEqual(expect.arrayContaining([...LOCAL_FILES, "errors.log"]));
    expect((await fsp.readFile(path.join(local, "errors.log"), "utf8")).length).toBeGreaterThan(0);
    expect(await gitStatus(clone)).toEqual([` M ${plan.nodeChatFile}`]);
  }, 60_000);
});
