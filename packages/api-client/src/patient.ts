import {
  endpoints,
  type Api,
  type Endpoint,
  type RequestOptions,
  type z,
} from "@carenest/shared";

type Call<E> =
  E extends Endpoint<infer R, infer S>
    ? undefined extends z.input<R>
      ? (input?: z.input<R>, options?: RequestOptions) => Promise<z.output<S>>
      : (input: z.input<R>, options?: RequestOptions) => Promise<z.output<S>>
    : never;
type Calls = {
  [G in keyof typeof endpoints]: {
    [K in keyof (typeof endpoints)[G]]: Call<(typeof endpoints)[G][K]>;
  };
};
export type PatientApi = Omit<Calls, "bookings" | "uploads"> & {
  bookings: Omit<Calls["bookings"], "events"> & {
    events: NonNullable<Api["subscribe"]>;
  };
  uploads: Calls["uploads"] & { put: NonNullable<Api["upload"]> };
  request: Api["request"];
};

export function createPatientApi(transport: Api): PatientApi {
  const groups: Record<string, Record<string, unknown>> = {};
  for (const [group, entries] of Object.entries(endpoints)) {
    groups[group] = {};
    for (const [name, endpoint] of Object.entries(entries)) {
      groups[group][name] = (input: unknown, options?: RequestOptions) =>
        transport.request(endpoint, input, options);
    }
  }
  groups.bookings.events = (
    ...args: Parameters<NonNullable<Api["subscribe"]>>
  ) => {
    if (!transport.subscribe)
      throw new Error("This API transport does not support booking events");
    return transport.subscribe(...args);
  };
  groups.uploads.put = (...args: Parameters<NonNullable<Api["upload"]>>) => {
    if (!transport.upload)
      throw new Error("This API transport does not support uploads");
    return transport.upload(...args);
  };
  return {
    ...groups,
    request: transport.request.bind(transport),
  } as PatientApi;
}
