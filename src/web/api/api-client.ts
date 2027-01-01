import type { z } from "zod";
import {
  errorBodySchema,
  planReadOnlyDetailsSchema,
  resultLockedDetailsSchema,
  saveFailedDetailsSchema,
  type ErrorBodyDto,
  type ResultLockedDetailsDto,
} from "../../shared/api-schemas";
import type { WriteCause } from "../../shared/codes";
import type { WindowStore } from "../state/window-store";

// fetch with instance, window and request id headers (TechSpec 2.0, 2.2). Network errors and
// `409 instance_mismatch` switch the window to server-down. Every call gets a new request id, so "Retry" after MSG-002
// (sending again) is a new request that the IdempotencyCache never answers with the stored failure (TechSpec 2.0).
// The state "read-only" (TechSpec 2.12) comes from the answers: `readOnly` in GET of a plan or a node marks the plan,
// `409 plan_read_only` marks it with the node of the action ("Affected" in MSG-005; for "Add child" the parent).

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorBodyDto | null,
  ) {
    super(`API error ${status}${body ? ` ${body.error.code}` : ""}`);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export class ApiClient {
  constructor(
    private readonly store: WindowStore,
    private readonly fetchFn: typeof fetch = (input, init) => fetch(input, init),
  ) {}

  get<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>> {
    return this.request("GET", path, schema);
  }

  /** Changing request with a JSON body; every call gets a new request id (TechSpec 2.0). */
  post<S extends z.ZodType>(path: string, schema: S, body: unknown): Promise<z.infer<S>> {
    return this.request("POST", path, schema, body);
  }

  /** Replacing request with a JSON body, for example PUT /api/consent (TechSpec 2.11); a new request id per call. */
  put<S extends z.ZodType>(path: string, schema: S, body: unknown): Promise<z.infer<S>> {
    return this.request("PUT", path, schema, body);
  }

  /** Deleting request with a JSON body, for example DELETE …/result-lock (TechSpec 2.5); a new request id per call. */
  delete<S extends z.ZodType>(path: string, schema: S, body: unknown): Promise<z.infer<S>> {
    return this.request("DELETE", path, schema, body);
  }

  async request<S extends z.ZodType>(method: Method, path: string, schema: S, body?: unknown): Promise<z.infer<S>> {
    const { connection, connected } = this.store.getState();
    if (connection !== "connected" || connected === null) throw new Error("Not connected");
    const headers: Record<string, string> = {
      "X-Ramifold-Instance": connected.instanceId,
      "X-Ramifold-Window": connected.windowId,
    };
    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      headers["X-Ramifold-Request-Id"] = crypto.randomUUID();
    }

    let response: Response;
    try {
      response = await this.fetchFn(path, {
        method,
        headers,
        body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      });
    } catch (error) {
      if (error instanceof TypeError) this.store.setServerDown();
      throw error;
    }

    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const errorBody = errorBodySchema.safeParse(json);
      if (response.status === 409 && errorBody.success && errorBody.data.error.code === "instance_mismatch") {
        this.store.setServerDown();
      }
      if (response.status === 409 && errorBody.success && errorBody.data.error.code === "plan_read_only") {
        const target = planTargetOf(path, body);
        const planId = planReadOnlyDetailsSchema.safeParse(errorBody.data.error.details).data?.planId ?? target?.planId;
        if (planId !== undefined) this.store.planReadOnly(planId, target?.nodeId ?? null);
      }
      throw new ApiError(response.status, errorBody.success ? errorBody.data : null);
    }
    const parsed: z.infer<S> = schema.parse(json);
    if (method === "GET" && isReadOnlyAnswer(json)) {
      const target = planTargetOf(path, body);
      if (target !== null) this.store.planReadOnly(target.planId, null);
    }
    return parsed;
  }
}

/** The plan of a request path and the node the action is about: the node of the path, for "Add child" the parent. */
function planTargetOf(path: string, body: unknown): { planId: string; nodeId: string | null } | null {
  const match = /^\/api\/plans\/([^/?]+)(\/nodes(?:\/([^/?]+))?)?/.exec(path);
  if (match === null) return null;
  const parentId = match[2] !== undefined && match[3] === undefined ? (body as { parentId?: unknown } | undefined)?.parentId : undefined;
  return { planId: match[1]!, nodeId: match[3] ?? (typeof parentId === "string" ? parentId : null) };
}

/** An answer of GET /api/plans/:planId or GET …/nodes/:nodeId for a plan changed from outside (`readOnly` set). */
function isReadOnlyAnswer(json: unknown): boolean {
  return typeof json === "object" && json !== null && "readOnly" in json && json.readOnly !== null && json.readOnly !== undefined;
}

/** The cause in MSG-002: a cause of `500 save_failed` or `unknown` for an unexpected error (TechSpec 2.0, KL-04). */
export type SaveFailureCause = WriteCause | "unknown";

/** A deleted node is a normal rejection, shown as MSG-004 without an error report (REQ-071, REQ-063). */
export function isNodeNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404 && error.body?.error.code === "node_not_found";
}

/**
 * The cause of MSG-002 for an error answer (TechSpec 2.0 "Fehlerkörper"): `500 save_failed` with its cause; `500
 * internal_error` (any `500`), `413 payload_too_large` and the programming errors `400 bad_request` and `404
 * route_not_found` with `unknown`. Null for every other answer (their own messages) and for a network error.
 */
export function saveFailureCauseOf(error: unknown): SaveFailureCause | null {
  if (!(error instanceof ApiError)) return null;
  const code = error.body?.error.code;
  if (code === "save_failed") return saveFailedDetailsSchema.safeParse(error.body?.error.details).data?.cause ?? "unknown";
  if (error.status === 500 || error.status === 413 || code === "bad_request" || code === "route_not_found") return "unknown";
  return null;
}

/**
 * The reason of `409 result_locked` (TechSpec 2.0, 2.5): the result is held by another window (`other_window`) or a
 * summary runs for the node (`summary_running`); applying a proposed change also answers `this_window` (#547). Null for
 * every other answer.
 */
export function resultLockedReasonOf(error: unknown): ResultLockedDetailsDto["reason"] | null {
  if (!(error instanceof ApiError) || error.body?.error.code !== "result_locked") return null;
  return resultLockedDetailsSchema.safeParse(error.body.error.details).data?.reason ?? null;
}
