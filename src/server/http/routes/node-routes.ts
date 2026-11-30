import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Node endpoints (TechSpec 2.4): open a node. Creating, changing, moving and deleting follow with their tasks. */
export function registerNodeRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.get<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId", (request) =>
    deps.planService.openNode(request.params.planId, request.params.nodeId),
  );
}
