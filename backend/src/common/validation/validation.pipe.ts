import { BadRequestException, ValidationPipe } from "@nestjs/common";
import type { Type } from "@nestjs/common";
import type { ValidationError } from "class-validator";

export type ValidationIssue = {
  code: string;
  path: string[];
  message: string;
};

function flattenValidationErrors(errors: ValidationError[], parentPath: string[] = []): ValidationIssue[] {
  return errors.flatMap((error) => {
    const path = [...parentPath, error.property];
    const issues = Object.entries(error.constraints ?? {}).map(([code, message]) => ({
      code,
      path,
      message,
    }));

    return [...issues, ...flattenValidationErrors(error.children ?? [], path)];
  });
}

export function createGlobalValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    validationError: {
      target: false,
      value: false,
    },
    exceptionFactory: (errors) => new BadRequestException({
      message: "Validation failed",
      issues: flattenValidationErrors(errors),
    }),
  });
}

export function createAuthDtoValidationPipe(expectedType: Type<unknown>): ValidationPipe {
  return new ValidationPipe({
    expectedType,
    whitelist: true,
    forbidNonWhitelisted: false,
    transform: true,
    validationError: {
      target: false,
      value: false,
    },
    exceptionFactory: (errors) => new BadRequestException({
      message: "Validation failed",
      issues: flattenValidationErrors(errors),
    }),
  });
}
