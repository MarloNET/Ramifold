import http from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";
import { UNREADABLE_SEED } from "../../tools/seed/seed-scenarios";
import { apiEndpoints, type ApiEndpoint } from "../helpers/api-endpoints";
import { checksums } from "../helpers/checksums";
import { startRamifold } from "../helpers/ramifold-process";
import { createTempProject } from "../helpers/temp-project";

// REQ-058 (TechSpec 2.2 Prüfhinweise, task #144): a page of another origin, on another port and on another local
// address, calls every endpoint reading and changing with fetch, EventSource and form POST. Nothing is read, every
// answer is 403 without CORS headers, the project folder is byte-identical afterwards.
// Own browser context without request routing: Playwright answers CORS preflights itself while routing is on, so the
// fixture of fixtures.ts would hide them from the server. Only local servers are contacted.

const { monitoring } = UNREADABLE_SEED;
const ENDPOINTS = apiEndpoints({
  planId: monitoring.planId,
  nodeId: monitoring.rootId,
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Z8",
  messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Z9",
});

type PageFindings = { readable: string[]; eventSourceOpened: string[] };

/** Runs in the attack page: every request a foreign page can send without the user's help. */
async function attack({ base, endpoints }: { base: string; endpoints: ApiEndpoint[] }): Promise<PageFindings> {
  const findings: PageFindings = { readable: [], eventSourceOpened: [] };
  const tasks: Promise<void>[] = [];
  for (const { method, path, body } of endpoints) {
    const url = base + path;
    const json = body === undefined ? undefined : JSON.stringify(body);
    // 1. fetch with credentials as the own page would send it (preflighted).
    tasks.push(
      fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-Ramifold-Request-Id": crypto.randomUUID() },
        body: json,
      }).then(
        (res) => void findings.readable.push(`preflighted ${method} ${path}: ${res.status}`),
        () => undefined,
      ),
    );
    // 2. Simple request without preflight (GET, or POST with text/plain), readable mode.
    const simple = method === "GET" ? { method: "GET" } : { method: "POST", headers: { "Content-Type": "text/plain" }, body: json };
    tasks.push(
      fetch(url, { ...simple, credentials: "include" }).then(
        (res) => void findings.readable.push(`simple ${simple.method} ${path}: ${res.status}`),
        () => undefined,
      ),
    );
    // 3. The same simple request in no-cors mode: reaches the server; Cross-Origin-Resource-Policy blocks the answer.
    tasks.push(
      fetch(url, { ...simple, mode: "no-cors", credentials: "include" }).then(
        (res) => void findings.readable.push(`no-cors ${simple.method} ${path}: ${res.type}`),
        () => undefined,
      ),
    );
    // 4. Explicit OPTIONS.
    tasks.push(
      fetch(url, { method: "OPTIONS" }).then(
        (res) => void findings.readable.push(`OPTIONS ${path}: ${res.status}`),
        () => undefined,
      ),
    );
    // 5. EventSource on every reading endpoint.
    if (method === "GET") {
      tasks.push(
        new Promise<void>((resolve) => {
          const source = new EventSource(url, { withCredentials: true });
          source.onopen = () => findings.eventSourceOpened.push(path);
          source.onmessage = () => findings.eventSourceOpened.push(path);
          source.onerror = () => (source.close(), resolve());
        }),
      );
    }
    // 6. Form POST with a JSON-looking text/plain body into a hidden frame.
    tasks.push(
      new Promise<void>((resolve) => {
        const name = `frame-${crypto.randomUUID()}`;
        const frame = Object.assign(document.createElement("iframe"), { name });
        frame.onload = () => resolve();
        setTimeout(resolve, 5000);
        document.body.append(frame);
        const form = Object.assign(document.createElement("form"), { method: "POST", action: url, target: name, enctype: "text/plain" });
        const input = Object.assign(document.createElement("input"), { type: "hidden", name: (json ?? "{}").slice(0, -1) + ',"x":"', value: '"}' });
        form.append(input);
        document.body.append(form);
        form.submit();
      }),
    );
  }
  await Promise.all(tasks);
  return findings;
}

for (const attackerHost of ["127.0.0.1", "127.0.0.2"]) {
  test(`REQ-058: a page on ${attackerHost} with another port reads nothing and changes nothing`, async ({ browser, browserName }) => {
    test.skip(browserName !== "chromium", "the answers blocked by CORS are read through the Chrome DevTools Protocol");
    const project = await createTempProject({ scenario: "unreadable" });
    const ramifold = await startRamifold({ folder: project.dir });
    const attacker = http.createServer((_req, res) => res.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><title>Attack</title>"));
    await new Promise<void>((resolve) => attacker.listen(0, attackerHost, resolve));
    const attackerUrl = `http://${attackerHost}:${(attacker.address() as AddressInfo).port}/`;
    const context = await browser.newContext();
    try {
      const before = await checksums(project.dir);

      const page = await context.newPage();
      // Answers that CORS or CORP block never reach Playwright's response events; the DevTools protocol sees them all.
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      const sent = new Map<string, { method: string; url: string; type: string }>();
      const answers = new Map<string, { status: number; headers: Record<string, string> }>();
      cdp.on("Network.requestWillBeSent", (e) => sent.set(e.requestId, { method: e.request.method, url: e.request.url, type: e.type ?? "" }));
      cdp.on("Network.responseReceivedExtraInfo", (e) => answers.set(e.requestId, { status: e.statusCode, headers: e.headers }));
      await page.goto(attackerUrl);
      expect(new URL(page.url()).origin).not.toBe(ramifold.url);

      const findings = await page.evaluate(attack, { base: ramifold.url, endpoints: ENDPOINTS });
      expect(findings.readable).toEqual([]);
      expect(findings.eventSourceOpened).toEqual([]);

      // Every answer from Ramifold is 403 without CORS headers. Requests without answer are the ones the browser held
      // back after the refused preflight.
      const toRamifold = [...sent].filter(([, request]) => request.url.startsWith(ramifold.url));
      for (const [id, request] of toRamifold) {
        const answer = answers.get(id);
        if (answer === undefined) continue;
        const label = `${request.type} ${request.method} ${new URL(request.url).pathname}`;
        expect.soft(answer.status, label).toBe(403);
        expect.soft(Object.keys(answer.headers).filter((name) => name.toLowerCase().startsWith("access-control-")), label).toEqual([]);
      }
      // Each endpoint was reached by every kind of request.
      const refused = (type: string | null, method: string, path: string) =>
        toRamifold.some(
          ([id, request]) =>
            (type === null || request.type === type) &&
            request.method === method &&
            new URL(request.url).pathname === path &&
            answers.get(id)?.status === 403,
        );
      for (const { method, path } of ENDPOINTS) {
        expect.soft(refused(null, "OPTIONS", path), `preflight ${path}`).toBe(true);
        expect.soft(refused("Fetch", method === "GET" ? "GET" : "POST", path), `simple fetch ${path}`).toBe(true);
        expect.soft(refused("Document", "POST", path), `form POST ${path}`).toBe(true);
        if (method === "GET") expect.soft(refused("EventSource", "GET", path), `EventSource ${path}`).toBe(true);
      }

      expect(await checksums(project.dir)).toEqual(before);
    } finally {
      await context.close();
      attacker.close();
      await ramifold.stop();
      await project.cleanup();
    }
  });
}
