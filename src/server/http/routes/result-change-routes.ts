import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

type ChangeParams = { Params: { planId: string; nodeId: string; id: string } };

/**
 * Apply or discard a change of the result that the AI proposed (#547). The requesting window comes from the header
 * `X-Ramifold-Window` (checked by requestGuard).
 */
export function registerResultChangeRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<ChangeParams>("/api/plans/:planId/nodes/:nodeId/result-changes/:id/apply", (request) => {
    const { planId, nodeId, id } = request.params;
    const windowId = String(request.headers["x-ramifold-window"]);
    return deps.planService.applyResultChange(planId, nodeId, id, windowId, request.body);
  });
  app.post<ChangeParams>("/api/plans/:planId/nodes/:nodeId/result-changes/:id/discard", (request) => {
    const { planId, nodeId, id } = request.params;
    return deps.planService.discardResultChange(planId, nodeId, id, request.body);
  });
}
