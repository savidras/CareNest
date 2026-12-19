import {
  ApiErrorBody,
  BookingEvent,
  Session,
  type Api,
  type Endpoint,
  type RequestOptions,
  type z,
} from "@carenest/shared";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  constructor(status: number, body: unknown) {
    const parsed = ApiErrorBody.safeParse(body);
    super(
      parsed.success
        ? parsed.data.error.message
        : `API request failed (${status})`,
    );
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = parsed.success ? parsed.data.error.code : "HTTP_ERROR";
    this.details = parsed.success ? parsed.data.error.details : undefined;
  }
}
export const apiError = (
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
) =>
  new ApiError(status, {
    error: { code, message, ...(details ? { details } : {}) },
  });
let sequence = 0;
export const idempotencyKey = () =>
  globalThis.crypto?.randomUUID?.() ??
  `cn-${Date.now()}-${++sequence}-${Math.random().toString(36).slice(2)}`;
export interface ClientEnvironment {
  getLanguage?: () => "en" | "hi";
  isOnline?: () => boolean;
}
export interface HttpOptions extends ClientEnvironment {
  /** Include /v1, e.g. https://api.example.test/v1. */
  baseUrl: string;
  fetch?: typeof fetch;
  getHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
  getAccessToken?: () => string | null | Promise<string | null>;
  getRefreshToken?: () => string | null | Promise<string | null>;
  onSession?: (session: Session | null) => void | Promise<void>;
  onUnauthenticated?: () => void;
}
export function checkOnline(environment: ClientEnvironment) {
  if (environment.isOnline?.() === false)
    throw apiError(0, "OFFLINE", "You are offline. Your input has been kept.");
}
async function responseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return text;
  }
}
export function createHttpApi(options: HttpOptions): Api {
  const baseUrl = new URL(options.baseUrl);
  if (!["http:", "https:"].includes(baseUrl.protocol))
    throw new Error("API baseUrl must use HTTP or HTTPS");
  const fetcher = options.fetch ?? globalThis.fetch;
  const urlFor = (path: string) => {
    const url = new URL(
      path.replace(/^\/+/, ""),
      `${baseUrl.href.replace(/\/+$/, "")}/`,
    );
    if (url.origin !== baseUrl.origin)
      throw new Error("Endpoint must use the API origin");
    return url.toString();
  };
  const headersFor = async (
    auth: boolean | undefined,
    allowCredentials = true,
  ) => {
    const headers = new Headers(await options.getHeaders?.());
    headers.set("Accept", "application/json");
    headers.set("Accept-Language", options.getLanguage?.() ?? "en");
    if (!allowCredentials) headers.delete("Authorization");
    else {
      const token = await options.getAccessToken?.();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      if (auth && !headers.has("Authorization"))
        throw apiError(401, "UNAUTHENTICATED", "Please sign in.");
    }
    return headers;
  };
  let refreshing: Promise<void> | undefined;
  const refresh = () =>
    (refreshing ??= (async () => {
      try {
        const token = await options.getRefreshToken?.();
        if (!token)
          throw apiError(401, "UNAUTHENTICATED", "Please sign in again.");
        const response = await fetcher(urlFor("/auth/refresh"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept-Language": options.getLanguage?.() ?? "en",
          },
          body: JSON.stringify({ refreshToken: token }),
        });
        const body = await responseBody(response);
        if (!response.ok) throw new ApiError(response.status, body);
        const session = Session.parse(body);
        if (!options.onSession)
          throw new Error(
            "onSession is required to store refreshed credentials",
          );
        await options.onSession(session);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await options.onSession?.(null);
          options.onUnauthenticated?.();
        }
        throw error;
      }
    })().finally(() => {
      refreshing = undefined;
    }));
  const send = async (
    path: string,
    init: RequestInit,
    auth: boolean | undefined,
    key?: string,
    accept = "application/json",
  ) => {
    const once = async () => {
      const headers = await headersFor(auth, !path.startsWith("/auth/"));
      headers.set("Accept", accept);
      if (init.body !== undefined)
        headers.set("Content-Type", "application/json");
      if (key) headers.set("Idempotency-Key", key);
      return fetcher(urlFor(path), {
        ...init,
        headers: Object.fromEntries(headers.entries()),
      });
    };
    let response = await once();
    if (response.status === 401 && auth) {
      await response.body?.cancel();
      await refresh();
      response = await once();
      if (response.status === 401) {
        await options.onSession?.(null);
        options.onUnauthenticated?.();
      }
    }
    return response;
  };
  return {
    async request(endpoint, input, requestOptions) {
      checkOnline(options);
      requestOptions?.signal?.throwIfAborted();
      if (endpoint.stream)
        throw new Error(
          "Use bookings.events to subscribe to server-sent events",
        );
      const parsed = endpoint.request.parse(input);
      const path =
        typeof endpoint.path === "function"
          ? endpoint.path(parsed)
          : endpoint.path;
      const body = endpoint.body ? endpoint.body(parsed) : parsed;
      const response = await send(
        path,
        {
          method: endpoint.method,
          body:
            endpoint.method === "GET" || body === undefined
              ? undefined
              : JSON.stringify(body),
          signal: requestOptions?.signal,
        },
        endpoint.auth,
        endpoint.idempotent
          ? (requestOptions?.idempotencyKey ?? idempotencyKey())
          : undefined,
      );
      const result = await responseBody(response);
      if (!response.ok) throw new ApiError(response.status, result);
      return endpoint.response.parse(result);
    },
    subscribe(bookingId, listener, requestOptions) {
      const controller = new AbortController();
      const abort = () => controller.abort();
      if (requestOptions?.signal?.aborted) controller.abort();
      else
        requestOptions?.signal?.addEventListener("abort", abort, {
          once: true,
        });
      void (async () => {
        try {
          checkOnline(options);
          const response = await send(
            `/bookings/${encodeURIComponent(bookingId)}/events`,
            { signal: controller.signal },
            true,
            undefined,
            "text/event-stream",
          );
          if (!response.ok)
            throw new ApiError(response.status, await responseBody(response));
          if (!response.body)
            throw new Error("Streaming unavailable; use booking polling");
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let pending = "";
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              pending += decoder.decode(value, { stream: true });
              pending = pending.replace(/\r\n/g, "\n");
              let boundary: number;
              while ((boundary = pending.indexOf("\n\n")) >= 0) {
                const frame = pending.slice(0, boundary);
                pending = pending.slice(boundary + 2);
                const data = frame
                  .split("\n")
                  .filter((line) => line.startsWith("data:"))
                  .map((line) => line.slice(5).trimStart())
                  .join("\n");
                if (data) {
                  const event = BookingEvent.parse(JSON.parse(data));
                  if (event.bookingId === bookingId) listener(event);
                }
              }
            }
          } finally {
            await reader.cancel();
            reader.releaseLock();
          }
        } catch (error) {
          if (!controller.signal.aborted) requestOptions?.onError?.(error);
        } finally {
          requestOptions?.signal?.removeEventListener("abort", abort);
        }
      })();
      return () => {
        controller.abort();
        requestOptions?.signal?.removeEventListener("abort", abort);
      };
    },
    async upload(ticket, bytes, requestOptions) {
      checkOnline(options);
      const size = bytes instanceof Blob ? bytes.size : bytes.byteLength;
      if (size > ticket.maxBytes)
        throw apiError(
          422,
          "UPLOAD_TOO_LARGE",
          "Maximum upload size is 10 MB.",
        );
      const body =
        bytes instanceof Uint8Array ? new Blob([new Uint8Array(bytes)]) : bytes;
      const response = await fetcher(ticket.uploadUrl, {
        method: "PUT",
        headers: ticket.headers,
        body,
        signal: requestOptions?.signal,
      });
      if (!response.ok)
        throw new ApiError(response.status, await responseBody(response));
    },
  };
}
export type MockHandlers = Record<
  string,
  (input: unknown, options?: RequestOptions) => unknown | Promise<unknown>
>;
export function createMockApi(
  handlers: MockHandlers,
  environment: ClientEnvironment = {},
): Api {
  return {
    async request(endpoint, input, options) {
      checkOnline(environment);
      options?.signal?.throwIfAborted();
      const parsed = endpoint.request.parse(input);
      const handler = handlers[endpoint.key];
      if (!Object.hasOwn(handlers, endpoint.key) || !handler)
        throw new Error(`No mock registered for endpoint: ${endpoint.key}`);
      const response = await handler(parsed, options);
      options?.signal?.throwIfAborted();
      return endpoint.response.parse(response);
    },
  };
}
export function defineMock<
  Request extends z.ZodType,
  Response extends z.ZodType,
>(
  endpoint: Endpoint<Request, Response>,
  handler: (
    input: z.output<Request>,
    options?: RequestOptions,
  ) => z.input<Response> | Promise<z.input<Response>>,
): MockHandlers {
  return {
    [endpoint.key]: (input, options) =>
      handler(endpoint.request.parse(input), options),
  };
}
