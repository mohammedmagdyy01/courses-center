import { Transform } from "class-transformer";
import { Matches } from "class-validator";

// Mirrors the previous Zod v4 default email format.
const emailAddressPattern = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;

export function TransformEmailAddress(): PropertyDecorator {
  return Transform(({ value }) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return emailAddressPattern.test(trimmed) ? trimmed.toLowerCase() : trimmed;
  });
}

export function IsEmailAddress(): PropertyDecorator {
  return Matches(emailAddressPattern, { message: "Invalid email address" });
}
