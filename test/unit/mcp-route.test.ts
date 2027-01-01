import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestApp, type TestApp } from "../helpers/http-app";
import { rawRequest } from "../helpers/raw-http";

// POST /mcp (#547): the check of the access and the used part of the MCP protocol.

const REQUEST = "01JDQ7Z8M3A6Y2W4X5V7T9R8Q1";
const ACCESS = { requestId: REQUEST, kind: "chat" as const, planId: "01JDQ7Z8M3A6Y2W4X5V7T9R8P1", nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1" };

let t: TestApp;
let token: string;
beforeEach(async () => {
  t = await startTestApp();
  token = t.resultTool.open(ACCESS).token;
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
    const call = vi.spyOn(t.resultTool, "call");
    for (const body of [{ jsonrpc: "2.0", id: 1, method: "tools/call" }, "{broken"]) {
      expect(await send(body, { authorization: authorization() })).toMatchObject({ status: 401, body: "" });
    }
    expect(await send(undefined, { method: "GET", authorization: authorization() })).toMatchObject({ status: 401, body: "" });
    expect(call).not.toHaveBeenCalled();
  });

  it("the token of an ended request is 401", async () => {
    t.resultTool.close(REQUEST);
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
    expect(response.body).not.toContain("propose_result_change");
  });
});

describe("MCP protocol", () => {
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
    const call = vi.spyOn(t.resultTool, "call");
    for (const method of ["notifications/initialized", "tools/call"]) {
      expect(await send({ jsonrpc: "2.0", method })).toMatchObject({ status: 202, body: "" });
    }
    expect(call).not.toHaveBeenCalled();
  });

  it("tools/list has exactly one tool, whose description names its limits", async () => {
    const { result } = (await parsed(rpc("tools/list"))) as { result: { tools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }> } };
    expect(result.tools).toHaveLength(1);
    const [tool] = result.tools;
    expect(tool!.name).toBe("propose_result_change");
    expect(tool!.description).toMatch(/only if the planner asks/);
    expect(tool!.description).toMatch(/exactly one of edits and content/);
    expect(tool!.inputSchema).toMatchObject({ type: "object", additionalProperties: false });
    expect(JSON.stringify(tool!.inputSchema)).toMatch(/exactly once/);
    expect(Object.keys(tool!.inputSchema.properties as object)).toEqual(["edits", "content"]);
  });

  it("tools/call passes token and arguments on and answers with text and isError", async () => {
    const call = vi.spyOn(t.resultTool, "call").mockResolvedValue({ isError: true, text: "Rejected" });
    expect(await parsed(toolCall("propose_result_change", { content: "X" }))).toEqual({
      jsonrpc: "2.0",
      id: 7,
      result: { content: [{ type: "text", text: "Rejected" }], isError: true },
    });
    expect(call).toHaveBeenCalledExactlyOnceWith(token, { content: "X" });
  });

  it("an unexpected error is an isError answer without details and one internal_error", async () => {
    vi.spyOn(t.resultTool, "call").mockRejectedValue(new TypeError(`secret ${token}`));
    const { result } = (await parsed(toolCall("propose_result_change", { content: "X" }))) as { result: { isError: boolean } };
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/secret|TypeError/);
    expect(t.errorLines).toEqual([expect.stringMatching(/ internal_error TypeError$/)]);
  });

  it("another tool is an error and calls nothing", async () => {
    const call = vi.spyOn(t.resultTool, "call");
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
