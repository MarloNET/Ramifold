import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Export endpoint (TechSpec 2.13): writes `.ramifold/plans/<planId>/PLAN.md` anew; `200 {relativePath, exportedAt}`. */
export function registerExportRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string } }>("/api/plans/:planId/export", (request) =>
    deps.planService.exportPlan(request.params.planId, request.body),
  );
}
