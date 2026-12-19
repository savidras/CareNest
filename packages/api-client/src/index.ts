import type { Api, endpoints } from "@carenest/shared";
import { createPatientMockApi } from "./mock/api.ts";
import { createPatientApi } from "./patient.ts";

export * from "./transport.ts";
export * from "./patient.ts";
export { createPatientMockApi } from "./mock/api.ts";
export type { PatientMockOptions } from "./mock/api.ts";
export { DEMO_TODAY } from "./mock/seed.ts";

let implementation: Api = createPatientMockApi();
export function configureApi(client: Api) {
  implementation = client;
}
export const api = createPatientApi({
  request: (endpoint, input, options) =>
    implementation.request(endpoint, input, options),
  subscribe: (...args) => {
    if (!implementation.subscribe)
      throw new Error("Booking events are unavailable");
    return implementation.subscribe(...args);
  },
  upload: (...args) => {
    if (!implementation.upload) throw new Error("Uploads are unavailable");
    return implementation.upload(...args);
  },
});

/**
 * Areas you can move to the real server one at a time, named after the backend modules.
 * Each area lists the endpoint groups (the part of the key before the dot) it covers.
 */
export const API_AREAS = {
  auth: ["auth", "me"],
  catalogue: ["home", "categories", "services", "search", "serviceability", "geo"],
  people: ["family", "addresses"],
  bookings: ["quotes", "slots", "bookings", "professionals"],
  payments: ["payments"],
  records: ["uploads"],
  support: ["support", "safetyConcerns"],
} as const satisfies Record<string, readonly (keyof typeof endpoints)[]>;
export type ApiArea = keyof typeof API_AREAS;

/** Reads a list like "auth,catalogue" (or "all"). Unknown names are ignored. */
export function parseApiAreas(value: string | undefined): ApiArea[] {
  const names = (value ?? "").split(",").map((name) => name.trim());
  const areas = Object.keys(API_AREAS) as ApiArea[];
  return names.includes("all") ? areas : areas.filter((area) => names.includes(area));
}

/** Sends each request to the real server when its area is listed, otherwise to the mock. */
export function splitApi(real: Api, mock: Api, areas: readonly ApiArea[]): Api {
  const groups = new Set<string>(areas.flatMap((area) => API_AREAS[area]));
  const pick = (key: string) => (groups.has(key.split(".")[0]!) ? real : mock);
  const events = pick("bookings.events");
  const uploads = pick("uploads.create");
  return {
    request: (endpoint, input, options) => pick(endpoint.key).request(endpoint, input, options),
    subscribe: events.subscribe?.bind(events),
    upload: uploads.upload?.bind(uploads),
  };
}
