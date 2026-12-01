import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Result endpoints (TechSpec 2.5): save a result and end an edit (`DELETE …/result-lock`, so far only discarding the
 * AI draft). Taking and checking the lock of a window follow with feature #12.
 */
export function registerResultRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/results", async (request, reply) =>
    reply.code(201).send(await deps.planService.saveResult(request.params.planId, request.params.nodeId, request.body)),
  );
  app.delete<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/result-lock", (request) =>
    deps.planService.releaseResultLock(request.params.planId, request.params.nodeId, request.body),
  );
}
