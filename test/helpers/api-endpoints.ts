// All API endpoints of the tables in TechSpec 2.2 to 2.13, with a body that would change data if a request got
// through (REQ-057, REQ-058 proofs). Keep in sync with the TechSpec when an endpoint is added.

export type ApiEndpoint = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
};

export type EndpointIds = { planId: string; nodeId: string; requestId: string; messageId: string };

export function apiEndpoints({ planId, nodeId, requestId, messageId }: EndpointIds): ApiEndpoint[] {
  const plan = `/api/plans/${planId}`;
  const node = `${plan}/nodes/${nodeId}`;
  return [
    // 2.2
    { method: "GET", path: "/api/instance" },
    { method: "GET", path: "/api/events" },
    // 2.3
    { method: "GET", path: "/api/plans" },
    { method: "POST", path: "/api/plans", body: { title: "Attack", objective: "" } },
    { method: "GET", path: plan },
    // 2.4
    { method: "POST", path: `${plan}/nodes`, body: { parentId: nodeId, title: "Attack", objective: "" } },
    { method: "PATCH", path: node, body: { title: "Attack" } },
    { method: "POST", path: `${node}/move`, body: { direction: "down" } },
    { method: "GET", path: `${node}/deletion-impact` },
    { method: "DELETE", path: node, body: {} },
    { method: "GET", path: node },
    // 2.5
    { method: "POST", path: `${node}/result-lock`, body: {} },
    { method: "GET", path: `${node}/result-lock` },
    { method: "DELETE", path: `${node}/result-lock`, body: { discardAiDraftId: null } },
    { method: "POST", path: `${node}/results`, body: { status: "fixed", content: "Attack", basis: "empty", aiDraftId: null } },
    // 2.6, 2.7
    { method: "POST", path: `${node}/chat/messages`, body: { text: "Attack" } },
    { method: "POST", path: `${node}/chat/resend`, body: { messageId } },
    { method: "POST", path: `${node}/chat/answers`, body: { questionsId: messageId, answers: [{ selected: [0], own: null }] } },
    { method: "POST", path: `/api/ai-requests/${requestId}/abort`, body: {} },
    // 2.8
    { method: "GET", path: `${node}/context` },
    // 2.9
    { method: "POST", path: `${node}/suggestions/request`, body: {} },
    { method: "POST", path: `${node}/suggestions/accept`, body: { items: [{ suggestionId: requestId, title: "Attack", objective: "" }] } },
    { method: "POST", path: `${node}/suggestions/discard`, body: { suggestionIds: [requestId] } },
    // 2.10
    { method: "POST", path: `${node}/summary/request`, body: { replaceConfirmed: true } },
    // 2.11
    { method: "GET", path: "/api/consent" },
    { method: "PUT", path: "/api/consent", body: { confirmed: true } },
    // 2.13
    { method: "POST", path: `${plan}/export`, body: {} },
  ];
}
