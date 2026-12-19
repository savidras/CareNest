import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Redis } from "ioredis";
import pg from "pg";
import { loadConfig } from "../config.js";

export const PG = Symbol("PG");
export const REDIS = Symbol("REDIS");

const logger = new Logger("Database");
// Without a listener, a dropped idle connection would crash the process.
const logError = (what: string) => (error: Error & { code?: string }) =>
  logger.error(`${what}: ${error.message || error.code || error.name}`);

/** One Postgres pool and one Redis client for the whole process, closed on shutdown. */
@Global()
@Module({
  providers: [
    {
      provide: PG,
      useFactory: () =>
        new pg.Pool({ connectionString: loadConfig().DATABASE_URL }).on(
          "error",
          logError("Postgres"),
        ),
    },
    {
      provide: REDIS,
      // Fail a command fast instead of queueing it while Redis is down.
      useFactory: () =>
        new Redis(loadConfig().REDIS_URL, { maxRetriesPerRequest: 1 }).on(
          "error",
          logError("Redis"),
        ),
    },
  ],
  exports: [PG, REDIS],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(
    @Inject(PG) private readonly pool: pg.Pool,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async onApplicationShutdown() {
    await Promise.allSettled([this.pool.end(), this.redis.quit()]);
  }
}
