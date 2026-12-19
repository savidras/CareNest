import assert from "node:assert/strict";
import test from "node:test";
import { endpoints, Booking, IsoDateTime, SupportInfo } from "@carenest/shared";
import {
  ApiError,
  createPatientApi,
  createPatientMockApi,
} from "../src/index.ts";

const covered = new Set();
function fixture(settings = {}) {
  let time = Date.parse("2026-12-17T04:30:00Z");
  let online = true;
  const transport = createPatientMockApi({
    delay: false,
    demo: true,
    now: () => time,
    isOnline: () => online,
    ...settings,
  });
  const original = transport.request;
  transport.request = (endpoint, input, options) => {
    covered.add(endpoint.key);
    return original(endpoint, input, options);
  };
  return {
    api: createPatientApi(transport),
    demo: transport.demo,
    setTime: (value) => {
      time = Date.parse(value);
    },
    setOnline: (value) => {
      online = value;
    },
  };
}
async function login(api, phone = "+919876543210") {
  await api.auth.sendOtp({ phone });
  return api.auth.verifyOtp({ phone, code: "123456" });
}
const item = (
  serviceId = "svc_nurse_1h",
  quantity = 1,
  preferenceId = "any",
) => ({ serviceId, quantity, preferenceId });
const input = (extra = {}) => ({
  items: [item()],
  patientId: "pat_rajesh",
  addressId: "adr_home",
  windowId: "win_2026-12-18_1030",
  healthCheck: {
    redFlagsPresent: false,
    allergiesConfirmed: true,
    medicinesConfirmed: true,
  },
  acceptedTerms: true,
  patientPermissionConfirmed: true,
  ...extra,
});
const errorCode = (code) => (error) =>
  error instanceof ApiError && error.code === code;
async function payment(api, booking, method = "upi") {
  const order = await api.bookings.pay({ id: booking.id, body: { method } });
  return {
    order,
    result: {
      id: order.paymentId,
      body: {
        razorpayPaymentId: "simulated_payment",
        razorpayOrderId: order.orderId,
        razorpaySignature: "simulated_signature",
      },
    },
  };
}

test("guest catalogue, serviceability and home work without exposing account details", async () => {
  const { api } = fixture();
  const home = await api.home.get();
  assert.equal(home.greetingName, null);
  assert.equal(home.address, null);
  assert.equal(home.upcomingVisit, null);
  assert.deepEqual(home.bookAgain, []);
  await assert.rejects(
    api.home.get({ addressId: "adr_home" }),
    errorCode("UNAUTHENTICATED"),
  );
  await assert.rejects(api.family.list(), errorCode("UNAUTHENTICATED"));
  const categories = await api.categories.list();
  assert.equal(categories.length, 9);
  for (const category of [...categories, { slug: "urgent" }])
    await api.categories.get({ slug: category.slug });
  assert.equal(
    (await api.services.get({ id: "svc_nurse_1h" })).pricePaise,
    59900,
  );
  assert.ok((await api.search.get({ q: "nurse" })).services.length);
  assert.ok((await api.search.get({ q: "not-a-service" })).suggestions.length);
  const address = {
    line1: "A-1204, Ivory Towers",
    area: "Sector 121",
    city: "Noida",
    pinCode: "201301",
    state: "Uttar Pradesh",
    label: "home",
  };
  assert.equal((await api.serviceability.check(address)).served, true);
  const unserved = await api.serviceability.check({
    ...address,
    pinCode: "400001",
  });
  assert.equal(unserved.served, false);
  assert.deepEqual(unserved.availableCategorySlugs, []);
});

test("OTP enforces resend interval, failed-attempt countdown, lockout and expiry", async () => {
  const { api, demo } = fixture();
  const phone = "+919876543210";
  await api.auth.sendOtp({ phone });
  await assert.rejects(
    api.auth.sendOtp({ phone }),
    (e) => e.code === "OTP_RESEND_TOO_SOON" && e.details.retryAfterSec === 30,
  );
  for (const triesLeft of [2, 1])
    await assert.rejects(
      api.auth.verifyOtp({ phone, code: "000000" }),
      (e) => e.code === "OTP_INVALID" && e.details.triesLeft === triesLeft,
    );
  await assert.rejects(
    api.auth.verifyOtp({ phone, code: "000000" }),
    (e) => e.code === "OTP_LOCKED" && e.details.retryAfterSec === 300,
  );
  await assert.rejects(
    api.auth.verifyOtp({ phone, code: "123456" }),
    errorCode("OTP_LOCKED"),
  );
  demo.advanceClock(300000);
  assert.equal((await login(api)).isNewUser, false);
  await assert.rejects(
    api.auth.verifyOtp({ phone, code: "123456" }),
    errorCode("OTP_INVALID"),
  );
  const expiring = fixture();
  await expiring.api.auth.sendOtp({ phone });
  expiring.demo.advanceClock(300001);
  await assert.rejects(
    expiring.api.auth.verifyOtp({ phone, code: "123456" }),
    errorCode("OTP_INVALID"),
  );
});

test("new account, consents, preferences, export and deletion match the contracts", async () => {
  const { api } = fixture();
  let session = await login(api, "+919999999999");
  assert.equal(session.isNewUser, true);
  await assert.rejects(
    api.me.create({
      fullName: "Test Person",
      bookingFor: "self",
      consents: [],
    }),
  );
  const me = await api.me.create({
    fullName: "Test Person",
    bookingFor: "self",
    consents: [
      { type: "terms", granted: true, version: "2026-12" },
      { type: "privacy_notice", granted: true, version: "2026-12" },
    ],
  });
  assert.equal(me.phone, "+919999999999");
  assert.equal((await api.family.list()).length, 1);
  assert.equal((await api.addresses.list()).length, 0);
  assert.equal((await api.bookings.list({ tab: "upcoming" })).items.length, 0);
  await api.me.update({ fullName: "Test Updated", email: "test@example.com" });
  assert.equal((await api.me.get()).fullName, "Test Updated");
  assert.equal(
    (await api.me.preferences({ textSize: "large" })).textSize,
    "large",
  );
  await api.me.setConsent({
    type: "tips_offers",
    body: { granted: true, version: "2026-12" },
  });
  assert.equal((await api.me.consents()).consents.length, 3);
  assert.ok((await api.me.exportData()).requestId);
  assert.ok((await api.me.deleteAccount({ reason: "Testing" })).expectedBy);
  session = await api.auth.refresh({ refreshToken: session.refreshToken });
  await api.auth.logout({ refreshToken: session.refreshToken });
  await assert.rejects(api.me.get(), errorCode("UNAUTHENTICATED"));
  await assert.rejects(
    api.auth.refresh({ refreshToken: session.refreshToken }),
    errorCode("UNAUTHENTICATED"),
  );
});

test("address mutations, reverse geocoding, waitlist and slot notifications persist in memory", async () => {
  const { api } = fixture();
  await login(api);
  const reverse = await api.geo.reverse({ lat: 28.5, lng: 77.3 });
  assert.equal(reverse.line1, "A-1204, Ivory Towers");
  const created = await api.addresses.create({ ...reverse, label: "parents" });
  const updated = await api.addresses.update({
    id: created.id,
    body: { line1: "B-42, Sample Building" },
  });
  assert.match(updated.oneLine, /B-42/);
  await api.addresses.remove({ id: created.id });
  assert.equal((await api.addresses.list()).length, 1);
  assert.equal(
    await api.serviceability.waitlist({
      pinCode: "400001",
      phone: "+919876543210",
    }),
    undefined,
  );
  assert.equal(
    await api.slots.notify({
      date: "2026-12-20",
      addressId: "adr_home",
      serviceIds: ["svc_nurse_1h"],
    }),
    undefined,
  );
});

test("quotes calculate shift quantities, preferences, lab collection and reject mixed categories", async () => {
  const { api } = fixture();
  await login(api);
  assert.equal(
    (await api.quotes.create({ items: [item("svc_att_12h", 3)] })).totalPaise,
    329700,
  );
  assert.equal(
    (await api.quotes.create({ items: [item("svc_nurse_1h", 1, "female")] }))
      .totalPaise,
    69900,
  );
  const lab = await api.quotes.create({
    items: [item("svc_lab_hba1c", 1, null), item("svc_lab_lipid", 1, null)],
  });
  assert.equal(lab.totalPaise, 19900);
  assert.equal(
    lab.lines.filter((line) => line.amountPaise === 19900).length,
    1,
  );
  assert.equal(lab.lines.filter((line) => line.amountPaise === null).length, 2);
  assert.equal(lab.travelChargePaise, 0);
  await assert.rejects(
    api.quotes.create({ items: [item(), item("svc_physio_general", 1, null)] }),
    errorCode("CART_CATEGORY_MISMATCH"),
  );
  await assert.rejects(
    api.quotes.create({ items: [item("svc_nurse_1h", 2)] }),
    errorCode("INVALID_QUANTITY"),
  );
  await assert.rejects(
    api.quotes.create({ items: [item("svc_nurse_1h", 1, "missing")] }),
    errorCode("INVALID_PREFERENCE"),
  );
});

test("family health updates, withdrawal, red flags and prescription validation prevent invalid bookings", async () => {
  const { api } = fixture();
  await login(api);
  const created = await api.family.create({
    fullName: "Demo Parent",
    relation: "father",
    age: 70,
    sex: "male",
    permissionConfirmed: true,
  });
  const details = await api.family.updateHealth({
    id: created.id,
    body: { allergies: "Demo allergy" },
  });
  assert.equal(details.allergies, "Demo allergy");
  assert.equal((await api.family.get({ id: created.id })).age, 70);
  await api.family.withdrawPermission({ id: created.id });
  await assert.rejects(
    api.bookings.create(input({ patientId: created.id })),
    errorCode("PERMISSION_MISSING"),
  );
  await assert.rejects(
    api.bookings.create(
      input({
        healthCheck: {
          redFlagsPresent: true,
          allergiesConfirmed: true,
          medicinesConfirmed: true,
        },
      }),
    ),
    errorCode("EMERGENCY_STOP"),
  );
  await assert.rejects(
    api.bookings.create(input({ items: [item("svc_iv_fluid", 1, null)] })),
    errorCode("PRESCRIPTION_REQUIRED"),
  );
  assert.equal((await api.bookings.list({ tab: "upcoming" })).items.length, 1);
});

test("uploads enforce type, size, byte upload and completion before prescription use", async () => {
  const { api } = fixture();
  await login(api);
  await assert.rejects(
    api.uploads.create({
      purpose: "prescription",
      fileName: "x.exe",
      mimeType: "application/octet-stream",
      sizeBytes: 3,
    }),
  );
  await assert.rejects(
    api.uploads.create({
      purpose: "prescription",
      fileName: "x.pdf",
      mimeType: "application/pdf",
      sizeBytes: 10485761,
    }),
  );
  const ticket = await api.uploads.create({
    purpose: "prescription",
    fileName: "order.pdf",
    mimeType: "application/pdf",
    sizeBytes: 3,
  });
  await assert.rejects(
    api.uploads.complete({ id: ticket.uploadId }),
    errorCode("UPLOAD_INCOMPLETE"),
  );
  await assert.rejects(
    api.uploads.put(ticket, new Uint8Array(4)),
    errorCode("INVALID_UPLOAD"),
  );
  await api.uploads.put(ticket, new Uint8Array(3));
  assert.equal(
    (await api.uploads.complete({ id: ticket.uploadId })).fileName,
    "order.pdf",
  );
  const booking = await api.bookings.create(
    input({
      items: [item("svc_iv_fluid", 1, null)],
      healthCheck: {
        redFlagsPresent: false,
        allergiesConfirmed: true,
        medicinesConfirmed: true,
        prescriptionUploadId: ticket.uploadId,
      },
    }),
  );
  const { result } = await payment(api, booking);
  const paid = await api.payments.clientResult(result);
  assert.equal(paid.status, "awaiting_approval");
  assert.equal(paid.payment.state, "on_hold");
});

test("six IST slot days expose full day and full window as UTC timestamps", async () => {
  const { api } = fixture();
  await login(api);
  const days = await api.slots.list({
    addressId: "adr_home",
    serviceIds: ["svc_nurse_1h"],
  });
  assert.equal(days.length, 6);
  assert.equal(days[0].date, "2026-12-17");
  assert.equal(days.find((day) => day.date === "2026-12-20").full, true);
  assert.equal(
    days
      .find((day) => day.date === "2026-12-18")
      .windows.find((window) => window.id.endsWith("1200")).available,
    false,
  );
  const chosen = days
    .find((day) => day.date === "2026-12-18")
    .windows.find((window) => window.id.endsWith("1030"));
  assert.equal(chosen.start, "2026-12-18T05:00:00.000Z");
  IsoDateTime.parse(chosen.start);
  await assert.rejects(
    api.bookings.create(input({ windowId: "win_2026-12-20_1030" })),
    errorCode("SLOT_UNAVAILABLE"),
  );
});

test("clinical approval can approve or decline without capturing a declined payment", async () => {
  for (const approved of [true, false]) {
    const { api, demo } = fixture();
    await login(api);
    const ticket = await api.uploads.create({
      purpose: "prescription",
      fileName: "order.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1,
    });
    await api.uploads.put(ticket, new Uint8Array(1));
    await api.uploads.complete({ id: ticket.uploadId });
    const booking = await api.bookings.create(
      input({
        items: [item("svc_iv_fluid", 1, null)],
        healthCheck: {
          redFlagsPresent: false,
          allergiesConfirmed: true,
          medicinesConfirmed: true,
          prescriptionUploadId: ticket.uploadId,
        },
      }),
    );
    const { result } = await payment(api, booking);
    await api.payments.clientResult(result);
    if (approved) demo.nextUpdate(booking.id);
    else demo.declineApproval(booking.id);
    const updated = await api.bookings.get({ id: booking.id });
    assert.equal(updated.status, approved ? "unassigned" : "approval_declined");
    assert.equal(updated.payment.state, approved ? "paid" : "refunded");
    if (!approved) assert.equal(updated.actions.canCancel, false);
  }
});

test("first home load exposes the skeleton interval and subsequent mock calls use normal latency", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { api } = fixture({ delay: true, random: () => 0 });
  let settled = false;
  const first = api.home.get().then((result) => {
    settled = true;
    return result;
  });
  context.mock.timers.tick(1199);
  await Promise.resolve();
  assert.equal(settled, false);
  context.mock.timers.tick(1);
  await first;
  settled = false;
  const second = api.home.get().then((result) => {
    settled = true;
    return result;
  });
  context.mock.timers.tick(299);
  await Promise.resolve();
  assert.equal(settled, false);
  context.mock.timers.tick(1);
  await second;
});

test("concurrent idempotent booking writes create one booking and reject key conflicts", async () => {
  const { api } = fixture();
  await login(api);
  const options = { idempotencyKey: "create-1" };
  const [one, two] = await Promise.all([
    api.bookings.create(input(), options),
    api.bookings.create(input(), options),
  ]);
  assert.equal(one.id, "CN-20342");
  assert.equal(one.id, two.id);
  assert.equal(one.status, "pending_payment");
  assert.equal(
    Date.parse(one.holdExpiresAt) - Date.parse(one.createdAt),
    600000,
  );
  assert.equal((await api.bookings.list({ tab: "upcoming" })).items.length, 2);
  await assert.rejects(
    api.bookings.create(input({ patientId: "pat_sunita" }), options),
    errorCode("IDEMPOTENCY_CONFLICT"),
  );
  await assert.rejects(
    api.bookings.create(input()),
    errorCode("SLOT_UNAVAILABLE"),
  );
  await api.bookings.cancel(
    { id: one.id, body: {} },
    { idempotencyKey: "cancel-1" },
  );
  await api.bookings.cancel(
    { id: one.id, body: {} },
    { idempotencyKey: "cancel-1" },
  );
});

test("expired holds reject payment and release the arrival window", async () => {
  const { api, demo } = fixture();
  await login(api);
  const booking = await api.bookings.create(input());
  demo.advanceClock(600001);
  await assert.rejects(
    api.bookings.pay({ id: booking.id, body: { method: "upi" } }),
    errorCode("HOLD_EXPIRED"),
  );
  assert.equal((await api.bookings.get({ id: booking.id })).status, "expired");
  assert.equal((await api.bookings.create(input())).id, "CN-20343");
});

test("failed simulated payment can be retried with a new order and the same hold", async () => {
  const { api, demo } = fixture();
  await login(api);
  const booking = await api.bookings.create(input());
  const first = await payment(api, booking);
  demo.failNextPayment();
  await assert.rejects(
    api.payments.clientResult(first.result),
    errorCode("PAYMENT_FAILED"),
  );
  assert.equal(
    (await api.bookings.get({ id: booking.id })).status,
    "payment_failed",
  );
  const retry = await payment(api, booking, "card");
  assert.notEqual(first.order.paymentId, retry.order.paymentId);
  const [one, two] = await Promise.all([
    api.payments.clientResult(retry.result),
    api.payments.clientResult(retry.result),
  ]);
  assert.equal(one.status, "unassigned");
  assert.equal(two.payment.state, "paid");
  assert.equal(one.holdExpiresAt, null);
});

test("demo advances tracking, emits events, provides summary, receipt, report, rating and masked call", async () => {
  const { api, demo } = fixture();
  await login(api);
  const events = [];
  covered.add("bookings.events");
  const unsubscribe = api.bookings.events("CN-20341", (event) =>
    events.push(event),
  );
  const pushes = [];
  const stopPush = demo.onPush((push) => pushes.push(push));
  assert.equal(demo.nextUpdate("CN-20341").status, "assigned");
  assert.equal((await api.bookings.get({ id: "CN-20341" })).visitCode, "7316");
  const professional = await api.professionals.get({ id: "pro_priya" });
  assert.equal(professional.name, "Priya Verma");
  assert.equal(
    (
      await api.bookings.call({
        id: "CN-20341",
        body: { target: "professional" },
      })
    ).dialNumber,
    "+911200000000",
  );
  assert.equal(demo.nextUpdate("CN-20341").eta.minutes, 15);
  demo.makeItLate();
  assert.equal(demo.nextUpdate("CN-20341").status, "running_late");
  assert.equal(demo.nextUpdate("CN-20341").status, "in_progress");
  await assert.rejects(
    api.bookings.cancel({ id: "CN-20341", body: {} }),
    errorCode("CANCEL_NOT_ALLOWED"),
  );
  assert.equal(demo.nextUpdate("CN-20341").status, "completed");
  const summary = await api.bookings.summary({ id: "CN-20341" });
  assert.equal(summary.visitStart, "2026-12-18T05:11:00.000Z");
  assert.equal(summary.visitEnd, "2026-12-18T06:02:00.000Z");
  assert.equal(summary.readings[0].value, "138/86");
  assert.match(
    (await api.bookings.receipt({ id: "CN-20341" })).url,
    /^data:application\/pdf/,
  );
  assert.match(
    (await api.bookings.report({ id: "CN-20341" })).url,
    /^data:application\/pdf/,
  );
  assert.equal(
    await api.bookings.rate({
      id: "CN-20341",
      body: { stars: 5, tags: ["gentle_care"] },
    }),
    undefined,
  );
  assert.equal(
    (await api.bookings.get({ id: "CN-20341" })).actions.canRate,
    false,
  );
  assert.equal((await api.bookings.list({ tab: "past" })).items.length, 2);
  assert.equal(events.length, 5);
  assert.ok(pushes.some((push) => push.type === "booking.completed"));
  unsubscribe();
  stopPush();
});

test("cancellation quotes charge 150 rupees within two hours and waive it for lateness over 60 minutes", async () => {
  const f = fixture();
  const session = await login(f.api);
  assert.equal(
    (await f.api.bookings.cancellationQuote({ id: "CN-20341" })).refundPaise,
    59900,
  );
  f.setTime("2026-12-18T04:00:00Z");
  await f.api.auth.refresh({ refreshToken: session.refreshToken });
  const quote = await f.api.bookings.cancellationQuote({ id: "CN-20341" });
  assert.equal(quote.keptPaise, 15000);
  assert.equal(quote.refundPaise, 44900);
  f.demo.makeItLate(61);
  f.demo.nextUpdate("CN-20341");
  f.demo.nextUpdate("CN-20341");
  f.demo.nextUpdate("CN-20341");
  assert.equal(
    (await f.api.bookings.cancellationQuote({ id: "CN-20341" })).refundPaise,
    59900,
  );
  const cancelled = await f.api.bookings.cancel({
    id: "CN-20341",
    body: { reason: "Testing" },
  });
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.payment.state, "refund_started");
  assert.equal(cancelled.timeline[2].state, "upcoming");
  f.demo.nextUpdate("CN-20341");
  assert.equal(
    (await f.api.bookings.get({ id: "CN-20341" })).payment.state,
    "refunded",
  );
});

test("rescheduling keeps ID, releases the old window and resets assignment", async () => {
  const { api, demo } = fixture();
  await login(api);
  demo.nextUpdate("CN-20341");
  const booking = await api.bookings.reschedule({
    id: "CN-20341",
    body: { windowId: "win_2026-12-19_0930" },
  });
  assert.equal(booking.id, "CN-20341");
  assert.equal(booking.status, "unassigned");
  assert.equal(booking.professional, null);
  assert.equal(booking.window.start, "2026-12-19T04:00:00.000Z");
});

test("support landline fixtures validate and concern references increment with a four-hour callback", async () => {
  const { api } = fixture();
  await login(api);
  SupportInfo.parse(await api.support.get());
  const body = {
    bookingId: "CN-20341",
    topic: "quality_of_care",
    description: "Fictional demo concern for testing.",
  };
  const one = await api.safetyConcerns.create(body);
  const two = await api.safetyConcerns.create(body);
  assert.equal(one.reference, "SC-1042");
  assert.equal(two.reference, "SC-1043");
  assert.equal(one.callbackBy, "2026-12-17T08:30:00.000Z");
  assert.equal(one.callbackPhone, "+919876543210");
});

test("Hindi responses keep machine fields intact and satisfy the same schemas", async () => {
  const { api, demo } = fixture({ getLanguage: () => "hi" });
  await login(api);
  assert.equal(
    (await api.services.get({ id: "svc_nurse_1h" })).name,
    "घर पर सामान्य नर्स विज़िट",
  );
  const category = await api.categories.get({ slug: "home-nursing" });
  assert.equal(category.slug, "home-nursing");
  assert.equal((await api.search.get({ q: "नर्स" })).services.length > 0, true);
  demo.nextUpdate("CN-20341");
  const booking = await api.bookings.get({ id: "CN-20341" });
  Booking.parse(booking);
  assert.equal(booking.status, "assigned");
  assert.equal(booking.headline, "नर्स नियुक्त");
  assert.equal(booking.patient.fullName, "Rajesh Sharma");
});

test("offline writes reject before mutation, inputs remain intact, and demo controls are disabled by default", async () => {
  const { api, setOnline } = fixture();
  await login(api);
  const request = input();
  setOnline(false);
  await assert.rejects(api.bookings.create(request), errorCode("OFFLINE"));
  assert.equal(request.patientId, "pat_rajesh");
  setOnline(true);
  assert.equal((await api.bookings.list({ tab: "upcoming" })).items.length, 1);
  const disabled = createPatientMockApi({ delay: false });
  assert.throws(() => disabled.demo.failNextPayment(), /EXPO_PUBLIC_DEMO/);
});

test("every JSON endpoint and the booking event endpoint was exercised", () => {
  const expected = Object.values(endpoints).flatMap((group) =>
    Object.values(group).map((endpoint) => endpoint.key),
  );
  assert.deepEqual(
    expected.filter((key) => !covered.has(key)),
    [],
  );
});
