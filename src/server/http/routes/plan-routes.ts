import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Plan endpoints (TechSpec 2.3): list, create and open. */
export function registerPlanRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.get("/api/plans", () => deps.planService.listPlans());
  app.post("/api/plans", async (request, reply) => reply.code(201).send(await deps.planService.createPlan(request.body)));
  app.get<{ Params: { planId: string } }>("/api/plans/:planId", (request) =>
    deps.planService.openPlan(request.params.planId),
  );
}
