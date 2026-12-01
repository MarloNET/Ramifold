import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Context endpoint (TechSpec 2.8, F-08): the text of the next chat message of a node, built anew on every call. */
export function registerContextRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.get<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/context", (request) =>
    deps.planService.previewContext(request.params.planId, request.params.nodeId),
  );
}
