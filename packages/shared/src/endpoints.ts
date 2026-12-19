import { z } from "zod";
import * as s from "./schemas.ts";
import type { Endpoint, HttpMethod } from "./index.ts";

const empty = z.undefined();
const id = z.object({ id: z.string().min(1) });
const reason = z.object({ reason: z.string().optional() });
const link = z.object({ url: z.string().url(), expiresAt: s.IsoDateTime });
const dataRequest = z.object({
  requestId: z.string(),
  expectedBy: s.IsoDateTime,
});
const paymentMethod = z.enum(["upi", "card", "netbanking"]);
export const ApiErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
export const UploadInput = z.object({
  purpose: z.literal("prescription"),
  fileName: z.string().min(1),
  mimeType: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
});
export const PaymentResult = z.union([
  z.object({
    razorpayPaymentId: z.string(),
    razorpayOrderId: z.string(),
    razorpaySignature: z.string(),
  }),
  z.object({ failed: z.literal(true), reason: z.string() }),
]);
export const SlotsQuery = z.object({
  addressId: z.string(),
  serviceIds: z.array(z.string()).min(1),
  from: s.IsoDate.optional(),
  days: z.number().int().min(1).max(31).default(6),
});

function endpoint<R extends z.ZodType, S extends z.ZodType>(
  key: string,
  method: HttpMethod,
  path: Endpoint<R, S>["path"],
  request: R,
  response: S,
  options: Pick<Endpoint<R, S>, "auth" | "body" | "idempotent" | "stream"> = {},
): Endpoint<R, S> {
  return { key, method, path, request, response, auth: true, ...options };
}
const encoded = encodeURIComponent;
const query = (input: Record<string, unknown>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input))
    if (value !== undefined) {
      params.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
  const result = params.toString();
  return result ? `?${result}` : "";
};

export const endpoints = {
  auth: {
    sendOtp: endpoint(
      "auth.sendOtp",
      "POST",
      "/auth/otp/send",
      z.object({ phone: s.Phone }),
      s.OtpSent,
      { auth: false },
    ),
    verifyOtp: endpoint(
      "auth.verifyOtp",
      "POST",
      "/auth/otp/verify",
      z.object({ phone: s.Phone, code: z.string().regex(/^\d{6}$/) }),
      s.Session,
      { auth: false },
    ),
    refresh: endpoint(
      "auth.refresh",
      "POST",
      "/auth/refresh",
      z.object({ refreshToken: z.string() }),
      s.Session,
      { auth: false },
    ),
    logout: endpoint(
      "auth.logout",
      "POST",
      "/auth/logout",
      z.object({ refreshToken: z.string() }),
      empty,
      { auth: false },
    ),
  },
  me: {
    create: endpoint("me.create", "POST", "/me", s.CreateAccount, s.Me),
    get: endpoint("me.get", "GET", "/me", empty, s.Me),
    update: endpoint("me.update", "PATCH", "/me", s.UpdateMe, s.Me),
    preferences: endpoint(
      "me.preferences",
      "PATCH",
      "/me/preferences",
      s.Preferences.partial(),
      s.Preferences,
    ),
    consents: endpoint(
      "me.consents",
      "GET",
      "/me/consents",
      empty,
      s.ConsentSummary,
    ),
    setConsent: endpoint(
      "me.setConsent",
      "PUT",
      (i) => `/me/consents/${encoded(i.type)}`,
      z.object({
        type: s.ConsentType,
        body: s.Consent.pick({ granted: true, version: true }),
      }),
      s.Consent,
      { body: (i) => i.body },
    ),
    exportData: endpoint(
      "me.exportData",
      "POST",
      "/me/data-export",
      empty,
      dataRequest,
    ),
    deleteAccount: endpoint(
      "me.deleteAccount",
      "POST",
      "/me/deletion-request",
      reason,
      dataRequest,
    ),
  },
  geo: {
    reverse: endpoint(
      "geo.reverse",
      "POST",
      "/geo/reverse",
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
      s.AddressInput,
    ),
  },
  serviceability: {
    check: endpoint(
      "serviceability.check",
      "POST",
      "/serviceability/check",
      s.AddressInput,
      s.AreaCheck,
      { auth: false },
    ),
    waitlist: endpoint(
      "serviceability.waitlist",
      "POST",
      "/serviceability/waitlist",
      z.object({ pinCode: s.PinCode, phone: s.Phone }),
      empty,
    ),
  },
  addresses: {
    list: endpoint(
      "addresses.list",
      "GET",
      "/addresses",
      empty,
      z.array(s.Address),
    ),
    create: endpoint(
      "addresses.create",
      "POST",
      "/addresses",
      s.AddressInput,
      s.Address,
    ),
    update: endpoint(
      "addresses.update",
      "PATCH",
      (i) => `/addresses/${encoded(i.id)}`,
      id.extend({ body: s.AddressInput.partial() }),
      s.Address,
      { body: (i) => i.body },
    ),
    remove: endpoint(
      "addresses.remove",
      "DELETE",
      (i) => `/addresses/${encoded(i.id)}`,
      id,
      empty,
      { body: () => undefined },
    ),
  },
  home: {
    get: endpoint(
      "home.get",
      "GET",
      (i) => `/home${query(i ?? {})}`,
      z.object({ addressId: z.string().optional() }).optional(),
      s.HomeFeed,
      { auth: false },
    ),
  },
  categories: {
    list: endpoint(
      "categories.list",
      "GET",
      "/categories",
      empty,
      z.array(s.CategorySummary),
      { auth: false },
    ),
    get: endpoint(
      "categories.get",
      "GET",
      (i) => `/categories/${encoded(i.slug)}`,
      z.object({ slug: z.string() }),
      s.CategoryDetail,
      { auth: false },
    ),
  },
  services: {
    get: endpoint(
      "services.get",
      "GET",
      (i) => `/services/${encoded(i.id)}`,
      id,
      s.Service,
      { auth: false },
    ),
  },
  search: {
    get: endpoint(
      "search.get",
      "GET",
      (i) => `/search${query(i)}`,
      z.object({ q: z.string() }),
      s.SearchResult,
      { auth: false },
    ),
  },
  quotes: {
    create: endpoint(
      "quotes.create",
      "POST",
      "/quotes",
      s.QuoteRequest,
      s.Quote,
    ),
  },
  family: {
    list: endpoint("family.list", "GET", "/family", empty, z.array(s.Patient)),
    create: endpoint(
      "family.create",
      "POST",
      "/family",
      s.NewFamilyMember,
      s.Patient,
    ),
    get: endpoint(
      "family.get",
      "GET",
      (i) => `/family/${encoded(i.id)}`,
      id,
      s.PatientDetail,
    ),
    updateHealth: endpoint(
      "family.updateHealth",
      "PATCH",
      (i) => `/family/${encoded(i.id)}/health`,
      id.extend({ body: s.HealthDetailsInput }),
      s.PatientDetail,
      { body: (i) => i.body },
    ),
    withdrawPermission: endpoint(
      "family.withdrawPermission",
      "POST",
      (i) => `/family/${encoded(i.id)}/permission/withdraw`,
      id,
      s.Patient,
      { body: () => undefined },
    ),
  },
  uploads: {
    create: endpoint(
      "uploads.create",
      "POST",
      "/uploads",
      UploadInput,
      s.UploadTicket,
    ),
    complete: endpoint(
      "uploads.complete",
      "POST",
      (i) => `/uploads/${encoded(i.id)}/complete`,
      id,
      s.UploadedFile,
      { body: () => undefined },
    ),
  },
  slots: {
    list: endpoint(
      "slots.list",
      "GET",
      (i) => `/slots${query(i)}`,
      SlotsQuery,
      z.array(s.SlotDay),
    ),
    notify: endpoint(
      "slots.notify",
      "POST",
      "/slots/notify",
      z.object({
        date: s.IsoDate,
        addressId: z.string(),
        serviceIds: z.array(z.string()).min(1),
      }),
      empty,
    ),
  },
  bookings: {
    create: endpoint(
      "bookings.create",
      "POST",
      "/bookings",
      s.NewBooking,
      s.Booking,
      { idempotent: true },
    ),
    pay: endpoint(
      "bookings.pay",
      "POST",
      (i) => `/bookings/${encoded(i.id)}/payments`,
      id.extend({ body: z.object({ method: paymentMethod }) }),
      s.PaymentOrder,
      { body: (i) => i.body, idempotent: true },
    ),
    list: endpoint(
      "bookings.list",
      "GET",
      (i) => `/bookings${query(i)}`,
      z.object({
        tab: z.enum(["upcoming", "past", "cancelled"]),
        cursor: z.string().optional(),
      }),
      z.object({
        items: z.array(s.BookingCard),
        nextCursor: z.string().nullable(),
      }),
    ),
    get: endpoint(
      "bookings.get",
      "GET",
      (i) => `/bookings/${encoded(i.id)}`,
      id,
      s.Booking,
    ),
    events: endpoint(
      "bookings.events",
      "GET",
      (i) => `/bookings/${encoded(i.id)}/events`,
      id,
      s.BookingEvent,
      { stream: true },
    ),
    cancellationQuote: endpoint(
      "bookings.cancellationQuote",
      "GET",
      (i) => `/bookings/${encoded(i.id)}/cancellation-quote`,
      id,
      s.CancellationQuote,
    ),
    cancel: endpoint(
      "bookings.cancel",
      "POST",
      (i) => `/bookings/${encoded(i.id)}/cancel`,
      id.extend({ body: reason }),
      s.Booking,
      { body: (i) => i.body, idempotent: true },
    ),
    reschedule: endpoint(
      "bookings.reschedule",
      "POST",
      (i) => `/bookings/${encoded(i.id)}/reschedule`,
      id.extend({ body: z.object({ windowId: z.string() }) }),
      s.Booking,
      { body: (i) => i.body },
    ),
    summary: endpoint(
      "bookings.summary",
      "GET",
      (i) => `/bookings/${encoded(i.id)}/summary`,
      id,
      s.VisitSummary,
    ),
    receipt: endpoint(
      "bookings.receipt",
      "GET",
      (i) => `/bookings/${encoded(i.id)}/receipt`,
      id,
      link,
    ),
    report: endpoint(
      "bookings.report",
      "GET",
      (i) => `/bookings/${encoded(i.id)}/report`,
      id,
      link,
    ),
    rate: endpoint(
      "bookings.rate",
      "POST",
      (i) => `/bookings/${encoded(i.id)}/rating`,
      id.extend({ body: s.RatingInput }),
      empty,
      { body: (i) => i.body },
    ),
    call: endpoint(
      "bookings.call",
      "POST",
      (i) => `/bookings/${encoded(i.id)}/call`,
      id.extend({
        body: z.object({ target: z.enum(["professional", "care_team"]) }),
      }),
      z.object({ dialNumber: s.ContactPhone }),
      { body: (i) => i.body },
    ),
  },
  payments: {
    clientResult: endpoint(
      "payments.clientResult",
      "POST",
      (i) => `/payments/${encoded(i.id)}/client-result`,
      id.extend({ body: PaymentResult }),
      s.Booking,
      { body: (i) => i.body },
    ),
  },
  professionals: {
    get: endpoint(
      "professionals.get",
      "GET",
      (i) => `/professionals/${encoded(i.id)}`,
      id,
      s.ProfessionalProfile,
    ),
  },
  safetyConcerns: {
    create: endpoint(
      "safetyConcerns.create",
      "POST",
      "/safety-concerns",
      s.ConcernInput,
      z.object({
        reference: z.string(),
        callbackBy: s.IsoDateTime,
        callbackPhone: s.Phone,
      }),
    ),
  },
  support: {
    get: endpoint("support.get", "GET", "/support", empty, s.SupportInfo, {
      auth: false,
    }),
  },
} as const;

export type EndpointGroups = typeof endpoints;
export type AnyEndpoint = {
  [G in keyof EndpointGroups]: EndpointGroups[G][keyof EndpointGroups[G]];
}[keyof EndpointGroups];
export type Push =
  | { type: "booking.assigned"; bookingId: string; professionalName: string }
  | { type: "booking.on_the_way"; bookingId: string; etaMinutes: number }
  | { type: "booking.running_late"; bookingId: string; newArrival: string }
  | { type: "booking.completed"; bookingId: string }
  | { type: "booking.approval_result"; bookingId: string; approved: boolean }
  | { type: "refund.started"; bookingId: string; amountPaise: number }
  | { type: "concern.update"; reference: string };
