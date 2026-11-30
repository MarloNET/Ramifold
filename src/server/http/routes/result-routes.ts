import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Result endpoints (TechSpec 2.5): save a result. The result lock endpoints follow with their tasks. */
export function registerResultRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/results", async (request, reply) =>
    reply.code(201).send(await deps.planService.saveResult(request.params.planId, request.params.nodeId, request.body)),
  );
}
