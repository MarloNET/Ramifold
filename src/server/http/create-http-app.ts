import type { AddressInfo } from "node:net";
import Fastify, { type FastifyInstance } from "fastify";
import type { WindowHub } from "../events/window-hub";
import { errorClassOf, type ErrorReporter } from "../observability/error-reporter";
import type { PlanService } from "../plan/plan-service";
import { BODY_LIMIT_BYTES, errorBody, toHttpError } from "./http-error-mapper";
import { IdempotencyCache, registerIdempotency } from "./idempotency-cache";
import { requestGuard } from "./request-guard";
import { registerAiRequestRoutes } from "./routes/ai-request-routes";
import { registerChatRoutes } from "./routes/chat-routes";
import { registerConsentRoutes } from "./routes/consent-routes";
import { registerContextRoutes } from "./routes/context-routes";
import { registerEventRoutes } from "./routes/event-routes";
import { registerExportRoutes } from "./routes/export-routes";
import { registerInstanceRoutes, type InstanceDeps } from "./routes/instance-routes";
import { registerMcpRoute, type McpResultTool } from "./routes/mcp-route";
import { registerNodeRoutes } from "./routes/node-routes";
import { registerPlanRoutes } from "./routes/plan-routes";
import { registerResultChangeRoutes } from "./routes/result-change-routes";
import { registerResultRoutes } from "./routes/result-routes";
import { registerSuggestionRoutes } from "./routes/suggestion-routes";
import { registerSummaryRoutes } from "./routes/summary-routes";
import { isApiRequest, securityHeaders } from "./security-headers";
import { staticAssets } from "./static-assets";

export type HttpAppDeps = {
  instance: InstanceDeps;
  windowHub: WindowHub;
  planService: PlanService;
  /** The tool of the running AI request behind /mcp (#547). */
  resultTool: McpResultTool;
  /** Reports `internal_error` for every `500 internal_error` answer (TechSpec 2.14, v0.24, N-25). */
  errorReporter: Pick<ErrorReporter, "report">;
  /** Folder of the web-ui build (dist/web). */
  webRoot: string;
};

/** Creates the Fastify app with hooks and routes (TechSpec 2.2). */
export function createHttpApp(deps: HttpAppDeps): FastifyInstance {
  const app = Fastify({ logger: false, bodyLimit: BODY_LIMIT_BYTES });

  app.addHook("onRequest", securityHeaders());
  app.addHook(
    "onRequest",
    requestGuard({
      instanceId: deps.instance.instanceId,
      port: () => (app.server.address() as AddressInfo | null)?.port ?? -1,
      isOpenWindow: (windowId) => deps.windowHub.isOpen(windowId),
    }),
  );
  // After requestGuard: rejected requests never reach the cache (TechSpec 2.0 "Idempotenz").
  registerIdempotency(app, new IdempotencyCache());
  // The only place that reports an unexpected error ending in an answer: once per request, before the answer is sent
  // (TechSpec 2.14 "Wer `internal_error` meldet", v0.24, N-25). A repetition is answered by IdempotencyCache before.
  app.setErrorHandler(async (error, _request, reply) => {
    const { statusCode, body } = toHttpError(error);
    if (body.error.code === "internal_error") await deps.errorReporter.report({ kind: "internal_error", detail: errorClassOf(error) });
    return reply.code(statusCode).send(body);
  });
  // Unknown route under /api (TechSpec 2.0, v0.11, N-01): runs after requestGuard; no terminal line, no log entry.
  // Other paths keep the body of the Fastify default.
  app.setNotFoundHandler((request, reply) => {
    if (isApiRequest(request)) return reply.code(404).send(errorBody("route_not_found"));
    return reply
      .code(404)
      .send({ message: `Route ${request.method}:${request.url} not found`, error: "Not Found", statusCode: 404 });
  });

  // Route modules: one line per module, alphabetical (TechSpec 4.4).
  registerAiRequestRoutes(app, deps);
  registerChatRoutes(app, deps);
  registerConsentRoutes(app, deps);
  registerContextRoutes(app, deps);
  registerEventRoutes(app, deps);
  registerExportRoutes(app, deps);
  registerInstanceRoutes(app, deps);
  registerMcpRoute(app, deps);
  registerNodeRoutes(app, deps);
  registerPlanRoutes(app, deps);
  registerResultChangeRoutes(app, deps);
  registerResultRoutes(app, deps);
  registerSuggestionRoutes(app, deps);
  registerSummaryRoutes(app, deps);

  app.register((instance) => staticAssets(instance, deps.webRoot));
  return app;
}
