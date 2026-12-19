import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { ErrorFilter } from "./common/error.filter.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const app = await NestFactory.create(AppModule);
app.setGlobalPrefix("v1");
app.useGlobalFilters(new ErrorFilter());
app.enableShutdownHooks();
await app.listen(config.PORT);
