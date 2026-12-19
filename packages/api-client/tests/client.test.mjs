import assert from "node:assert/strict";
import test from "node:test";
import { defineEndpoint, z } from "@carenest/shared";
import {
  ApiError,
  api,
  configureApi,
  createHttpApi,
  createMockApi,
  defineMock,
} from "../src/index.ts";

// A synthetic contract tests transport behavior without inventing domain APIs.
const endpoint = defineEndpoint({
  key: "test.echo",
  method: "POST",
  path: "/echo",
  request: z.object({ value: z.string() }),
  response: z.object({ echoed: z.string() }),
});

test("mock validates requests before invoking the handler and validates responses", async () => {
  let calls = 0;
  const mock = createMockApi(
    defineMock(endpoint, ({ value }) => {
      calls++;
      return { echoed: value };
    }),
  );
  assert.deepEqual(await mock.request(endpoint, { value: "hello" }), {
    echoed: "hello",
  });
  await assert.rejects(mock.request(endpoint, { value: 1 }));
  assert.equal(calls, 1);
  await assert.rejects(
    createMockApi({ "test.echo": () => ({ echoed: 1 }) }).request(endpoint, {
      value: "hello",
    }),
  );
});

test("missing mocks fail explicitly and aborted requests never invoke handlers", async () => {
  await assert.rejects(
    createMockApi({}).request(endpoint, { value: "hello" }),
    /No mock registered/,
  );
  const controller = new AbortController();
  controller.abort();
  let called = false;
  const mock = createMockApi({
    "test.echo": () => {
      called = true;
    },
  });
  await assert.rejects(
    mock.request(endpoint, { value: "hello" }, { signal: controller.signal }),
  );
  assert.equal(called, false);
});

test("HTTP preserves the API base path and sends headers, body and cancellation signal", async () => {
  const controller = new AbortController();
  const client = createHttpApi({
    baseUrl: "https://example.test/api/v1",
    getHeaders: async () => ({ Authorization: "Bearer test-token" }),
    fetch: async (url, init) => {
      assert.equal(url, "https://example.test/api/v1/echo");
      assert.equal(init.method, "POST");
      assert.equal(
        new Headers(init.headers).get("Authorization"),
        "Bearer test-token",
      );
      assert.equal(init.body, JSON.stringify({ value: "hello" }));
      assert.equal(init.signal, controller.signal);
      return Response.json({ echoed: "hello" });
    },
  });
  assert.deepEqual(
    await client.request(
      endpoint,
      { value: "hello" },
      { signal: controller.signal },
    ),
    { echoed: "hello" },
  );
});

test("HTTP GET encodes queries through path and omits the request body", async () => {
  const getEndpoint = {
    ...endpoint,
    method: "GET",
    path: ({ value }) => `echo?q=${encodeURIComponent(value)}`,
  };
  const client = createHttpApi({
    baseUrl: "https://example.test/api/",
    fetch: async (url, init) => {
      assert.equal(url, "https://example.test/api/echo?q=a%20b");
      assert.equal(init.body, undefined);
      return Response.json({ echoed: "a b" });
    },
  });
  await client.request(getEndpoint, { value: "a b" });
});

test("HTTP rejects invalid requests and responses, and preserves server errors", async () => {
  let calls = 0;
  const client = createHttpApi({
    baseUrl: "https://example.test",
    fetch: async () => {
      calls++;
      return Response.json({ echoed: 123 });
    },
  });
  await assert.rejects(client.request(endpoint, { value: false }));
  assert.equal(calls, 0);
  await assert.rejects(client.request(endpoint, { value: "hello" }));
  const failure = createHttpApi({
    baseUrl: "https://example.test",
    fetch: async () => new Response("Unavailable", { status: 503 }),
  });
  await assert.rejects(
    failure.request(endpoint, { value: "hello" }),
    (error) =>
      error instanceof ApiError &&
      error.status === 503 &&
      error.body === "Unavailable",
  );
});

test("shared api object delegates to the configured implementation", async () => {
  configureApi(
    createMockApi(defineMock(endpoint, ({ value }) => ({ echoed: value }))),
  );
  assert.deepEqual(await api.request(endpoint, { value: "configured" }), {
    echoed: "configured",
  });
});
