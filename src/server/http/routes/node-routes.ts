import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Node endpoints (TechSpec 2.4): create, rename, change the objective of and open a node. Moving and deleting follow with their tasks. */
export function registerNodeRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string } }>("/api/plans/:planId/nodes", async (request, reply) =>
    reply.code(201).send(await deps.planService.addNode(request.params.planId, request.body)),
  );
  app.patch<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId", (request) =>
    deps.planService.updateNode(request.params.planId, request.params.nodeId, request.body),
  );
  app.get<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId", (request) =>
    deps.planService.openNode(request.params.planId, request.params.nodeId),
  );
}
