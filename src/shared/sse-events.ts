import { z } from "zod";

import { CAUSE_CODES } from "./codes";

// Server-sent events of GET /api/events (TechSpec 2.0): `connected`, `ai_request_started` and `ai_request_finished`
// (F-06), and `ai_chunk` with the text parts of a chat answer, only to the requesting window (F-07, CC-07).

export const aiRequestInfoSchema = z.object({
  requestId: z.string(),
  planId: z.string(),
  nodeId: z.string(),
  nodeNumber: z.string().nullable(),
  nodeTitle: z.string(),
  kind: z.enum(["chat", "suggest", "summarize"]),
});
export type AiRequestInfo = z.infer<typeof aiRequestInfoSchema>;

/** Finding about the agent (TechSpec 2.6); `checking` until the first check is done. */
export const agentFindingSchema = z.object({
  status: z.enum(["ok", "not_found", "too_old", "checking"]),
  version: z.string().nullable(),
});
export type AgentFindingDto = z.infer<typeof agentFindingSchema>;

export const connectedEventSchema = z.object({
  instanceId: z.uuid(),
  windowId: z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/),
  aiRequest: aiRequestInfoSchema.nullable(),
  agent: agentFindingSchema,
  simulated: z.boolean(),
});
export type ConnectedEvent = z.infer<typeof connectedEventSchema>;

/** End of an AI request, to all windows (TechSpec 2.0, 2.6); without contents. */
export const aiRequestFinishedEventSchema = z.object({
  requestId: z.string(),
  planId: z.string(),
  nodeId: z.string(),
  kind: aiRequestInfoSchema.shape.kind,
  outcome: z.enum(["complete", "incomplete", "aborted", "not_sent", "failed"]),
  cause: z.enum(CAUSE_CODES).nullable(),
  saved: z.boolean(),
  reason: z.literal("node_deleted").nullable(),
});
export type AiRequestFinishedEvent = z.infer<typeof aiRequestFinishedEventSchema>;

/**
 * One text part of the running chat answer `messageId`, only to the window that started the request (TechSpec 2.0,
 * 2.7); `seq` counts the parts of the request from 1, `saved: false` once the parts are no longer written (MSG-012).
 */
export const aiChunkEventSchema = z.object({
  requestId: z.string(),
  messageId: z.string(),
  seq: z.number().int().positive(),
  text: z.string(),
  saved: z.boolean(),
});
export type AiChunkEvent = z.infer<typeof aiChunkEventSchema>;

export const SSE_EVENT_CONNECTED = "connected";
export const SSE_EVENT_AI_REQUEST_STARTED = "ai_request_started";
export const SSE_EVENT_AI_REQUEST_FINISHED = "ai_request_finished";
export const SSE_EVENT_AI_CHUNK = "ai_chunk";

/** Serializes one event in the SSE wire format: `event: <name>` and `data: <JSON>`. */
export function formatSseEvent(name: string, data: unknown): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}
