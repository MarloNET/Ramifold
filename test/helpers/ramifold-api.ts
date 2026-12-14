import http from "node:http";
import { expect, vi } from "vitest";
import { startRamifold, type RunningRamifold } from "./ramifold-process";

export type Api = {
  call(method: "GET" | "POST" | "PUT", url: string, body?: unknown): Promise<Record<string, unknown>>;
  /** Sends a chat message and waits until the answer of the simulated Claude Code is finished. */
  chat(planId: string, nodeId: string, text: string): Promise<void>;
};

/**
 * Runs `use` against a started Ramifold with one window (real SSE connection), then stops the instance.
 * `scenario` is the RAMIFOLD_FAKE_SCENARIO of the simulated Claude Code (default `demo`).
 */
export async function withRamifold<T>(folder: string, use: (api: Api) => Promise<T>, scenario = "demo"): Promise<T> {
  const running: RunningRamifold = await startRamifold({ folder, env: { RAMIFOLD_FAKE_SCENARIO: scenario } });
  const finished = new Set<string>();
  let request: http.ClientRequest | undefined;
  try {
    const { instanceId } = (await (await fetch(`${running.url}/api/instance`)).json()) as { instanceId: string };
    const windowId = await new Promise<string>((resolve, reject) => {
      request = http.get({ host: "127.0.0.1", port: running.port, path: "/api/events" }, (res) => {
        let buffer = "";
        res.setEncoding("utf8").on("data", (chunk: string) => {
          buffer += chunk;
          let end;
          while ((end = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const name = /^event: (.*)$/m.exec(block)?.[1];
            const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? "null") as Record<string, string> | null;
            if (name === "connected") resolve(data!.windowId!);
            if (name === "ai_request_finished") finished.add(data!.requestId!);
          }
        });
      });
      request.on("error", reject);
    });
    const call: Api["call"] = async (method, url, body) => {
      const response = await fetch(`${running.url}${url}`, {
        method,
        headers: {
          "x-ramifold-instance": instanceId,
          "x-ramifold-window": windowId,
          ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
        },
        body: method === "GET" ? undefined : JSON.stringify(body),
      });
      const json = (await response.json()) as Record<string, unknown>;
      expect(response.ok, `${method} ${url}: ${response.status} ${JSON.stringify(json)}`).toBe(true);
      return json;
    };
    const chat: Api["chat"] = async (planId, nodeId, text) => {
      const { requestId } = await call("POST", `/api/plans/${planId}/nodes/${nodeId}/chat/messages`, { text });
      await vi.waitFor(() => expect(finished.has(requestId as string)).toBe(true), { timeout: 15_000, interval: 20 });
    };
    return await use({ call, chat });
  } finally {
    request?.destroy();
    await running.stop();
  }
}
