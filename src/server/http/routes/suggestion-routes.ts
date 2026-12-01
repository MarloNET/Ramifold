import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Suggestion endpoints (TechSpec 2.9): request sub-item suggestions; `202` once the run has started. The requesting
 * window comes from the header `X-Ramifold-Window` (checked by requestGuard). Accept and discard follow with their tasks.
 */
export function registerSuggestionRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string; nodeId: string } }>(
    "/api/plans/:planId/nodes/:nodeId/suggestions/request",
    async (request, reply) => {
      const windowId = String(request.headers["x-ramifold-window"]);
      const { planId, nodeId } = request.params;
      return reply.code(202).send(await deps.planService.requestSuggestions(planId, nodeId, windowId, request.body));
    },
  );
}
