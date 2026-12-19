import assert from "node:assert/strict";
import test from "node:test";
import { endpoints } from "@carenest/shared";
import { createHttpApi, createPatientApi } from "../src/index.ts";

const newSession = {
  accessToken: "new-token",
  refreshToken: "new-refresh",
  expiresAt: "2026-12-18T10:00:00Z",
  isNewUser: false,
};
const preferences = {
  language: "en",
  textSize: "default",
  notifications: { sms: true, whatsapp: true, push: true },
};

test("HTTP refresh retries preserve body, language and idempotency key", async () => {
  let token = "expired-token";
  let refreshCount = 0;
  const keys = [];
  const api = createPatientApi(
    createHttpApi({
      baseUrl: "https://example.test/v1",
      getAccessToken: () => token,
      getRefreshToken: () => "refresh",
      getLanguage: () => "hi",
      onSession: (session) => {
        token = session.accessToken;
      },
      fetch: async (url, init) => {
        const headers = new Headers(init.headers);
        if (url.endsWith("/auth/refresh")) {
          refreshCount++;
          assert.deepEqual(JSON.parse(init.body), { refreshToken: "refresh" });
          assert.equal(headers.has("Authorization"), false);
          return Response.json(newSession);
        }
        assert.equal(url, "https://example.test/v1/bookings/CN-20341/payments");
        assert.deepEqual(JSON.parse(init.body), { method: "upi" });
        assert.equal(headers.get("Accept-Language"), "hi");
        keys.push(headers.get("Idempotency-Key"));
        if (headers.get("Authorization") === "Bearer expired-token")
          return Response.json(
            { error: { code: "UNAUTHENTICATED", message: "Expired" } },
            { status: 401 },
          );
        return Response.json({
          paymentId: "pay_1",
          gateway: "razorpay",
          keyId: "key",
          orderId: "order_1",
          amountPaise: 59900,
          currency: "INR",
          simulated: false,
        });
      },
    }),
  );
  await api.bookings.pay(
    { id: "CN-20341", body: { method: "upi" } },
    { idempotencyKey: "payment-attempt-1" },
  );
  assert.equal(refreshCount, 1);
  assert.deepEqual(keys, ["payment-attempt-1", "payment-attempt-1"]);
});

test("concurrent 401 responses share one refresh and failed refresh clears credentials", async () => {
  let token = "old";
  let count = 0;
  let unauthenticated = 0;
  let cleared = 0;
  const client = createHttpApi({
    baseUrl: "https://example.test/v1",
    getAccessToken: () => token,
    getRefreshToken: () => "refresh",
    onSession: (session) => {
      token = session.accessToken;
    },
    fetch: async (url, init) => {
      if (url.endsWith("/auth/refresh")) {
        count++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return Response.json(newSession);
      }
      return new Headers(init.headers).get("Authorization") === "Bearer old"
        ? new Response(null, { status: 401 })
        : Response.json(preferences);
    },
  });
  await Promise.all([
    client.request(endpoints.me.preferences, {}),
    client.request(endpoints.me.preferences, {}),
  ]);
  assert.equal(count, 1);
  const failed = createHttpApi({
    baseUrl: "https://example.test/v1",
    getAccessToken: () => "old",
    getRefreshToken: () => "bad",
    onSession: (session) => {
      assert.equal(session, null);
      cleared++;
    },
    onUnauthenticated: () => {
      unauthenticated++;
    },
    fetch: async () =>
      Response.json(
        {
          error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
        },
        { status: 401 },
      ),
  });
  await assert.rejects(
    failed.request(endpoints.me.get, undefined),
    (error) => error.code === "UNAUTHENTICATED",
  );
  assert.equal(cleared, 1);
  assert.equal(unauthenticated, 1);
});

test("public home supports optional auth, auth endpoints omit bearer, and protected calls require credentials", async () => {
  const headersSeen = [];
  const client = createHttpApi({
    baseUrl: "https://example.test/v1",
    getAccessToken: () => "token",
    fetch: async (url, init) => {
      headersSeen.push(new Headers(init.headers).get("Authorization"));
      return url.endsWith("/auth/logout")
        ? new Response(null, { status: 204 })
        : Response.json([]);
    },
  });
  await client.request(endpoints.categories.list, undefined);
  await client.request(endpoints.auth.logout, { refreshToken: "r" });
  assert.deepEqual(headersSeen, ["Bearer token", null]);
  const guest = createHttpApi({
    baseUrl: "https://example.test/v1",
    fetch: async () => {
      throw new Error("Must not be called");
    },
  });
  await assert.rejects(
    guest.request(endpoints.me.get, undefined),
    (error) => error.code === "UNAUTHENTICATED",
  );
});

test("storage uploads forward signed headers without API credentials and reject offline writes", async () => {
  let online = true;
  let requests = 0;
  const api = createPatientApi(
    createHttpApi({
      baseUrl: "https://example.test/v1",
      isOnline: () => online,
      getAccessToken: () => "secret",
      fetch: async (url, init) => {
        requests++;
        assert.equal(url, "https://storage.example.test/file?signature=test");
        assert.equal(init.method, "PUT");
        assert.equal(new Headers(init.headers).has("Authorization"), false);
        assert.equal(
          new Headers(init.headers).get("Content-Type"),
          "application/pdf",
        );
        return new Response(null, { status: 200 });
      },
    }),
  );
  const ticket = {
    uploadId: "upl_1",
    uploadUrl: "https://storage.example.test/file?signature=test",
    headers: { "Content-Type": "application/pdf" },
    maxBytes: 10485760,
  };
  await api.uploads.put(ticket, new Uint8Array([1, 2, 3]));
  online = false;
  await assert.rejects(
    api.uploads.put(ticket, new Uint8Array([1])),
    (error) => error.code === "OFFLINE",
  );
  await assert.rejects(
    api.me.update({ fullName: "Demo" }),
    (error) => error.code === "OFFLINE",
  );
  assert.equal(requests, 1);
});

test("SSE parses split frames, ignores heartbeat comments and isolates booking IDs", async () => {
  const encoder = new TextEncoder();
  const events = [];
  const api = createPatientApi(
    createHttpApi({
      baseUrl: "https://example.test/v1",
      getAccessToken: () => "token",
      fetch: async (url, init) => {
        assert.equal(url, "https://example.test/v1/bookings/CN-20341/events");
        assert.equal(
          new Headers(init.headers).get("Accept"),
          "text/event-stream",
        );
        return new Response(
          new ReadableStream({
            start(controller) {
              for (const chunk of [
                ": heartbeat\r\n\r\n",
                'event: booking\r\ndata: {"bookingId":"CN-',
                '20341","status":"assigned","at":"2026-12-18T04:00:00Z"}\r\n\r\n',
                'data: {"bookingId":"other","status":"assigned","at":"2026-12-18T04:00:00Z"}\n\n',
              ])
                controller.enqueue(encoder.encode(chunk));
              controller.close();
            },
          }),
          { headers: { "Content-Type": "text/event-stream" } },
        );
      },
    }),
  );
  const received = Promise.withResolvers();
  const unsubscribe = api.bookings.events(
    "CN-20341",
    (event) => {
      events.push(event);
      received.resolve();
    },
    { onError: received.reject },
  );
  await received.promise;
  await new Promise((resolve) => setTimeout(resolve, 0));
  unsubscribe();
  assert.equal(events.length, 1);
  assert.equal(events[0].status, "assigned");
});

test("path parameters never leak into request bodies and 204 responses validate as undefined", async () => {
  const client = createHttpApi({
    baseUrl: "https://example.test/v1",
    getAccessToken: () => "token",
    fetch: async (url, init) => {
      assert.equal(url, "https://example.test/v1/bookings/CN-20341/rating");
      assert.deepEqual(JSON.parse(init.body), { stars: 5, tags: [] });
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(
    await client.request(endpoints.bookings.rate, {
      id: "CN-20341",
      body: { stars: 5, tags: [] },
    }),
    undefined,
  );
});
