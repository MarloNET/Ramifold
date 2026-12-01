import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * AI request endpoints (TechSpec 2.6): only the abort. A request is started by the chat, suggestion and summary routes.
 */
export function registerAiRequestRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { requestId: string } }>("/api/ai-requests/:requestId/abort", (request) =>
    deps.planService.abortAiRequest(request.params.requestId, request.body),
  );
}
