import { BadRequestException, ValidationPipe } from "@nestjs/common";
import type { ValidationError } from "class-validator";
import { CLASS_VALIDATION_PROPERTY } from "./validation.decorators.js";

export type ValidationIssue = {
  code: string;
  path: string[];
  message: string;
};

function flattenValidationErrors(errors: ValidationError[], parentPath: string[] = []): ValidationIssue[] {
  return errors.flatMap((error) => {
    const propertyPath = error.property === CLASS_VALIDATION_PROPERTY
      ? parentPath
      : [...parentPath, error.property];
    const issues = Object.entries(error.constraints ?? {}).map(([code, message]) => {
      const path = code === "paymentProofRequired"
        ? [...parentPath, "proofToken"]
        : code === "requiresReviewNoteWhenRejected"
          ? [...parentPath, "reviewNote"]
          : propertyPath;
      return { code, path, message };
    });

    return [...issues, ...flattenValidationErrors(error.children ?? [], propertyPath)];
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
