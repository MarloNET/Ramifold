import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Result endpoints (TechSpec 2.5): save a result, take the lock of a result before UI-004 opens, check it ("Check
 * again") and end an edit (`DELETE …/result-lock`: frees the lock, optionally discards the AI draft). The requesting
 * window comes from the header `X-Ramifold-Window` (checked by requestGuard).
 */
export function registerResultRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/results", async (request, reply) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return reply.code(201).send(await deps.planService.saveResult(request.params.planId, request.params.nodeId, windowId, request.body));
  });
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/result-lock", (request) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return deps.planService.acquireResultLock(request.params.planId, request.params.nodeId, windowId, request.body);
  });
  app.get<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/result-lock", (request) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return deps.planService.getResultLock(request.params.planId, request.params.nodeId, windowId);
  });
  app.delete<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/result-lock", (request) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return deps.planService.releaseResultLock(request.params.planId, request.params.nodeId, windowId, request.body);
  });
}
