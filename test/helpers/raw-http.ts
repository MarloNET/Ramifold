import http from "node:http";

export type RawResponse = { status: number; headers: http.IncomingHttpHeaders; body: string };

/** HTTP request with free choice of the Host header (fetch does not allow setting it). */
export function rawGet(port: number, urlPath: string, headers: Record<string, string>): Promise<RawResponse> {
  return rawRequest(port, { path: urlPath, headers });
}

/**
 * HTTP request with free choice of method and every header, including Host. An event stream resolves as soon as its
 * head has arrived (body empty) and is closed then.
 */
export function rawRequest(
  port: number,
  options: { method?: string; path: string; headers: Record<string, string>; body?: string },
): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    // With Content-Length like a browser; Node.js would send a body of DELETE chunked, which its server refuses.
    const length = options.body === undefined ? {} : { "content-length": String(Buffer.byteLength(options.body)) };
    const req = http.request(
      { host: "127.0.0.1", port, method: options.method ?? "GET", path: options.path, headers: { ...length, ...options.headers } },
      (res) => {
        if (res.headers["content-type"]?.startsWith("text/event-stream")) {
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: "" });
          req.destroy();
          return;
        }
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => (body += chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
      },
    );
    req.on("error", reject);
    req.end(options.body);
  });
}
