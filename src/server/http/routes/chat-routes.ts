import type { FastifyInstance } from "fastify";
import type { PlanService } from "../../plan/plan-service";

/**
 * Chat endpoints (TechSpec 2.7): send a message; `202` once the run has started. The sending window comes from the
 * header `X-Ramifold-Window` (checked by requestGuard); send a question again ("Send again");
 * answer the questions of the AI (#558).
 */
export function registerChatRoutes(app: FastifyInstance, deps: { planService: PlanService }): void {
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/chat/messages", async (request, reply) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return reply.code(202).send(await deps.planService.sendChatMessage(request.params.planId, request.params.nodeId, windowId, request.body));
  });
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/chat/resend", async (request, reply) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return reply.code(202).send(await deps.planService.resendChatMessage(request.params.planId, request.params.nodeId, windowId, request.body));
  });
  app.post<{ Params: { planId: string; nodeId: string } }>("/api/plans/:planId/nodes/:nodeId/chat/answers", async (request, reply) => {
    const windowId = String(request.headers["x-ramifold-window"]);
    return reply.code(202).send(await deps.planService.sendChatAnswers(request.params.planId, request.params.nodeId, windowId, request.body));
  });
}
