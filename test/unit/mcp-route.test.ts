import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONTEXT_RULES } from "../../src/server/context/context-rules";
import { startTestApp, type TestApp } from "../helpers/http-app";
import { rawRequest } from "../helpers/raw-http";

// POST /mcp (#547): the check of the access and the used part of the MCP protocol.

const REQUEST = "01JDQ7Z8M3A6Y2W4X5V7T9R8Q1";
const ACCESS = { requestId: REQUEST, kind: "chat" as const, planId: "01JDQ7Z8M3A6Y2W4X5V7T9R8P1", nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1" };

let t: TestApp;
let token: string;
beforeEach(async () => {
  t = await startTestApp();
  token = t.ramifoldTools.open(ACCESS).token;
});
afterEach(() => t.close());

type Options = { method?: string; headers?: Record<string, string>; authorization?: string | null };
function send(body: unknown, { method = "POST", headers = {}, authorization = `Bearer ${token}` }: Options = {}) {
  return rawRequest(t.port, {
    method,
    path: "/mcp",
    headers: { host: t.host, "content-type": "application/json", ...(authorization === null ? {} : { authorization }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}
const rpc = (method: string, params?: unknown) => send({ jsonrpc: "2.0", id: 7, method, params });
const toolCall = (name: string, args: unknown) => rpc("tools/call", { name, arguments: args });

describe("access to /mcp (AC-22)", () => {
  it.each([
    ["no token", () => null],
    ["a wrong token", () => `Bearer ${"A".repeat(43)}`],
    ["an empty token", () => "Bearer "],
    ["another scheme", () => `Basic ${token}`],
  ])("%s is 401 with an empty body, before the body is read", async (_label, authorization) => {
    const call = vi.spyOn(t.ramifoldTools, "call");
    for (const body of [{ jsonrpc: "2.0", id: 1, method: "tools/call" }, "{broken"]) {
      expect(await send(body, { authorization: authorization() })).toMatchObject({ status: 401, body: "" });
    }
    expect(await send(undefined, { method: "GET", authorization: authorization() })).toMatchObject({ status: 401, body: "" });
    expect(call).not.toHaveBeenCalled();
  });

  it("the token of an ended request is 401", async () => {
    t.ramifoldTools.close(REQUEST);
    expect(await rpc("tools/list")).toMatchObject({ status: 401, body: "" });
  });

  it("any Origin is 403, also the own one and with a valid token", async () => {
    for (const origin of ["http://evil.example", `http://${t.host}`, "null"]) {
      expect((await send({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { headers: { origin } })).status).toBe(403);
    }
  });

  it("a foreign Host is 403 like everywhere", async () => {
    const response = await send({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { headers: { host: "evil.example" } });
    expect(response.status).toBe(403);
    expect(response.body).not.toMatch(/propose_result_change|ask_questions/);
  });
});

describe("MCP protocol", () => {
  const RECOMMENDED =
    "Set multiSelect to true if several options can apply together, for example equipment; otherwise false. Mark what you would choose as recommended, put it first and say why in its description: exactly one option, with multiSelect one or more.";
  const parsed = async (response: ReturnType<typeof rpc>) => {
    const { status, body } = await response;
    expect(status).toBe(200);
    return JSON.parse(body) as Record<string, unknown>;
  };

  it("initialize answers with the requested protocol version, the tools capability and the server", async () => {
    const params = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "claude-code", version: "2.1.358" } };
    expect(await parsed(rpc("initialize", params))).toEqual({
      jsonrpc: "2.0",
      id: 7,
      result: { protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "ramifold", version: "0.0.0-dev" } },
    });
  });

  it("a notification is 202 without a body and runs nothing", async () => {
    const call = vi.spyOn(t.ramifoldTools, "call");
    for (const method of ["notifications/initialized", "tools/call"]) {
      expect(await send({ jsonrpc: "2.0", method })).toMatchObject({ status: 202, body: "" });
    }
    expect(call).not.toHaveBeenCalled();
  });

  it("tools/list has exactly the two tools, whose descriptions name their limits", async () => {
    type Tool = { name: string; description: string; inputSchema: Record<string, unknown> };
    const { result } = (await parsed(rpc("tools/list"))) as { result: { tools: Tool[] } };
    expect(result.tools.map(({ name }) => name)).toEqual(["propose_result_change", "ask_questions"]);
    const [change, ask] = result.tools as [Tool, Tool];
    for (const { inputSchema } of [change, ask]) {
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
      // The Claude API refuses these at the top of a schema.
      for (const key of ["oneOf", "anyOf", "allOf"]) expect(inputSchema).not.toHaveProperty(key);
    }
    expect(change.description).toMatch(/only if the planner asks/);
    expect(change.description).toMatch(/exactly one of edits and content/);
    expect(JSON.stringify(change.inputSchema)).toMatch(/exactly once/);
    expect(Object.keys(change.inputSchema.properties as object)).toEqual(["edits", "content"]);

    expect(ask.description).toMatch(/1 to 4 questions with 2 to 4 options each/);
    expect(ask.description).toContain("Do not add an option for an own answer; Ramifold adds it.");
    // The same words as in the rules.
    for (const text of [ask.description, CONTEXT_RULES]) expect(text).toContain(RECOMMENDED);
    expect(ask.description).toMatch(/question 300, label 80, description 200 characters/);
    expect(ask.inputSchema).toMatchObject({
      required: ["questions"],
      properties: {
        questions: {
          minItems: 1,
          maxItems: 4,
          items: {
            required: ["question", "multiSelect", "options"],
            additionalProperties: false,
            properties: {
              question: { maxLength: 300 },
              multiSelect: { type: "boolean" },
              options: {
                minItems: 2,
                maxItems: 4,
                items: {
                  required: ["label", "description", "recommended"],
                  additionalProperties: false,
                  properties: { label: { maxLength: 80 }, description: { maxLength: 200 }, recommended: { type: "boolean" } },
                },
              },
            },
          },
        },
      },
    });
  });

  it.each(["propose_result_change", "ask_questions"])("tools/call of %s passes token, name and arguments on and answers with text and isError", async (name) => {
    const call = vi.spyOn(t.ramifoldTools, "call").mockResolvedValue({ isError: true, text: "Rejected" });
    expect(await parsed(toolCall(name, { content: "X" }))).toEqual({
      jsonrpc: "2.0",
      id: 7,
      result: { content: [{ type: "text", text: "Rejected" }], isError: true },
    });
    expect(call).toHaveBeenCalledExactlyOnceWith(token, name, { content: "X" });
  });

  it.each([
    ["propose_result_change", "Ramifold could not process the call. The result was not changed. Tell the planner."],
    ["ask_questions", "Ramifold could not process the call. Ask your questions in plain text."],
  ])("an unexpected error of %s is an isError answer without details and one internal_error", async (name, text) => {
    vi.spyOn(t.ramifoldTools, "call").mockRejectedValue(new TypeError(`secret ${token}`));
    expect(await parsed(toolCall(name, { content: "X" }))).toMatchObject({ result: { content: [{ type: "text", text }], isError: true } });
    expect(t.errorLines).toEqual([expect.stringMatching(/ internal_error TypeError$/)]);
  });

  it("another tool is an error and calls nothing", async () => {
    const call = vi.spyOn(t.ramifoldTools, "call");
    expect(await parsed(toolCall("save_result", {}))).toMatchObject({ id: 7, error: { code: -32602 } });
    expect(call).not.toHaveBeenCalled();
  });

  it.each(["server/discover", "resources/list", "toString"])("the unknown method %s is -32601 with HTTP 200", async (method) => {
    expect(await parsed(rpc(method))).toMatchObject({ jsonrpc: "2.0", id: 7, error: { code: -32601 } });
  });

  it.each([["an array", []], ["no method", { jsonrpc: "2.0", id: 1 }], ["a string", '"x"'], ["broken JSON", "{"]])(
    "%s as body is 400 and no internal error",
    async (_label, body) => {
      expect((await send(body)).status).toBe(400);
      expect(t.errorLines).toEqual([]);
    },
  );

  it.each(["GET", "DELETE"])("%s is 405", async (method) => {
    const response = await send(undefined, { method });
    expect(response).toMatchObject({ status: 405, headers: { allow: "POST" } });
  });
});
