import * as s from "@carenest/shared";
import * as seed from "./seed.ts";
import {
  categories,
  services,
  getService,
  pricedItems,
  quote,
} from "./catalogue.ts";
import {
  bookingCard,
  demoPdf,
  rebuildBooking,
  seedBookings,
  terminalStatuses,
} from "./bookings.ts";
import { findWindow, istDate, slotDays } from "./time.ts";
import {
  ApiError,
  apiError,
  checkOnline,
  createMockApi,
  defineMock,
  idempotencyKey,
  type ClientEnvironment,
  type MockHandlers,
} from "../transport.ts";
import { localize } from "./localization.ts";

export interface PatientMockOptions extends ClientEnvironment {
  demo?: boolean;
  /** Test seam. Normal calls use 300–800 ms and the first home load uses 1200 ms. */
  delay?: boolean;
  now?: () => number;
  random?: () => number;
  /** When sign-in runs on the real server, the app says whether someone is signed in there. */
  isSignedIn?: () => boolean;
}
const clone = <T>(value: T): T =>
  value === undefined ? value : JSON.parse(JSON.stringify(value));
const HOUR = 3600000;
const failureReason = "Your UPI app reported that the payment was declined.";
const visibilityNote =
  "Health details are shared only with the professional assigned to the visit.";
type Listener = (event: s.BookingEvent) => void;

export function createPatientMockApi(options: PatientMockOptions = {}) {
  const startedAt = Date.now();
  let offset = 0;
  const now = () =>
    (options.now?.() ??
      Date.parse(`${seed.DEMO_TODAY}T04:30:00Z`) + Date.now() - startedAt) +
    offset;
  const iso = (delta = 0) => new Date(now() + delta).toISOString();
  let me = s.Me.parse(seed.user);
  let addresses = seed.addresses.map((value) => s.Address.parse(value));
  let patients = seed.patients.map((value) =>
    s.PatientDetail.parse({
      conditions: null,
      allergies: null,
      medicines: null,
      emergencyContact: null,
      visibilityNote,
      ...value,
    }),
  );
  let consents = seed.consents.map((value) => s.Consent.parse(value));
  let bookings = new Map(
    seedBookings().map((booking) => [booking.id, booking]),
  );
  let session: s.Session | null = null;
  let nextBooking = 20342,
    nextConcern = 1042,
    nextEntity = 1;
  let firstHome = true,
    failNextPayment = false,
    lateMinutes = 0;
  const otp = new Map<
    string,
    { sentAt: number; failures: number; lockedUntil: number }
  >();
  const uploads = new Map<
    string,
    {
      ticket: s.UploadTicket;
      file: s.UploadedFile;
      uploaded: boolean;
      completed: boolean;
    }
  >();
  const payments = new Map<
    string,
    { bookingId: string; order: s.PaymentOrder; settled: boolean }
  >();
  const reservations = new Map<string, string>();
  const listeners = new Map<string, Set<Listener>>();
  const pushListeners = new Set<(push: s.Push) => void>();
  const idempotency = new Map<string, { input: string; result: unknown }>();
  const inFlight = new Map<
    string,
    { input: string; promise: Promise<unknown> }
  >();
  const waitlist: { pinCode: string; phone: string }[] = [];
  const slotNotifications: {
    date: string;
    addressId: string;
    serviceIds: string[];
  }[] = [];
  const ratings = new Set<string>();

  const signedIn = () =>
    options.isSignedIn?.() ??
    (!!session && Date.parse(session.expiresAt) > now());
  function requireSession() {
    if (!signedIn()) throw apiError(401, "UNAUTHENTICATED", "Please sign in.");
  }
  function emit(booking: s.Booking) {
    const event = s.BookingEvent.parse({
      bookingId: booking.id,
      status: booking.status,
      at: iso(),
    });
    for (const listener of listeners.get(booking.id) ?? [])
      listener(clone(event));
  }
  function push(value: s.Push) {
    if (options.demo)
      for (const listener of pushListeners) listener(clone(value));
  }
  function save(booking: s.Booking) {
    const updated = rebuildBooking(
      booking,
      now(),
      lateMinutes || seed.demoBooking.lateByMinutes,
    );
    if (ratings.has(updated.id)) updated.actions.canRate = false;
    bookings.set(updated.id, updated);
    return updated;
  }
  function getBooking(id: string) {
    const booking = bookings.get(id);
    if (!booking) throw apiError(404, "NOT_FOUND", "Booking not found.");
    if (
      booking.holdExpiresAt &&
      Date.parse(booking.holdExpiresAt) <= now() &&
      ["pending_payment", "payment_failed"].includes(booking.status)
    ) {
      booking.status = "expired";
      booking.holdExpiresAt = null;
      if (reservations.get(booking.window.id) === booking.id)
        reservations.delete(booking.window.id);
      save(booking);
      emit(booking);
    }
    return booking;
  }
  function address(id: string) {
    const value = addresses.find((value) => value.id === id);
    if (!value) throw apiError(404, "NOT_FOUND", "Address not found.");
    return value;
  }
  function patient(id: string) {
    const value = patients.find((value) => value.id === id);
    if (!value) throw apiError(404, "NOT_FOUND", "Family member not found.");
    return value;
  }
  function availableWindow(id: string, excluding?: string) {
    // Expire holds before considering a competing reservation.
    for (const booking of bookings.values()) getBooking(booking.id);
    const window = findWindow(id);
    const reserved = reservations.get(id);
    if (
      !window?.available ||
      Date.parse(window.start) <= now() ||
      (reserved && reserved !== excluding)
    ) {
      throw apiError(
        409,
        "SLOT_UNAVAILABLE",
        "This arrival window is no longer available.",
      );
    }
    return window;
  }
  function areaCheck(input: s.AddressInput): s.AreaCheck {
    const served = seed.servedPinPrefixes.some((prefix) =>
      input.pinCode.startsWith(prefix),
    );
    return {
      served,
      areaName: served ? `${input.area}, ${input.city} ${input.pinCode}` : null,
      availableCategorySlugs: served
        ? categories.map((category) => category.slug)
        : [],
      servedCities: seed.servedCities,
    };
  }
  function makeSession(isNewUser: boolean): s.Session {
    session = {
      accessToken: `mock_access_${idempotencyKey()}`,
      refreshToken: `mock_refresh_${idempotencyKey()}`,
      expiresAt: iso(HOUR),
      isNewUser,
    };
    return session;
  }
  function cancellationQuote(booking: s.Booking): s.CancellationQuote {
    if (!booking.actions.canCancel)
      throw apiError(
        409,
        "CANCEL_NOT_ALLOWED",
        "This visit cannot be cancelled now.",
      );
    const free =
      Date.parse(booking.window.start) - now() > 2 * HOUR ||
      (booking.status === "running_late" && lateMinutes > 60);
    const paid = booking.payment.state === "paid";
    const kept =
      free || !paid ? 0 : Math.min(15000, booking.payment.totalPaise);
    return {
      refundPaise: paid ? booking.payment.totalPaise - kept : 0,
      keptPaise: kept,
      freeCancellation: free,
      explanation: free
        ? "You qualify for a full refund."
        : "₹150 is kept for cancellation within 2 hours.",
      refundEta: "Back to your account in 3–5 working days.",
    };
  }
  const d = s.endpoints;
  const handlers: MockHandlers = {
    ...defineMock(d.auth.sendOtp, ({ phone }) => {
      const record = otp.get(phone);
      if (record && record.lockedUntil > now())
        throw apiError(
          429,
          "OTP_LOCKED",
          "Too many attempts. Try again later.",
          { retryAfterSec: Math.ceil((record.lockedUntil - now()) / 1000) },
        );
      if (record && now() - record.sentAt < 30000)
        throw apiError(
          429,
          "OTP_RESEND_TOO_SOON",
          "Please wait before requesting another code.",
          { retryAfterSec: Math.ceil((30000 - now() + record.sentAt) / 1000) },
        );
      otp.set(phone, {
        sentAt: now(),
        failures:
          record && now() - record.sentAt < 300000 ? record.failures : 0,
        lockedUntil: 0,
      });
      return { resendInSec: 30, expiresInSec: 300, codeLength: 6 as const };
    }),
    ...defineMock(d.auth.verifyOtp, ({ phone, code }) => {
      const record = otp.get(phone);
      if (record && record.lockedUntil > now())
        throw apiError(
          429,
          "OTP_LOCKED",
          "Too many attempts. Try again later.",
          { retryAfterSec: Math.ceil((record.lockedUntil - now()) / 1000) },
        );
      if (!record || now() - record.sentAt >= 300000)
        throw apiError(400, "OTP_INVALID", "Request a new code.", {
          triesLeft: 0,
        });
      if (code !== "123456") {
        record.failures++;
        if (record.failures >= 3) {
          record.lockedUntil = now() + 300000;
          throw apiError(
            429,
            "OTP_LOCKED",
            "Too many attempts. Try again later.",
            { retryAfterSec: 300 },
          );
        }
        throw apiError(400, "OTP_INVALID", "That code is incorrect.", {
          triesLeft: 3 - record.failures,
        });
      }
      const isNewUser = phone !== seed.user.phone;
      if (me.phone !== phone) {
        me = isNewUser
          ? {
              ...s.Me.parse(seed.user),
              id: `usr_${nextEntity++}`,
              fullName: "",
              phone,
              email: null,
              selfPatientId: `pat_${nextEntity++}`,
              defaultAddressId: null,
            }
          : s.Me.parse(seed.user);
        patients = isNewUser
          ? [
              s.PatientDetail.parse({
                ...seed.patients[0],
                id: me.selfPatientId,
                fullName: "",
                initials: "",
                conditions: null,
                allergies: null,
                medicines: null,
                emergencyContact: null,
                visibilityNote,
              }),
            ]
          : seed.patients.map((value) =>
              s.PatientDetail.parse({
                conditions: null,
                allergies: null,
                medicines: null,
                emergencyContact: null,
                visibilityNote,
                ...value,
              }),
            );
        addresses = isNewUser
          ? []
          : seed.addresses.map((value) => s.Address.parse(value));
        consents = isNewUser
          ? []
          : seed.consents.map((value) => s.Consent.parse(value));
        bookings = new Map(
          isNewUser ? [] : seedBookings().map((value) => [value.id, value]),
        );
        uploads.clear();
        payments.clear();
        reservations.clear();
        idempotency.clear();
        listeners.clear();
      }
      otp.delete(phone);
      return makeSession(isNewUser);
    }),
    ...defineMock(d.auth.refresh, ({ refreshToken }) => {
      if (!session || refreshToken !== session.refreshToken)
        throw apiError(401, "UNAUTHENTICATED", "Please sign in again.");
      return makeSession(session.isNewUser);
    }),
    ...defineMock(d.auth.logout, ({ refreshToken }) => {
      if (session?.refreshToken === refreshToken) {
        session = null;
        listeners.clear();
      }
      return undefined;
    }),
    ...defineMock(d.me.create, (input) => {
      me.fullName = input.fullName;
      me.email = input.email ?? null;
      Object.assign(patient(me.selfPatientId), {
        fullName: input.fullName,
        initials: initials(input.fullName),
      });
      consents = input.consents.map((value) => ({ ...value, at: iso() }));
      if (session) session.isNewUser = false;
      return me;
    }),
    ...defineMock(d.me.get, () => me),
    ...defineMock(d.me.update, (input) => {
      Object.assign(me, input);
      if (input.fullName)
        Object.assign(patient(me.selfPatientId), {
          fullName: input.fullName,
          initials: initials(input.fullName),
        });
      return me;
    }),
    ...defineMock(d.me.preferences, (input) => {
      Object.assign(me.preferences, input);
      return me.preferences;
    }),
    ...defineMock(d.me.consents, () => ({
      consents,
      familyPermissions: patients
        .filter(
          (value) =>
            value.relation !== "self" &&
            value.permissionActive &&
            value.permissionSince,
        )
        .map((value) => ({
          patientId: value.id,
          name: value.fullName,
          since: value.permissionSince!,
        })),
    })),
    ...defineMock(d.me.setConsent, ({ type, body }) => {
      const consent = { type, ...body, at: iso() };
      consents = consents.filter((value) => value.type !== type);
      consents.push(consent);
      return consent;
    }),
    ...defineMock(d.me.exportData, () => ({
      requestId: `export_${nextEntity++}`,
      expectedBy: iso(24 * HOUR),
    })),
    ...defineMock(d.me.deleteAccount, () => ({
      requestId: `deletion_${nextEntity++}`,
      expectedBy: iso(30 * 24 * HOUR),
    })),
    ...defineMock(d.geo.reverse, () => s.AddressInput.parse(seed.addresses[0])),
    ...defineMock(d.serviceability.check, areaCheck),
    ...defineMock(d.serviceability.waitlist, (input) => {
      waitlist.push(input);
      return undefined;
    }),
    ...defineMock(d.addresses.list, () => addresses),
    ...defineMock(d.addresses.create, (input) => {
      const value = s.Address.parse({
        ...input,
        id: `adr_${nextEntity++}`,
        oneLine: oneLine(input),
      });
      addresses.push(value);
      me.defaultAddressId ??= value.id;
      return value;
    }),
    ...defineMock(d.addresses.update, ({ id, body }) => {
      const value = address(id);
      Object.assign(value, body);
      value.oneLine = oneLine(value);
      return value;
    }),
    ...defineMock(d.addresses.remove, ({ id }) => {
      address(id);
      addresses = addresses.filter((value) => value.id !== id);
      if (me.defaultAddressId === id)
        me.defaultAddressId = addresses[0]?.id ?? null;
      return undefined;
    }),
    ...defineMock(d.home.get, (input) => {
      if (input?.addressId) requireSession();
      const selectedAddress = input?.addressId
        ? address(input.addressId)
        : signedIn() && me.defaultAddressId
          ? address(me.defaultAddressId)
          : null;
      const upcoming = signedIn()
        ? [...bookings.values()]
            .map((value) => getBooking(value.id))
            .find((value) => !terminalStatuses.has(value.status))
        : undefined;
      return {
        greetingName: signedIn() ? me.fullName.split(" ")[0] : null,
        address: selectedAddress,
        unreadNotifications: 0,
        categories: categories.filter((value) => value.slug !== "urgent"),
        mostBooked: seed.homeFeedLists.mostBooked.map(getService),
        forParents: seed.homeFeedLists.forParents.map(getService),
        bookAgain:
          signedIn() && me.phone === seed.user.phone
            ? seed.homeFeedLists.bookAgain
            : [],
        upcomingVisit: upcoming ? bookingCard(upcoming) : null,
        supportHours: seed.support.hours,
        priceNote: options.demo
          ? "Prices shown are demo prices. Final prices are confirmed before payment."
          : null,
      };
    }),
    ...defineMock(d.categories.list, () =>
      categories.filter((value) => value.slug !== "urgent"),
    ),
    ...defineMock(d.categories.get, ({ slug }) => {
      const category = categories.find((value) => value.slug === slug);
      if (!category) throw apiError(404, "NOT_FOUND", "Category not found.");
      const values = services.filter((value) => value.categorySlug === slug);
      return {
        ...category,
        description: category.subtitle,
        subcategories: [
          ...new Set(values.map((value) => value.subcategory)),
        ].map((name) => ({
          name,
          services: values.filter((value) => value.subcategory === name),
        })),
        footnote:
          slug === "tests-at-home" ? "Partner lab prices are extra." : null,
        emergencyWarning:
          slug === "urgent"
            ? "For a medical emergency, call 112. CareNest is not an emergency service."
            : null,
      };
    }),
    ...defineMock(d.services.get, ({ id }) => getService(id)),
    ...defineMock(d.search.get, ({ q }) => {
      const term = q.trim().toLocaleLowerCase();
      const matches = term
        ? services.filter((value) =>
            `${value.name} ${value.subcategory} ${localize(value.name, "hi")}`
              .toLocaleLowerCase()
              .includes(term),
          )
        : [];
      return {
        query: q,
        services: matches,
        suggestions: matches.length
          ? []
          : ["Nurse visit", "Physiotherapy", "Elderly care"],
      };
    }),
    ...defineMock(d.quotes.create, (input) => {
      if (input.addressId) address(input.addressId);
      return quote(input.items);
    }),
    ...defineMock(d.family.list, () =>
      patients.map((value) => s.Patient.parse(value)),
    ),
    ...defineMock(d.family.create, (input) => {
      const value = s.PatientDetail.parse({
        ...input,
        id: `pat_${nextEntity++}`,
        initials: initials(input.fullName),
        permissionSince: istDate(now()),
        permissionActive: true,
        conditions: null,
        allergies: null,
        medicines: null,
        emergencyContact: null,
        visibilityNote,
      });
      patients.push(value);
      return s.Patient.parse(value);
    }),
    ...defineMock(d.family.get, ({ id }) => patient(id)),
    ...defineMock(d.family.updateHealth, ({ id, body }) => {
      const value = patient(id);
      if (!value.permissionActive)
        throw apiError(
          403,
          "PERMISSION_MISSING",
          "Booking permission has been withdrawn.",
        );
      Object.assign(value, body);
      return value;
    }),
    ...defineMock(d.family.withdrawPermission, ({ id }) => {
      const value = patient(id);
      if (value.relation === "self")
        throw apiError(
          422,
          "INVALID_REQUEST",
          "Self permission cannot be withdrawn.",
        );
      value.permissionActive = false;
      return s.Patient.parse(value);
    }),
    ...defineMock(d.uploads.create, (input) => {
      const id = `upl_${nextEntity++}`;
      const ticket = s.UploadTicket.parse({
        uploadId: id,
        uploadUrl: `https://uploads.carenest.invalid/${id}`,
        headers: { "Content-Type": input.mimeType },
        maxBytes: 10 * 1024 * 1024,
      });
      uploads.set(id, {
        ticket,
        file: {
          uploadId: id,
          fileName: input.fileName,
          mimeType: input.mimeType,
          sizeBytes: input.sizeBytes,
        },
        uploaded: false,
        completed: false,
      });
      return ticket;
    }),
    ...defineMock(d.uploads.complete, ({ id }) => {
      const value = uploads.get(id);
      if (!value) throw apiError(404, "NOT_FOUND", "Upload not found.");
      if (!value.uploaded)
        throw apiError(
          409,
          "UPLOAD_INCOMPLETE",
          "Upload the file before completing it.",
        );
      value.completed = true;
      return value.file;
    }),
    ...defineMock(d.slots.list, (input) => {
      address(input.addressId);
      input.serviceIds.forEach(getService);
      for (const booking of bookings.values()) getBooking(booking.id);
      return slotDays(input.from, input.days).map((day) => {
        day.windows = day.windows.map((window) => ({
          ...window,
          available:
            window.available &&
            Date.parse(window.start) > now() &&
            !reservations.has(window.id),
        }));
        day.full = day.windows.every((window) => !window.available);
        return day;
      });
    }),
    ...defineMock(d.slots.notify, (input) => {
      address(input.addressId);
      input.serviceIds.forEach(getService);
      slotNotifications.push(input);
      return undefined;
    }),
    ...defineMock(d.bookings.create, (input) => {
      if (input.healthCheck.redFlagsPresent)
        throw apiError(
          422,
          "EMERGENCY_STOP",
          "Booking stopped. Nothing has been charged.",
        );
      const selectedPatient = patient(input.patientId);
      if (!selectedPatient.permissionActive)
        throw apiError(
          403,
          "PERMISSION_MISSING",
          "Booking permission is required for this family member.",
        );
      const selectedAddress = address(input.addressId);
      if (!areaCheck(selectedAddress).served)
        throw apiError(
          422,
          "AREA_NOT_SERVED",
          "This address is outside our service area.",
        );
      const pricing = quote(input.items);
      const prescription =
        input.healthCheck.prescriptionUploadId &&
        uploads.get(input.healthCheck.prescriptionUploadId);
      if (
        pricing.needsPrescription &&
        (!prescription || !prescription.completed)
      )
        throw apiError(
          422,
          "PRESCRIPTION_REQUIRED",
          "Upload the doctor’s order before booking.",
        );
      const window = availableWindow(input.windowId);
      const booking = s.Booking.parse({
        id: `CN-${nextBooking++}`,
        status: "pending_payment",
        headline: "",
        message: "",
        services: pricedItems(input.items).map((value) => ({
          serviceId: value.service.id,
          name: value.service.name,
          quantity: value.item.quantity,
          preference: value.preference?.label ?? null,
          amountPaise: value.amountPaise,
        })),
        patient: selectedPatient,
        address: selectedAddress,
        window,
        assignBy: null,
        holdExpiresAt: iso(600000),
        professional: null,
        visitCode: null,
        eta: null,
        revisedArrival: null,
        arrivedAt: null,
        finishedAt: null,
        timeline: [],
        payment: {
          totalPaise: pricing.totalPaise,
          method: null,
          state: "pending",
          label: "Payment pending",
        },
        actions: {
          canCancel: true,
          canReschedule: false,
          freeCancelUntil: null,
          canCall: false,
          canRate: false,
          hasSummary: false,
        },
        createdAt: iso(),
      });
      reservations.set(window.id, booking.id);
      return save(booking);
    }),
    ...defineMock(d.bookings.pay, ({ id, body }) => {
      const booking = getBooking(id);
      if (booking.status === "expired")
        throw apiError(409, "HOLD_EXPIRED", "Your slot hold has expired.");
      if (!["pending_payment", "payment_failed"].includes(booking.status))
        throw apiError(
          409,
          "PAYMENT_NOT_ALLOWED",
          "This booking does not need payment.",
        );
      const existing = [...payments.values()].find(
        (value) => value.bookingId === id && !value.settled,
      );
      if (existing) return existing.order;
      booking.payment.method = body.method;
      booking.payment.state = "pending";
      booking.status = "pending_payment";
      save(booking);
      const paymentId = `pay_${nextEntity++}`;
      const order: s.PaymentOrder = {
        paymentId,
        gateway: "razorpay",
        keyId: "rzp_test_simulated",
        orderId: `order_${nextEntity++}`,
        amountPaise: booking.payment.totalPaise,
        currency: "INR",
        simulated: true,
      };
      payments.set(paymentId, { bookingId: id, order, settled: false });
      return order;
    }),
    ...defineMock(d.payments.clientResult, async ({ id, body }) => {
      const value = payments.get(id);
      if (!value) throw apiError(404, "NOT_FOUND", "Payment not found.");
      let booking = getBooking(value.bookingId);
      if (value.settled) return booking;
      if (booking.status === "expired")
        throw apiError(409, "HOLD_EXPIRED", "Your slot hold has expired.");
      if (!["pending_payment", "payment_failed"].includes(booking.status))
        throw apiError(
          409,
          "PAYMENT_NOT_ALLOWED",
          "This booking cannot accept a payment.",
        );
      if (!("failed" in body) && body.razorpayOrderId !== value.order.orderId)
        throw apiError(422, "PAYMENT_INVALID", "Payment order does not match.");
      if (options.delay !== false) await sleep(2500);
      booking = getBooking(value.bookingId);
      if (value.settled) return booking;
      if (booking.status === "expired")
        throw apiError(409, "HOLD_EXPIRED", "Your slot hold has expired.");
      if (booking.status === "cancelled")
        throw apiError(
          409,
          "PAYMENT_NOT_ALLOWED",
          "This booking was cancelled.",
        );
      value.settled = true;
      if ("failed" in body || failNextPayment) {
        failNextPayment = false;
        booking.status = "payment_failed";
        booking.payment.state = "failed";
        booking.payment.label = "Payment failed";
        save(booking);
        emit(booking);
        throw apiError(402, "PAYMENT_FAILED", failureReason, {
          reason: "failed" in body ? body.reason : failureReason,
        });
      }
      const needsApproval = booking.services.some(
        (item) =>
          getService(item.serviceId).order === "doctors_order_and_approval",
      );
      booking.status = needsApproval ? "awaiting_approval" : "unassigned";
      booking.payment.state = needsApproval ? "on_hold" : "paid";
      booking.payment.label = needsApproval
        ? "Payment held pending approval"
        : "";
      booking.holdExpiresAt = null;
      booking.assignBy = new Date(
        Date.parse(booking.window.start) - 3 * HOUR,
      ).toISOString();
      save(booking);
      emit(booking);
      return booking;
    }),
    ...defineMock(d.bookings.list, ({ tab, cursor }) => {
      const values = [...bookings.values()]
        .map((value) => getBooking(value.id))
        .filter((value) =>
          tab === "past"
            ? value.status === "completed"
            : tab === "cancelled"
              ? ["cancelled", "expired", "approval_declined"].includes(
                  value.status,
                )
              : !terminalStatuses.has(value.status),
        );
      const start = cursor ? Number(cursor) : 0;
      if (!Number.isInteger(start) || start < 0)
        throw apiError(400, "INVALID_CURSOR", "Invalid list cursor.");
      return {
        items: values.slice(start, start + 20).map(bookingCard),
        nextCursor: start + 20 < values.length ? String(start + 20) : null,
      };
    }),
    ...defineMock(d.bookings.get, ({ id }) => getBooking(id)),
    ...defineMock(d.bookings.cancellationQuote, ({ id }) =>
      cancellationQuote(getBooking(id)),
    ),
    ...defineMock(d.bookings.cancel, ({ id }) => {
      const booking = getBooking(id);
      const cancellation = cancellationQuote(booking);
      const paid = booking.payment.state === "paid";
      booking.status = "cancelled";
      booking.holdExpiresAt = null;
      booking.payment.state = paid ? "refund_started" : "refunded";
      booking.payment.label = paid ? "Refund started" : "No charge";
      if (reservations.get(booking.window.id) === id)
        reservations.delete(booking.window.id);
      save(booking);
      emit(booking);
      if (paid)
        push({
          type: "refund.started",
          bookingId: id,
          amountPaise: cancellation.refundPaise,
        });
      return booking;
    }),
    ...defineMock(d.bookings.reschedule, ({ id, body }) => {
      const booking = getBooking(id);
      if (!booking.actions.canReschedule)
        throw apiError(
          409,
          "CANCEL_NOT_ALLOWED",
          "This visit cannot be rescheduled now.",
        );
      const window = availableWindow(body.windowId, id);
      if (reservations.get(booking.window.id) === id)
        reservations.delete(booking.window.id);
      reservations.set(window.id, id);
      booking.window = window;
      booking.status = "unassigned";
      booking.professional = null;
      booking.timeline = [];
      booking.assignBy = new Date(
        Date.parse(window.start) - 3 * HOUR,
      ).toISOString();
      save(booking);
      emit(booking);
      return booking;
    }),
    ...defineMock(d.bookings.summary, ({ id }) => {
      const booking = getBooking(id);
      if (booking.status !== "completed")
        throw apiError(
          409,
          "SUMMARY_UNAVAILABLE",
          "The summary is available after the visit.",
        );
      return {
        bookingId: id,
        professional: booking.professional!,
        patientName: booking.patient.fullName,
        visitStart: booking.arrivedAt!,
        visitEnd: booking.finishedAt!,
        serviceName: booking.services.map((value) => value.name).join(", "),
        consentNote: "Consent recorded at 10:43 AM.",
        ...seed.visitSummary,
      };
    }),
    ...defineMock(d.bookings.receipt, ({ id }) => {
      const booking = getBooking(id);
      return {
        url: demoPdf(`Receipt ${id} INR ${booking.payment.totalPaise / 100}`),
        expiresAt: iso(900000),
      };
    }),
    ...defineMock(d.bookings.report, ({ id }) => {
      const booking = getBooking(id);
      if (!booking.actions.hasSummary)
        throw apiError(
          409,
          "SUMMARY_UNAVAILABLE",
          "The report is available after the visit.",
        );
      return { url: demoPdf(`Visit report ${id}`), expiresAt: iso(900000) };
    }),
    ...defineMock(d.bookings.rate, ({ id }) => {
      const booking = getBooking(id);
      if (!booking.actions.canRate)
        throw apiError(
          409,
          "RATING_NOT_ALLOWED",
          "This visit cannot be rated now.",
        );
      ratings.add(id);
      save(booking);
      return undefined;
    }),
    ...defineMock(d.bookings.call, ({ id, body }) => {
      const booking = getBooking(id);
      if (body.target === "professional" && !booking.actions.canCall)
        throw apiError(
          409,
          "CALL_NOT_AVAILABLE",
          "Calling is not available now.",
        );
      return { dialNumber: "+911200000000" };
    }),
    ...defineMock(d.professionals.get, ({ id }) => {
      const value = seed.professionals.find((value) => value.id === id);
      if (value) return s.ProfessionalProfile.parse(value);
      if (id === "pro_sunita")
        return s.ProfessionalProfile.parse({
          ...seed.professionals[0],
          id,
          name: "Sunita Sharma",
          initials: "SS",
          role: "Physiotherapist",
          qualification: "BPT",
          checks: [],
        });
      throw apiError(404, "NOT_FOUND", "Professional not found.");
    }),
    ...defineMock(d.safetyConcerns.create, (input) => {
      if (input.bookingId) getBooking(input.bookingId);
      return {
        reference: `SC-${nextConcern++}`,
        callbackBy: iso(4 * HOUR),
        callbackPhone: me.phone,
      };
    }),
    ...defineMock(d.support.get, () => s.SupportInfo.parse(seed.support)),
  };
  const transport = createMockApi(handlers, options);
  const client: s.Api = {
    async request(endpoint, input, requestOptions) {
      checkOnline(options);
      requestOptions?.signal?.throwIfAborted();
      endpoint.request.parse(input);
      if (endpoint.auth) requireSession();
      if (endpoint.stream)
        throw new Error("Use bookings.events for subscriptions");
      const cacheKey = endpoint.idempotent
        ? `${me.id}:${endpoint.key}:${requestOptions?.idempotencyKey ?? idempotencyKey()}`
        : undefined;
      const fingerprint = JSON.stringify(input);
      if (cacheKey && idempotency.has(cacheKey)) {
        const cached = idempotency.get(cacheKey)!;
        if (cached.input !== fingerprint)
          throw apiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This key was already used for another request.",
          );
        return endpoint.response.parse(
          localize(
            clone(cached.result),
            options.getLanguage?.() ?? me.preferences.language,
          ),
        );
      }
      if (cacheKey && inFlight.has(cacheKey)) {
        const pending = inFlight.get(cacheKey)!;
        if (pending.input !== fingerprint)
          throw apiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This key was already used for another request.",
          );
        return endpoint.response.parse(
          localize(
            clone(await pending.promise),
            options.getLanguage?.() ?? me.preferences.language,
          ),
        );
      }
      const run = async () => {
        if (options.delay !== false) {
          const delay =
            endpoint.key === "home.get" && firstHome
              ? 1200
              : 300 + Math.floor((options.random?.() ?? Math.random()) * 501);
          if (endpoint.key === "home.get") firstHome = false;
          await sleep(delay, requestOptions?.signal);
        }
        if (endpoint.auth) requireSession();
        const result = await transport.request(endpoint, input, requestOptions);
        if (cacheKey)
          idempotency.set(cacheKey, {
            input: fingerprint,
            result: clone(result),
          });
        return result;
      };
      const promise = run();
      if (cacheKey) inFlight.set(cacheKey, { input: fingerprint, promise });
      try {
        return endpoint.response.parse(
          localize(
            clone(await promise),
            options.getLanguage?.() ?? me.preferences.language,
          ),
        );
      } catch (error) {
        if (error instanceof ApiError) {
          const language = options.getLanguage?.() ?? me.preferences.language;
          throw apiError(
            error.status,
            error.code,
            localize(error.message, language),
            localize(error.details, language),
          );
        }
        throw error;
      } finally {
        if (cacheKey) inFlight.delete(cacheKey);
      }
    },
    subscribe(bookingId, listener, requestOptions) {
      checkOnline(options);
      requireSession();
      getBooking(bookingId);
      if (requestOptions?.signal?.aborted) return () => {};
      const set = listeners.get(bookingId) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(bookingId, set);
      const unsubscribe = () => {
        set.delete(listener);
        if (!set.size) listeners.delete(bookingId);
        requestOptions?.signal?.removeEventListener("abort", unsubscribe);
      };
      requestOptions?.signal?.addEventListener("abort", unsubscribe, {
        once: true,
      });
      return unsubscribe;
    },
    async upload(ticket, bytes, requestOptions) {
      checkOnline(options);
      requireSession();
      requestOptions?.signal?.throwIfAborted();
      const value = uploads.get(ticket.uploadId);
      if (!value || value.ticket.uploadUrl !== ticket.uploadUrl)
        throw apiError(404, "NOT_FOUND", "Upload not found.");
      const size = bytes instanceof Blob ? bytes.size : bytes.byteLength;
      if (size > value.ticket.maxBytes || size !== value.file.sizeBytes)
        throw apiError(
          422,
          "INVALID_UPLOAD",
          "File size does not match the upload ticket.",
        );
      value.uploaded = true;
    },
  };
  const requireDemo = () => {
    if (!options.demo)
      throw new Error("Demo controls require EXPO_PUBLIC_DEMO=1");
  };
  const demo = {
    failNextPayment() {
      requireDemo();
      failNextPayment = true;
    },
    makeItLate(minutes = 20) {
      requireDemo();
      lateMinutes = Math.max(0, minutes);
    },
    advanceClock(milliseconds: number) {
      requireDemo();
      offset += milliseconds;
    },
    nextUpdate(id: string) {
      requireDemo();
      requireSession();
      const booking = getBooking(id);
      const transitions: Partial<Record<s.BookingStatus, s.BookingStatus>> = {
        awaiting_approval: "unassigned",
        unassigned: "assigned",
        assigned: "on_the_way",
        on_the_way: lateMinutes ? "running_late" : "in_progress",
        running_late: "in_progress",
        in_progress: "completed",
      };
      if (
        booking.status === "cancelled" &&
        booking.payment.state === "refund_started"
      ) {
        booking.payment.state = "refunded";
        booking.payment.label = "Refund complete";
      } else {
        const next = transitions[booking.status];
        if (!next) return clone(booking);
        if (booking.status === "awaiting_approval") {
          booking.payment.state = "paid";
          push({
            type: "booking.approval_result",
            bookingId: id,
            approved: true,
          });
        }
        booking.status = next;
      }
      save(booking);
      emit(booking);
      if (booking.status === "assigned")
        push({
          type: "booking.assigned",
          bookingId: id,
          professionalName: booking.professional!.name,
        });
      if (booking.status === "on_the_way")
        push({
          type: "booking.on_the_way",
          bookingId: id,
          etaMinutes: booking.eta!.minutes,
        });
      if (booking.status === "running_late")
        push({
          type: "booking.running_late",
          bookingId: id,
          newArrival: booking.revisedArrival!,
        });
      if (booking.status === "completed")
        push({ type: "booking.completed", bookingId: id });
      return clone(booking);
    },
    declineApproval(id: string) {
      requireDemo();
      requireSession();
      const booking = getBooking(id);
      if (booking.status !== "awaiting_approval")
        throw apiError(
          409,
          "INVALID_STATE",
          "Booking is not awaiting approval.",
        );
      booking.status = "approval_declined";
      booking.payment.state = "refunded";
      booking.payment.label = "Payment hold released";
      if (reservations.get(booking.window.id) === id)
        reservations.delete(booking.window.id);
      save(booking);
      emit(booking);
      push({ type: "booking.approval_result", bookingId: id, approved: false });
      return clone(booking);
    },
    onPush(listener: (event: s.Push) => void) {
      requireDemo();
      pushListeners.add(listener);
      return () => {
        pushListeners.delete(listener);
      };
    },
  };
  return Object.assign(client, { demo });
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
function oneLine(input: s.AddressInput) {
  return `${input.line1}, ${input.area}, ${input.city}, ${input.state} ${input.pinCode}`;
}
function sleep(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, milliseconds);
    signal?.addEventListener("abort", abort, { once: true });
  });
}
