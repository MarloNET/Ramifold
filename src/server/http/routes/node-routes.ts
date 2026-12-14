import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Node endpoints (TechSpec 2.4): create, rename, change the objective of, move, open and delete a node. Opening answers
 * with `resultLock` from the view of the window in the header `X-Ramifold-Window` (TechSpec 2.5).
 */
export function registerNodeRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string } }>("/api/plans/:planId/nodes", async (request, reply) =>
    reply.code(201).send(await deps.planService.addNode(request.params.planId, request.body)),
  );
  app.patch<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId", (request) =>
    deps.planService.updateNode(request.params.planId, request.params.nodeId, request.body),
  );
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/move", (request) =>
    deps.planService.moveNode(request.params.planId, request.params.nodeId, request.body),
  );
  app.get<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId", (request) =>
    deps.planService.openNode(request.params.planId, request.params.nodeId, String(request.headers["x-ramifold-window"])),
  );
  app.get<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/deletion-impact", (request) =>
    deps.planService.getDeletionImpact(request.params.planId, request.params.nodeId),
  );
  app.delete<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId", (request) =>
    deps.planService.deleteNode(request.params.planId, request.params.nodeId, request.body),
  );
}
