import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Summary endpoint (TechSpec 2.10): request the summary of a node; `202` once the run has started. The requesting
 * window comes from the header `X-Ramifold-Window` (checked by requestGuard).
 */
export function registerSummaryRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/summary/request", async (request, reply) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return reply.code(202).send(await deps.planService.requestSummary(request.params.planId, request.params.nodeId, windowId, request.body));
  });
}
