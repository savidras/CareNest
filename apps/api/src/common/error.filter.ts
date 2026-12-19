import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";

/**
 * Every error leaves as `{ error: { code, message, details? } }` (docs/api/patient-v0.1.md).
 * Throw `new HttpException({ code, message, details }, status)` for a domain code;
 * otherwise the code is the HTTP status name, e.g. NOT_FOUND.
 */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger("Error");

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host
      .switchToHttp()
      .getResponse<{ status(code: number): { json(body: unknown): void } }>();
    if (!(exception instanceof HttpException)) {
      this.logger.error(exception);
      res
        .status(500)
        .json({ error: { code: "INTERNAL", message: "Something went wrong" } });
      return;
    }
    const status = exception.getStatus();
    const body = exception.getResponse();
    const given =
      typeof body === "object"
        ? (body as { code?: unknown; message?: unknown; details?: unknown })
        : {};
    res.status(status).json({
      error: {
        code:
          typeof given.code === "string"
            ? given.code
            : (HttpStatus[status] ?? "ERROR"),
        message:
          typeof given.message === "string" ? given.message : exception.message,
        ...(given.details === undefined ? {} : { details: given.details }),
      },
    });
  }
}
