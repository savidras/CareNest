import "reflect-metadata";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, expect, test } from "vitest";
import type { INestApplication } from "@nestjs/common";
import { AppModule } from "../src/app.module.js";
import { ErrorFilter } from "../src/common/error.filter.js";
import { PG, REDIS } from "../src/database/database.module.js";

let app: INestApplication;
afterEach(() => app?.close());

// Fakes stand in for Postgres and Redis, so CI needs no Docker.
async function boot(redisUp: boolean) {
  const pool = {
    query: async () => ({ rows: [{ postgis: "3.6" }] }),
    end: async () => {},
  };
  const redis = {
    ping: async () => (redisUp ? "PONG" : Promise.reject(new Error("down"))),
    quit: async () => "OK",
  };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PG)
    .useValue(pool)
    .overrideProvider(REDIS)
    .useValue(redis)
    .compile();
  app = moduleRef
    .createNestApplication()
    .setGlobalPrefix("v1")
    .useGlobalFilters(new ErrorFilter());
  await app.init();
  return request(app.getHttpServer());
}

test("health is ok when Postgres and Redis answer", async () => {
  const res = await (await boot(true)).get("/v1/health").expect(200);
  expect(res.body).toEqual({
    status: "ok",
    postgres: "ok (PostGIS 3.6)",
    redis: "ok",
  });
});

test("health is 503 in the error shape when a dependency is down", async () => {
  const res = await (await boot(false)).get("/v1/health").expect(503);
  expect(res.body).toEqual({
    error: {
      code: "UNAVAILABLE",
      message: "A dependency is down",
      details: { postgres: "ok (PostGIS 3.6)", redis: "down" },
    },
  });
});

test("unknown routes use the error shape", async () => {
  const res = await (await boot(true)).get("/v1/nope").expect(404);
  expect(res.body.error.code).toBe("NOT_FOUND");
});
