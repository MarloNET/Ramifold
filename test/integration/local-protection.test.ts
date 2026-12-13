import http from "node:http";
import net from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connectedEventSchema } from "../../src/shared/sse-events";
import { UNREADABLE_SEED } from "../../tools/seed/seed-scenarios";
import { apiEndpoints, type ApiEndpoint } from "../helpers/api-endpoints";
import { checksums } from "../helpers/checksums";
import { rawRequest, type RawResponse } from "../helpers/raw-http";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Only local and protection against foreign web pages (REQ-057, REQ-058, TechSpec 2.2 requestGuard and
// securityHeaders, task #144), against the built Ramifold as a process. Every endpoint of TechSpec 2.2 to 2.13.
// The binding to 127.0.0.1 only is proven in start.test.ts ("binds only 127.0.0.1").

// Expected values copied from TechSpec 2.2.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; " +
  "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
const FORBIDDEN_ORIGIN = JSON.stringify({ error: { code: "forbidden_origin" } });

const { monitoring } = UNREADABLE_SEED;
/** Real ids: a request that got through would change the plan. */
const REAL = apiEndpoints({
  planId: monitoring.planId,
  nodeId: monitoring.rootId,
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Z8",
  messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Z9",
});
/** Ids that do not exist and empty bodies: own requests reach the route without changing anything. */
const UNKNOWN = apiEndpoints({
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1",
  nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q2",
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q3",
  messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q4",
}).map((e) => ({ ...e, body: e.body === undefined ? undefined : {} }));
const label = (e: ApiEndpoint) => `${e.method} ${e.path}`;
const isChanging = (e: ApiEndpoint) => e.method !== "GET";

let project: TempProject;
let running: RunningRamifold;
let ownHost: string;
let windowHeaders: Record<string, string>;
let closeWindow: () => void;
let filesBefore: Record<string, string>;

beforeAll(async () => {
  project = await createTempProject({ scenario: "unreadable" });
  running = await startRamifold({ folder: project.dir });
  ownHost = `127.0.0.1:${running.port}`;
  ({ headers: windowHeaders, close: closeWindow } = await openWindow(running.port));
  filesBefore = await checksums(project.dir);
});
afterAll(async () => {
  closeWindow?.();
  await running?.stop();
  await project?.cleanup();
});

/** Opens a window via GET /api/events (kept open) and returns the request headers of that window. */
function openWindow(port: number): Promise<{ headers: Record<string, string>; close: () => void }> {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/events" }, (res) => {
      let buffer = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => {
        buffer += chunk;
        const end = buffer.indexOf("\n\n");
        if (end === -1 || !buffer.startsWith("event: connected")) return;
        const connected = connectedEventSchema.parse(JSON.parse(buffer.slice(0, end).split("\n")[1]!.slice(6)));
        resolve({
          headers: { "x-ramifold-instance": connected.instanceId, "x-ramifold-window": connected.windowId },
          close: () => req.destroy(),
        });
      });
    });
    req.on("error", reject);
  });
}

/** The request of the own page: own Host and origin, instance and window, JSON body and request id. */
function ownRequest(endpoint: ApiEndpoint, override: Record<string, string | undefined> = {}): Promise<RawResponse> {
  const headers: Record<string, string | undefined> = {
    host: ownHost,
    origin: `http://${ownHost}`,
    "sec-fetch-site": "same-origin",
    ...windowHeaders,
    ...(isChanging(endpoint) ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
    ...override,
  };
  return rawRequest(running.port, {
    method: endpoint.method,
    path: endpoint.path,
    headers: Object.fromEntries(Object.entries(headers).filter(([, value]) => value !== undefined)) as Record<string, string>,
    body: endpoint.body === undefined ? undefined : JSON.stringify(endpoint.body),
  });
}

function expectProtectionHeaders(res: RawResponse, csp = CSP) {
  expect(res.headers["content-security-policy"]).toBe(csp);
  expect(res.headers["x-content-type-options"]).toBe("nosniff");
  expect(res.headers["referrer-policy"]).toBe("no-referrer");
  expect(res.headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(res.headers["cross-origin-resource-policy"]).toBe("same-origin");
  expect(Object.keys(res.headers).filter((name) => name.startsWith("access-control-"))).toEqual([]);
}

function expectRejectionPage(res: RawResponse) {
  expect(res.status).toBe(403);
  expect(res.headers["content-type"]).toBe("text/html; charset=utf-8");
  expectProtectionHeaders(res, "default-src 'none'");
  expect(res.body).toContain("<title>Address not allowed</title>");
  expect(res.body).toContain("This address is not allowed. Open the address shown in the terminal.");
  expect(res.body).not.toMatch(/<script|<link|<style/i);
  expect(res.body).not.toContain(project.dir);
}

/** Sends raw bytes and returns everything the server answers until it closes the connection. */
function rawSocket(port: number, request: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let answer = "";
    const socket = net.connect({ host: "127.0.0.1", port }, () => socket.write(request));
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => (answer += chunk));
    socket.on("end", () => resolve(answer));
    socket.on("error", reject);
  });
}

describe("REQ-057: every Host other than 127.0.0.1:<port> and localhost:<port> gets 403 with MSG-014", () => {
  const foreignHosts = (port: number) => [
    "evil.example",
    `evil.example:${port}`, // DNS rebinding: foreign name, own port
    "127.0.0.1",
    "localhost",
    `127.0.0.1:${port === 1 ? 2 : 1}`,
    `127.0.0.2:${port}`,
    `0.0.0.0:${port}`,
    `[::1]:${port}`,
    `192.168.1.10:${port}`,
    `localhost.:${port}`,
    `localhost:${port}.evil.example`,
  ];

  it("for every endpoint and the web-ui, even with all other headers of the own page", async () => {
    const targets = [...REAL, { method: "GET", path: "/" }, { method: "GET", path: "/index.html" }, { method: "GET", path: `/plans/${monitoring.planId}` }] as ApiEndpoint[];
    for (const endpoint of targets) {
      for (const host of foreignHosts(running.port)) {
        const res = await ownRequest(endpoint, { host });
        expect.soft(res.status, `${label(endpoint)} Host ${host}`).toBe(403);
        expectRejectionPage(res);
      }
    }
  });

  it("without any Host (HTTP/1.0)", async () => {
    for (const endpoint of [...REAL.map(label), "GET /"]) {
      const [method, path] = endpoint.split(" ");
      const raw = await rawSocket(running.port, `${method} ${path} HTTP/1.0\r\n\r\n`);
      const [head, body] = raw.split("\r\n\r\n");
      expect(head!.split("\r\n")[0], endpoint).toBe("HTTP/1.1 403 Forbidden");
      expect(head!.toLowerCase()).toContain("content-security-policy: default-src 'none'");
      expect(body).toContain("<title>Address not allowed</title>");
    }
  });

  it("an HTTP/1.1 request without Host is refused by Node.js with 400 before Ramifold sees it", async () => {
    const raw = await rawSocket(running.port, "GET /api/instance HTTP/1.1\r\nConnection: close\r\n\r\n");
    expect(raw.split("\r\n")[0]).toBe("HTTP/1.1 400 Bad Request");
    expect(raw).not.toContain(monitoring.planId);
  });

});

describe("REQ-058: requests of a foreign page get 403 forbidden_origin without CORS headers", () => {
  const foreignOrigins = (port: number) => [
    `http://127.0.0.1:${port === 1 ? 2 : 1}`,
    `http://localhost:${port + 1}`,
    `http://127.0.0.2:${port}`,
    `https://127.0.0.1:${port}`,
    "http://evil.example",
    "null",
  ];

  it("foreign Origin, for every endpoint, even with all other headers of the own page", async () => {
    for (const endpoint of REAL) {
      for (const origin of foreignOrigins(running.port)) {
        const res = await ownRequest(endpoint, { origin, "sec-fetch-site": undefined });
        expect.soft(res.status, `${label(endpoint)} Origin ${origin}`).toBe(403);
        expect(res.body).toBe(FORBIDDEN_ORIGIN);
        expectProtectionHeaders(res);
      }
    }
  });

  it("Sec-Fetch-Site other than same-origin, for every endpoint, also without Origin", async () => {
    for (const endpoint of REAL) {
      for (const site of ["cross-site", "same-site", "none"]) {
        const res = await ownRequest(endpoint, { "sec-fetch-site": site, origin: undefined });
        expect.soft(res.status, `${label(endpoint)} Sec-Fetch-Site ${site}`).toBe(403);
        expect(res.body).toBe(FORBIDDEN_ORIGIN);
        expectProtectionHeaders(res);
      }
    }
  });

  it("OPTIONS (preflight), for every endpoint path, also from the own origin", async () => {
    for (const endpoint of REAL) {
      for (const origin of ["http://evil.example", `http://${ownHost}`]) {
        const res = await rawRequest(running.port, {
          method: "OPTIONS",
          path: endpoint.path,
          headers: {
            host: ownHost,
            origin,
            "access-control-request-method": endpoint.method,
            "access-control-request-headers": "content-type,x-ramifold-instance,x-ramifold-window,x-ramifold-request-id",
          },
        });
        expect.soft(res.status, `OPTIONS ${endpoint.path} Origin ${origin}`).toBe(403);
        expect(res.body).toBe(FORBIDDEN_ORIGIN);
        expectProtectionHeaders(res);
      }
    }
  });
});

describe("REQ-058: requests without the headers of the own page are refused", () => {
  it("without X-Ramifold-Instance: 403 missing_instance_header (all endpoints except instance and events)", async () => {
    for (const endpoint of REAL.filter((e) => e.path !== "/api/instance" && e.path !== "/api/events")) {
      const res = await ownRequest(endpoint, { "x-ramifold-instance": undefined, "x-ramifold-window": undefined });
      expect.soft(res.status, label(endpoint)).toBe(403);
      expect(res.body).toBe(JSON.stringify({ error: { code: "missing_instance_header" } }));
      expectProtectionHeaders(res);
    }
  });

  it("changing requests without Content-Type: application/json: 415; without X-Ramifold-Request-Id: 400", async () => {
    for (const endpoint of REAL.filter(isChanging)) {
      for (const contentType of [undefined, "text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x"]) {
        const res = await ownRequest(endpoint, { "content-type": contentType });
        expect.soft(res.status, `${label(endpoint)} ${contentType}`).toBe(415);
        expectProtectionHeaders(res);
      }
      const res = await ownRequest(endpoint, { "x-ramifold-request-id": undefined });
      expect.soft(res.status, label(endpoint)).toBe(400);
      expectProtectionHeaders(res);
    }
  });
});

describe("REQ-058: nothing changed", () => {
  it("the project folder is unchanged after all rejected requests (before the own requests below)", async () => {
    expect(await checksums(project.dir)).toEqual(filesBefore);
  });
});

describe("own requests of 127.0.0.1 and localhost pass", () => {
  it.each(["127.0.0.1", "localhost"])("accepts %s:<port> for every endpoint", async (name) => {
    for (const endpoint of UNKNOWN) {
      const res = await ownRequest(endpoint, { host: `${name}:${running.port}`, origin: `http://${name}:${running.port}` });
      expect(res.status, label(endpoint)).not.toBe(403);
    }
  });
});

describe("TechSpec 2.2 securityHeaders: protection headers on all answers", () => {
  it("every endpoint, answered by its route, carries all headers and Cache-Control: no-store", async () => {
    for (const endpoint of UNKNOWN) {
      const res = await ownRequest(endpoint);
      expect(res.status, label(endpoint)).not.toBe(403);
      expect(res.status, label(endpoint)).toBeLessThan(500);
      expectProtectionHeaders(res);
      expect(res.headers["cache-control"], label(endpoint)).toBe("no-store");
    }
  });

  it("the web-ui: index.html and SPA paths with no-store, assets with the same protection headers", async () => {
    const index = await rawRequest(running.port, { path: "/", headers: { host: ownHost } });
    const assets = [...index.body.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]!);
    expect(assets.length).toBeGreaterThan(0);
    for (const path of ["/", "/index.html", `/plans/${monitoring.planId}`, ...assets]) {
      const res = await rawRequest(running.port, { path, headers: { host: ownHost } });
      expect(res.status, path).toBe(200);
      expectProtectionHeaders(res);
      if (!path.startsWith("/assets/")) expect(res.headers["cache-control"], path).toBe("no-store");
    }
  });
});
