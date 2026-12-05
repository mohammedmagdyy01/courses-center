import { registerDecorator } from "class-validator";
import type { ValidationArguments, ValidationOptions } from "class-validator";

const classValidationProperty = "__classValidation";

export function RequireAtLeastOneProperty(): ClassDecorator {
  return (target) => {
    registerDecorator({
      name: "requireAtLeastOneProperty",
      target,
      propertyName: classValidationProperty,
      options: { message: "At least one field is required" },
      validator: {
        validate(_value: unknown, arguments_: ValidationArguments): boolean {
          const input = arguments_.object as Record<string, unknown>;
          return !Object.prototype.hasOwnProperty.call(input, classValidationProperty) &&
            Object.keys(input).some((key) => key !== classValidationProperty && input[key] !== undefined);
        },
      },
    });
  };
}

export function HasAtMostTwoDecimalPlaces(options?: ValidationOptions): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      name: "hasAtMostTwoDecimalPlaces",
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: {
        message: "Number must have at most two decimal places",
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== "number" || !Number.isFinite(value)) return true;
          return /^-?\d+(?:\.\d{1,2})?$/.test(String(value));
        },
      },
    });
  };
}

export function IsMultipleOfCent(options?: ValidationOptions): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      name: "isMultipleOfCent",
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: {
        message: "Number must be a multiple of 0.01",
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== "number" || !Number.isFinite(value)) return true;

          const ratio = value / 0.01;
          const roundedRatio = Math.round(ratio);
          // Match the floating-point tolerance used by the previous Zod multipleOf(0.01) checks.
          const tolerance = Number.EPSILON * Math.max(Math.abs(ratio), 1);
          const remainder = Math.abs(ratio - roundedRatio) < tolerance ? 0 : ratio - roundedRatio;
          return remainder === 0;
        },
      },
    });
  };
}

export function IsOptionalNullableUrl(options?: ValidationOptions): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      name: "isOptionalNullableUrl",
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: { message: "Invalid URL", ...options },
      validator: {
        validate(value: unknown): boolean {
          if (value === undefined || value === null) return true;
          if (typeof value !== "string") return false;
          try {
            new URL(value);
            return true;
          } catch {
            return false;
          }
        },
      },
    });
  };
}

export const CLASS_VALIDATION_PROPERTY = classValidationProperty;
