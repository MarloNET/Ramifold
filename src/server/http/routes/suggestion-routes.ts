import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Suggestion endpoints (TechSpec 2.9): request sub-item suggestions, `202` once the run has started (the requesting
 * window comes from the header `X-Ramifold-Window`, checked by requestGuard); accept suggestions as nodes, `201`;
 * discard suggestions, `200` with the open rest.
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
  app.post<{ Params: { planId: string; nodeId: string } }>(
    "/api/plans/:planId/nodes/:nodeId/suggestions/accept",
    async (request, reply) => {
      const { planId, nodeId } = request.params;
      return reply.code(201).send(await deps.planService.acceptSuggestions(planId, nodeId, request.body));
    },
  );
  app.post<{ Params: { planId: string; nodeId: string } }>(
    "/api/plans/:planId/nodes/:nodeId/suggestions/discard",
    async (request) => {
      const { planId, nodeId } = request.params;
      return deps.planService.discardSuggestions(planId, nodeId, request.body);
    },
  );
}
