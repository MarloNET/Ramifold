import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { version as ramifoldVersion } from "../../package.json";
import { resolveAgentCommand } from "./agent/agent-command";
import { AgentGateway } from "./agent/agent-gateway";
import { ClaudeCodeAdapter } from "./agent/claude-code/claude-code-adapter";
import { AreaInitializer } from "./area/area-initializer";
import { areaPaths } from "./area/area-paths";
import { AreaStore } from "./area/area-store";
import { ErrorLog } from "./area/error-log";
import { WriteQueue } from "./area/write-queue";
import { parseStartArgs } from "./cli/parse-start-args";
import { TerminalOutput } from "./cli/terminal-output";
import { systemClock } from "./clock";
import { WindowHub } from "./events/window-hub";
import { createHttpApp } from "./http/create-http-app";
import { ErrorReporter } from "./observability/error-reporter";
import { AiDraftStore } from "./plan/ai-draft-store";
import { AiRequestCoordinator } from "./plan/ai-request-coordinator";
import { ChatService } from "./plan/chat-service";
import { ConsentService } from "./plan/consent-service";
import { EditLockRegistry } from "./plan/edit-lock-registry";
import { ExportService } from "./plan/export-service";
import { PlanService } from "./plan/plan-service";
import { TreeEditService } from "./plan/tree-edit-service";
import { PlanRegistry } from "./plan/plan-registry";
import { ResultChangeService } from "./plan/result-change-service";
import { RamifoldTools } from "./plan/ramifold-tools";
import { ResultService } from "./plan/result-service";
import { SuggestionService } from "./plan/suggestion-service";
import { SuggestionStore } from "./plan/suggestion-store";
import { SummaryService } from "./plan/summary-service";
import { InstanceGuard } from "./startup/instance-guard";
import { InstanceLock } from "./startup/instance-lock";
import { RunningInstanceProbe } from "./startup/running-instance-probe";
import { ShutdownController } from "./startup/shutdown-controller";

// Composition root (TechSpec 4.3, 4.4): only creates and wires services, then starts.

process.title = "ramifold-server";

const fakeClaudeScript = fileURLToPath(new URL("../../tools/fake-claude/fake-claude.mjs", import.meta.url));
const agentCommand = resolveAgentCommand(process.env, fakeClaudeScript);
const options = { ...parseStartArgs(process.argv.slice(2), process.env, process.cwd()), simulated: agentCommand.simulated };
const instanceId = randomUUID();
const webRoot = fileURLToPath(new URL("../web", import.meta.url));
const terminal = new TerminalOutput();
const agentGateway = new AgentGateway(new ClaudeCodeAdapter({ command: agentCommand.command }), terminal);
const createErrorReporter = (projectFolder: string) =>
  new ErrorReporter({ terminal, clock: systemClock, errorLog: new ErrorLog(areaPaths(projectFolder)) });

// Services of the running instance, created with the HTTP server; the orderly shutdown and the start need them.
let services: { areaStore: AreaStore; aiRequestCoordinator: AiRequestCoordinator } | null = null;

const guard = new InstanceGuard({
  terminal,
  openHttp: (projectFolder) => {
    const editLockRegistry = new EditLockRegistry(systemClock);
    const windowHub = new WindowHub({ instanceId, simulated: options.simulated, agent: agentGateway, editLockRegistry });
    const areaStore = new AreaStore(areaPaths(projectFolder));
    const errorReporter = createErrorReporter(projectFolder);
    const writeQueue = new WriteQueue(errorReporter);
    const planRegistry = new PlanRegistry({ areaStore, errorReporter, writeQueue, clock: systemClock });
    const consentService = new ConsentService({ areaStore, errorReporter, clock: systemClock });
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
      clock: systemClock,
    });
    const chatService = new ChatService({
      planRegistry,
      writeQueue,
      areaStore,
      aiRequestCoordinator,
      ramifoldTools,
      windowHub,
      agent: agentGateway,
      errorReporter,
      clock: systemClock,
    });
    const aiDraftStore = new AiDraftStore();
    const suggestionStore = new SuggestionStore();
    const treeEditService = new TreeEditService({
      planRegistry,
      aiDraftStore,
      suggestionStore,
      editLockRegistry,
      aiRequestCoordinator,
      areaStore,
      clock: systemClock,
    });
    const suggestionService = new SuggestionService({
      planRegistry,
      areaStore,
      aiRequestCoordinator,
      suggestionStore,
      treeEditService,
      agent: agentGateway,
    });
    const summaryService = new SummaryService({
      planRegistry,
      areaStore,
      aiRequestCoordinator,
      agent: agentGateway,
      aiDraftStore,
      editLockRegistry,
      clock: systemClock,
    });
    services = { areaStore, aiRequestCoordinator };
    const app = createHttpApp({
      instance: { instanceId, projectFolder, simulated: options.simulated, ramifoldVersion },
      windowHub,
      ramifoldTools,
      planService: new PlanService({
        planRegistry,
        treeEditService,
        resultService: new ResultService({ planRegistry, aiDraftStore, editLockRegistry, clock: systemClock }),
        resultChangeService: new ResultChangeService({ planRegistry, chatService, aiDraftStore, editLockRegistry, clock: systemClock }),
        consentService,
        aiRequestCoordinator,
        chatService,
        suggestionService,
        summaryService,
        aiDraftStore,
        editLockRegistry,
        exportService: new ExportService({ planRegistry, writeQueue, areaStore, clock: systemClock }),
      }),
      errorReporter,
      webRoot,
    });
    return {
      listen: async (port) => {
        await app.listen({ host: "127.0.0.1", port });
        return (app.server.address() as AddressInfo).port;
      },
      close: async () => {
        const closed = app.close();
        // Open SSE streams would keep the server open; ending them closes the streams of all windows.
        app.server.closeAllConnections();
        await closed;
      },
    };
  },
  createAreaInitializer: (projectFolder) => new AreaInitializer(areaPaths(projectFolder), systemClock),
  createInstanceLock: (projectFolder) =>
    new InstanceLock({
      store: new AreaStore(areaPaths(projectFolder)),
      clock: systemClock,
      instanceId,
      projectFolder,
      pid: process.pid,
    }),
  probe: new RunningInstanceProbe(),
  createErrorReporter,
  onRunning: async ({ http, lock }) => {
    const running = services!;
    new ShutdownController({
      stopAiRequest: () => running.aiRequestCoordinator.stopForShutdown(),
      closeHttp: () => http.close(),
      releaseLock: () => lock.release(),
    }).install();
    await running.areaStore.clearTempDir();
  },
});

const result = await guard.start(options);
if (result.status === "aborted") process.exitCode = 1;
else void agentGateway.checkAtStartup();
