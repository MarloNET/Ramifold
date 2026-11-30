import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/** Consent endpoints (TechSpec 2.11): read and store the confirmation of the data notice. */
export function registerConsentRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.get("/api/consent", () => deps.planService.getConsent());
  app.put("/api/consent", (request) => deps.planService.confirmConsent(request.body));
}
