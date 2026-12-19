import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { Redis } from "ioredis";
import type pg from "pg";
import { PG, REDIS } from "./database/database.module.js";

@Controller("health")
export class HealthController {
  constructor(
    @Inject(PG) private readonly pool: pg.Pool,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  @Get()
  async check() {
    const [postgres, redis] = await Promise.allSettled([
      this.pool
        .query<{ postgis: string }>("select postgis_version() as postgis")
        .then((r) => r.rows[0]?.postgis),
      this.redis.ping(),
    ]);
    const details = {
      postgres:
        postgres.status === "fulfilled"
          ? `ok (PostGIS ${postgres.value})`
          : "down",
      redis: redis.status === "fulfilled" ? "ok" : "down",
    };
    if (postgres.status === "rejected" || redis.status === "rejected") {
      throw new ServiceUnavailableException({
        code: "UNAVAILABLE",
        message: "A dependency is down",
        details,
      });
    }
    return { status: "ok", ...details };
  }
}
