import fsp from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { AgentGateway } from "../../src/server/agent/agent-gateway";
import { ClaudeCodeAdapter, type ClaudeCodeAdapterOptions } from "../../src/server/agent/claude-code/claude-code-adapter";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import { ErrorLog } from "../../src/server/area/error-log";
import { systemClock } from "../../src/server/clock";
import { WindowHub } from "../../src/server/events/window-hub";
import { createHttpApp } from "../../src/server/http/create-http-app";
import { ErrorReporter } from "../../src/server/observability/error-reporter";
import { WriteQueue } from "../../src/server/area/write-queue";
import { AiDraftStore } from "../../src/server/plan/ai-draft-store";
import { AiRequestCoordinator } from "../../src/server/plan/ai-request-coordinator";
import { ChatService } from "../../src/server/plan/chat-service";
import { ConsentService } from "../../src/server/plan/consent-service";
import { EditLockRegistry } from "../../src/server/plan/edit-lock-registry";
import { ExportService } from "../../src/server/plan/export-service";
import { PlanRegistry } from "../../src/server/plan/plan-registry";
import { PlanService } from "../../src/server/plan/plan-service";
import { ResultChangeService } from "../../src/server/plan/result-change-service";
import { RamifoldTools } from "../../src/server/plan/ramifold-tools";
import { ResultService } from "../../src/server/plan/result-service";
import { SuggestionService } from "../../src/server/plan/suggestion-service";
import { SuggestionStore } from "../../src/server/plan/suggestion-store";
import { SummaryService } from "../../src/server/plan/summary-service";
import { TreeEditService } from "../../src/server/plan/tree-edit-service";

export const TEST_INSTANCE_ID = "6f9619ff-8b86-4011-b42d-00c04fc964ff";

/** The simulated Claude Code (TechSpec 2.6, REQ-064); scenario and record dir come from the environment. */
export const FAKE_CLAUDE_COMMAND = [process.execPath, path.resolve(import.meta.dirname, "../../tools/fake-claude/fake-claude.mjs")];

export type TestApp = {
  app: FastifyInstance;
  port: number;
  host: string;
  windowHub: WindowHub;
  aiRequestCoordinator: AiRequestCoordinator;
  areaStore: AreaStore;
  planRegistry: PlanRegistry;
  aiDraftStore: AiDraftStore;
  suggestionStore: SuggestionStore;
  editLockRegistry: EditLockRegistry;
  ramifoldTools: RamifoldTools;
  projectFolder: string;
  /** `[ramifold]` error lines that would go to stderr. */
  errorLines: string[];
  close(): Promise<void>;
};

/** createHttpApp on 127.0.0.1 with a free port, a temp project folder and a minimal web build. */
export async function startTestApp(
  options: { projectFolder?: string; simulated?: boolean; agent?: Partial<ClaudeCodeAdapterOptions>; areaStore?: AreaStore } = {},
): Promise<TestApp> {
  const tmp = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-http-")));
  const webRoot = path.join(tmp, "web");
  await fsp.mkdir(path.join(webRoot, "assets"), { recursive: true });
  await fsp.writeFile(path.join(webRoot, "index.html"), "<!doctype html><title>Ramifold</title>");
  await fsp.writeFile(path.join(webRoot, "assets", "app.js"), "console.log(1);");
  const projectFolder = options.projectFolder ?? path.join(tmp, "project");
  await fsp.mkdir(projectFolder, { recursive: true });

  const simulated = options.simulated ?? false;
  // The check of Claude Code is done and positive: `connected` follows at once.
  const agent = { finding: { status: "ok", version: "2.1.300" } as const, whenChecked: () => Promise.resolve() };
  const editLockRegistry = new EditLockRegistry();
  const windowHub = new WindowHub({ instanceId: TEST_INSTANCE_ID, simulated, agent, editLockRegistry });
  const paths = areaPaths(projectFolder);
  const errorLines: string[] = [];
  const errorReporter = new ErrorReporter({
    terminal: { errorLine: (line) => errorLines.push(line) },
    clock: systemClock,
    errorLog: new ErrorLog(paths),
  });
  const areaStore = options.areaStore ?? new AreaStore(paths);
  const writeQueue = new WriteQueue(errorReporter);
  const planRegistry = new PlanRegistry({ areaStore, errorReporter, writeQueue });
  const consentService = new ConsentService({ areaStore, errorReporter });
  const agentGateway = new AgentGateway(new ClaudeCodeAdapter({ command: FAKE_CLAUDE_COMMAND, ...options.agent }), {
    agentNotFound: () => undefined,
    agentTooOld: () => undefined,
  });
  const ramifoldTools = new RamifoldTools({ planRegistry, port: () => (app.server.address() as AddressInfo).port });
  const aiRequestCoordinator = new AiRequestCoordinator({
    projectFolder,
    planRegistry,
    consentService,
    ramifoldTools,
    agentGateway,
    areaStore,
    windowHub,
    errorReporter,
  });
  const chatService = new ChatService({ planRegistry, writeQueue, areaStore, aiRequestCoordinator, ramifoldTools, windowHub, agent: agentGateway, errorReporter });
  const aiDraftStore = new AiDraftStore();
  const suggestionStore = new SuggestionStore();
  const treeEditService = new TreeEditService({ planRegistry, aiDraftStore, suggestionStore, editLockRegistry, aiRequestCoordinator, areaStore });
  const suggestionService = new SuggestionService({
    planRegistry,
    areaStore,
    aiRequestCoordinator,
    suggestionStore,
    treeEditService,
    agent: agentGateway,
  });
  const summaryService = new SummaryService({ planRegistry, areaStore, aiRequestCoordinator, agent: agentGateway, aiDraftStore, editLockRegistry });
  const app = createHttpApp({
    instance: { instanceId: TEST_INSTANCE_ID, projectFolder, simulated, ramifoldVersion: "0.0.0-dev" },
    windowHub,
    ramifoldTools,
    planService: new PlanService({
      planRegistry,
      treeEditService,
      resultService: new ResultService({ planRegistry, aiDraftStore, editLockRegistry }),
      resultChangeService: new ResultChangeService({ planRegistry, chatService, aiDraftStore, editLockRegistry }),
      consentService,
      aiRequestCoordinator,
      chatService,
      suggestionService,
      summaryService,
      aiDraftStore,
      editLockRegistry,
      exportService: new ExportService({ planRegistry, writeQueue, areaStore }),
    }),
    errorReporter,
    webRoot,
  });
  await app.listen({ host: "127.0.0.1", port: 0 });
  const port = (app.server.address() as AddressInfo).port;
  return {
    app,
    port,
    host: `127.0.0.1:${port}`,
    windowHub,
    aiRequestCoordinator,
    areaStore,
    planRegistry,
    aiDraftStore,
    suggestionStore,
    editLockRegistry,
    ramifoldTools,
    projectFolder,
    errorLines,
    close: async () => {
      await aiRequestCoordinator.stopForShutdown();
      await app.close();
      await fsp.rm(tmp, { recursive: true, force: true });
    },
  };
}
