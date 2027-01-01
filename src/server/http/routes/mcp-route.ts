import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { errorClassOf, type ErrorReporter } from "../../observability/error-reporter";
import { toHttpError } from "../http-error-mapper";

// POST /mcp (#547, ADR-009): the running AI request reaches its only Ramifold tool here. The used part of MCP over HTTP
// (JSON answers, no stream, no session). `requestGuard` has checked the Host; this route checks Origin and token itself,
// because Claude Code sends none of the headers of a window.

/** The access of the running AI request; implemented by ResultChangeTool, `http` does not know `plan`. */
export type McpResultTool = {
  accepts(token: string): boolean;
  call(token: string, input: unknown): Promise<{ isError: boolean; text: string }>;
};

const rpcRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  /** Missing in a notification. */
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).default({}),
});

/** The rule "exactly one of both" is only in the description: the Claude API refuses `oneOf` at the top of a schema. */
const TOOL = {
  name: "propose_result_change",
  description:
    "Propose a change of the result of the current node in Ramifold. Call it only if the planner asks you to change, extend, shorten or write " +
    "this result, never for a question or discussion, suggested sub-items or a summary. It saves nothing: the planner sees your proposal after " +
    "your answer and decides. Pass exactly one of edits and content. Every call starts from the current result; the last accepted call counts.",
  inputSchema: {
    type: "object",
    properties: {
      edits: {
        type: "array",
        minItems: 1,
        description: "Targeted replacements, applied one after another. Everything else stays as it is.",
        items: {
          type: "object",
          properties: {
            oldText: { type: "string", description: "Text to replace; it must occur exactly once in the result." },
            newText: { type: "string", description: "The text that replaces it." },
          },
          required: ["oldText", "newText"],
          additionalProperties: false,
        },
      },
      content: {
        type: "string",
        description: "The whole new result as Markdown; only if there is no result yet or the planner wants a complete rewrite.",
      },
    },
    additionalProperties: false,
  },
};

const FAILED = { isError: true, text: "Ramifold could not process the call. The result was not changed. Tell the planner." };

export function registerMcpRoute(
  app: FastifyInstance,
  deps: { resultTool: McpResultTool; instance: { ramifoldVersion: string }; errorReporter: Pick<ErrorReporter, "report"> },
): void {
  const callTool = async (token: string, input: unknown) => {
    try {
      return await deps.resultTool.call(token, input);
    } catch (error) {
      if (toHttpError(error).body.error.code === "internal_error") {
        await deps.errorReporter.report({ kind: "internal_error", detail: errorClassOf(error) });
      }
      return FAILED;
    }
  };

  app.route({
    method: ["GET", "POST", "DELETE"],
    url: "/mcp",
    // Before the body is read.
    onRequest: async (request, reply) => {
      // Only browsers send an Origin, and no page may use this route, not even the one of Ramifold.
      if (request.headers.origin !== undefined) return reply.code(403).send();
      if (!deps.resultTool.accepts(tokenOf(request))) return reply.code(401).send();
      if (request.method !== "POST") return reply.code(405).header("Allow", "POST").send();
    },
    handler: async (request, reply) => {
      const message = rpcRequestSchema.safeParse(request.body);
      if (!message.success) return reply.code(400).send({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } });
      const { id, method, params } = message.data;
      if (id === undefined) return reply.code(202).send();
      const result = (value: unknown) => ({ jsonrpc: "2.0", id, result: value });
      const error = (code: number, text: string) => ({ jsonrpc: "2.0", id, error: { code, message: text } });
      switch (method) {
        case "initialize":
          return result({
            protocolVersion: params.protocolVersion,
            capabilities: { tools: {} },
            serverInfo: { name: "ramifold", version: deps.instance.ramifoldVersion },
          });
        case "tools/list":
          return result({ tools: [TOOL] });
        case "tools/call": {
          if (params.name !== TOOL.name) return error(-32602, "Unknown tool");
          const { isError, text } = await callTool(tokenOf(request), params.arguments);
          return result({ content: [{ type: "text", text }], isError });
        }
        default:
          return error(-32601, "Method not found");
      }
    },
  });
}

/** The token of `Authorization: Bearer <token>`; empty, and so never accepted, in any other form. */
function tokenOf(request: FastifyRequest): string {
  return /^Bearer (\S+)$/i.exec(request.headers.authorization ?? "")?.[1] ?? "";
}
