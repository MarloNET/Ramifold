import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { QUESTION_LIMITS } from "../../../shared/validation-rules";
import { errorClassOf, type ErrorReporter } from "../../observability/error-reporter";
import { toHttpError } from "../http-error-mapper";

// POST /mcp (#547, ADR-009): the running AI request reaches the tools of Ramifold here. The used part of MCP over HTTP
// (JSON answers, no stream, no session). `requestGuard` has checked the Host; this route checks Origin and token itself,
// because Claude Code sends none of the headers of a window.

/** The access of the running AI request; implemented by RamifoldTools, `http` does not know `plan`. */
export type McpTools = {
  accepts(token: string): boolean;
  call(token: string, name: ToolName, input: unknown): Promise<{ isError: boolean; text: string }>;
};

const rpcRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  /** Missing in a notification. */
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).default({}),
});

/** The rule "exactly one of both" is only in the description: the Claude API refuses `oneOf` at the top of a schema. */
const PROPOSE_RESULT_CHANGE = {
  name: "propose_result_change" as const,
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

const { maxQuestions, minOptions, maxOptions } = QUESTION_LIMITS;
const line = (maxLength: number, description: string) => ({ type: "string", minLength: 1, maxLength, description });
const ASK_QUESTIONS = {
  name: "ask_questions" as const,
  description:
    `Ask the planner 1 to ${maxQuestions} questions with ${minOptions} to ${maxOptions} options each, which they answer with a click in Ramifold. Put all questions that do not depend on ` +
    "each other into one call; ask a question that depends on an answer later. Call it only if you need a decision or " +
    "information that changes your further work, never instead of answering a question of the planner about facts, costs or your opinion, never to ask whether you should continue, for suggested " +
    "sub-items or for a summary. It does not wait: the planner sees the questions below your answer, and the answers come with a " +
    `later message. Set multiSelect to true if several options can apply together, for example equipment; otherwise false. Mark what you would choose as recommended, put it first and say why in its description: exactly one option, with multiSelect one or more. Every question and every label of a question must be different. Do not add an option for an own answer; Ramifold adds it. All texts are one line of plain text, at most: question ${QUESTION_LIMITS.question}, label ${QUESTION_LIMITS.label}, description ` +
    `${QUESTION_LIMITS.description} characters. The last accepted call counts.`,
  inputSchema: {
    type: "object",
    properties: {
      questions: {
        type: "array",
        minItems: 1,
        maxItems: maxQuestions,
        description: "All questions that do not depend on each other.",
        items: {
          type: "object",
          properties: {
            question: line(QUESTION_LIMITS.question, "The question, in the language of the planner."),
            multiSelect: { type: "boolean", description: "true if several options can apply together, otherwise false." },
            options: {
              type: "array",
              minItems: minOptions,
              maxItems: maxOptions,
              description: "Options that really differ, what you recommend first.",
              items: {
                type: "object",
                properties: {
                  label: line(QUESTION_LIMITS.label, "Short title of the option."),
                  description: line(QUESTION_LIMITS.description, "One sentence that explains the option."),
                  recommended: { type: "boolean", description: "true for what you would choose: exactly one option, with multiSelect one or more." },
                },
                required: ["label", "description", "recommended"],
                additionalProperties: false,
              },
            },
          },
          required: ["question", "multiSelect", "options"],
          additionalProperties: false,
        },
      },
    },
    required: ["questions"],
    additionalProperties: false,
  },
};

const TOOLS = [PROPOSE_RESULT_CHANGE, ASK_QUESTIONS];
type ToolName = (typeof TOOLS)[number]["name"];

const FAILED: Record<ToolName, string> = {
  propose_result_change: "Ramifold could not process the call. The result was not changed. Tell the planner.",
  ask_questions: "Ramifold could not process the call. Ask your questions in plain text.",
};

export function registerMcpRoute(
  app: FastifyInstance,
  deps: { ramifoldTools: McpTools; instance: { ramifoldVersion: string }; errorReporter: Pick<ErrorReporter, "report"> },
): void {
  const callTool = async (token: string, name: ToolName, input: unknown) => {
    try {
      return await deps.ramifoldTools.call(token, name, input);
    } catch (error) {
      if (toHttpError(error).body.error.code === "internal_error") {
        await deps.errorReporter.report({ kind: "internal_error", detail: errorClassOf(error) });
      }
      return { isError: true, text: FAILED[name] };
    }
  };

  app.route({
    method: ["GET", "POST", "DELETE"],
    url: "/mcp",
    // Before the body is read.
    onRequest: async (request, reply) => {
      // Only browsers send an Origin, and no page may use this route, not even the one of Ramifold.
      if (request.headers.origin !== undefined) return reply.code(403).send();
      if (!deps.ramifoldTools.accepts(tokenOf(request))) return reply.code(401).send();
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
          return result({ tools: TOOLS });
        case "tools/call": {
          const tool = TOOLS.find(({ name }) => name === params.name);
          if (tool === undefined) return error(-32602, "Unknown tool");
          const { isError, text } = await callTool(tokenOf(request), tool.name, params.arguments);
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
