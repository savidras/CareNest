import { z } from "zod";

export { z };
export * from "./schemas.ts";
export * from "./endpoints.ts";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface Endpoint<
  Request extends z.ZodType,
  Response extends z.ZodType,
> {
  key: string;
  method: HttpMethod;
  path: string | ((input: z.output<Request>) => string);
  request: Request;
  response: Response;
  body?: (input: z.output<Request>) => unknown;
  auth?: boolean;
  idempotent?: boolean;
  stream?: boolean;
}

export function defineEndpoint<
  Request extends z.ZodType,
  Response extends z.ZodType,
>(endpoint: Endpoint<Request, Response>): Endpoint<Request, Response> {
  return endpoint;
}

export interface Api {
  request<Request extends z.ZodType, Response extends z.ZodType>(
    endpoint: Endpoint<Request, Response>,
    input: z.input<Request>,
    options?: RequestOptions,
  ): Promise<z.output<Response>>;
  subscribe?: (
    bookingId: string,
    listener: (event: import("./schemas.ts").BookingEvent) => void,
    options?: RequestOptions & { onError?: (error: unknown) => void },
  ) => () => void;
  upload?: (
    ticket: import("./schemas.ts").UploadTicket,
    bytes: Blob | ArrayBuffer | Uint8Array,
    options?: RequestOptions,
  ) => Promise<void>;
}

export interface RequestOptions {
  signal?: AbortSignal;
  idempotencyKey?: string;
}
