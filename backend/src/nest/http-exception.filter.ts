import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Inject, Injectable } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import type { Request } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error.js";
import type { ValidationIssue } from "./common/validation/validation.pipe.js";

@Catch()
@Injectable()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(@Inject(HttpAdapterHost) private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse();

    if (exception instanceof ZodError) {
      const issues = exception.issues.map((issue) => {
        const safeIssue = { ...issue };
        Reflect.deleteProperty(safeIssue, "input");
        return safeIssue;
      });
      this.reply(response, { message: "Validation failed", issues }, 400);
      return;
    }

    if (exception instanceof AppError) {
      this.reply(response, { message: exception.message }, exception.statusCode);
      return;
    }

    if (exception instanceof multer.MulterError) {
      const message = exception.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file is too large"
        : "Invalid file upload";
      this.reply(response, { message }, 400);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const message = this.getHttpExceptionMessage(exception);

      if (status >= 500) {
        this.logUnexpectedError(request);
        this.reply(response, { message: "Internal server error" }, status);
        return;
      }

      if (status === 404 && /^Cannot (?:GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD) /.test(message)) {
        this.reply(response, { message: "Route not found" }, status);
        return;
      }

      const issues = status === 400 && message === "Validation failed"
        ? this.getValidationIssues(exception)
        : undefined;
      this.reply(response, { message, ...(issues ? { issues } : {}) }, status);
      return;
    }

    this.logUnexpectedError(request);
    this.reply(response, { message: "Internal server error" }, 500);
  }

  private getHttpExceptionMessage(exception: HttpException): string {
    const exceptionResponse = exception.getResponse();

    if (typeof exceptionResponse === "string") {
      return exceptionResponse;
    }

    if (typeof exceptionResponse === "object" && exceptionResponse !== null && "message" in exceptionResponse) {
      const message = exceptionResponse.message;
      if (typeof message === "string") return message;
      if (Array.isArray(message)) return message.join(", ");
    }

    return exception.message;
  }

  private getValidationIssues(exception: HttpException): ValidationIssue[] | undefined {
    const exceptionResponse = exception.getResponse();
    if (
      typeof exceptionResponse !== "object" ||
      exceptionResponse === null ||
      !("issues" in exceptionResponse) ||
      !Array.isArray(exceptionResponse.issues)
    ) {
      return undefined;
    }

    return exceptionResponse.issues.filter((issue): issue is ValidationIssue => (
      typeof issue === "object" &&
      issue !== null &&
      "code" in issue &&
      typeof issue.code === "string" &&
      "path" in issue &&
      Array.isArray(issue.path) &&
      issue.path.every((part: unknown) => typeof part === "string") &&
      "message" in issue &&
      typeof issue.message === "string"
    ));
  }

  private logUnexpectedError(request: Request): void {
    const suppliedRequestId = request.get("x-request-id");
    const requestId = suppliedRequestId && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(suppliedRequestId)
      ? suppliedRequestId
      : null;

    console.error(JSON.stringify({
      level: "error",
      event: "unhandled_request_error",
      method: request.method,
      path: request.path,
      requestId,
      errorType: "UnhandledException",
    }));
  }

  private reply(response: unknown, body: Record<string, unknown>, status: number): void {
    this.adapterHost.httpAdapter.reply(response, body, status);
  }
}
