import assert from "node:assert/strict";
import test from "node:test";
import { endpoints } from "@carenest/shared";
import {
  API_AREAS,
  createPatientMockApi,
  parseApiAreas,
  splitApi,
} from "../src/index.ts";

const recorder = (name, calls) => ({
  request: async (endpoint) => {
    calls.push(`${name}:${endpoint.key}`);
    return undefined;
  },
});

test("every endpoint group belongs to exactly one switchable area", () => {
  const covered = Object.values(API_AREAS).flat();
  assert.deepEqual([...covered].sort(), Object.keys(endpoints).sort());
  assert.equal(new Set(covered).size, covered.length);
});

test("area lists ignore unknown names and accept all", () => {
  assert.deepEqual(parseApiAreas(" auth, catalogue ,nope"), ["auth", "catalogue"]);
  assert.deepEqual(parseApiAreas(undefined), []);
  assert.deepEqual(parseApiAreas("all"), Object.keys(API_AREAS));
});

test("listed areas go to the real server and the rest to the mock", async () => {
  const calls = [];
  const client = splitApi(recorder("real", calls), recorder("mock", calls), ["auth"]);
  await client.request(endpoints.auth.sendOtp, { phone: "+919876543210" });
  await client.request(endpoints.me.get, undefined);
  await client.request(endpoints.bookings.list, { tab: "upcoming" });
  assert.deepEqual(calls, ["real:auth.sendOtp", "real:me.get", "mock:bookings.list"]);
});

test("mock areas accept a real sign-in", async () => {
  let signedIn = false;
  const mock = createPatientMockApi({ delay: false, isSignedIn: () => signedIn });
  await assert.rejects(mock.request(endpoints.family.list, undefined), { code: "UNAUTHENTICATED" });
  signedIn = true;
  assert.ok((await mock.request(endpoints.family.list, undefined)).length > 0);
});
